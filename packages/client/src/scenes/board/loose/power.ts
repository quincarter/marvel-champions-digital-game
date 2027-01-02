/** Plays a power from the card that used it to what it hits, out of sheets of ready-made frames. */
import { getInstance, type GameState, type InstanceId, type PlayerId } from "@mc/engine";
import type Phaser from "phaser";
import { shownPicture } from "../../../art/art-url.js";
import { holdPowerBytes, powerBudget } from "../../../art/memory-budget.js";
import {
  bakedKeyOf,
  ensureBakedPictureLoaded,
  ensurePictureLoaded,
  onPictureLoadFailed,
  releasePicture,
  type Picture,
  type WhenStill,
} from "../../../art/pictures.js";
import { POWER_ART } from "../../../art/power-art.js";
import { CARD_ASPECT, type Rect } from "../../../view/layout.js";
import {
  CLIPS,
  clipsOf,
  dashLeft,
  FRAMES,
  framesAt,
  hasOwnClip,
  HIT,
  placeClip,
  placeMarks,
  powerAfterMs,
  SHEET,
  sheetsOf,
  type ClipPlace,
  type ClipSheet,
  type Point,
  type PowerClip,
} from "../../../view/power-clips.js";

/** The sheets each scene asked for, by texture key. */
const claimed = new WeakMap<Phaser.Scene, Set<string>>();
/** Those that did not load: asked for again at the next table, not at every draw of this one. */
const failed = new WeakMap<Phaser.Scene, Set<string>>();
const listening = new WeakMap<Phaser.Scene, () => void>();

/** Null where there is none, or an installed app has not downloaded it. */
const sheetOf = (name: string): Picture | null => shownPicture(POWER_ART.get(name) ?? null);
const FADE_MS = 150;
/** A beam already glows on the card just before it bites. */
const MARKS_FROM_MS = -60;
/** What is called as a sheet lands, the same function each time a table asks for it. */
const landed = new WeakMap<Phaser.Scene, () => void>();
const ROWS = Math.ceil(FRAMES / SHEET.columns);

/** A sheet as this device keeps it. */
interface Kept {
  readonly key: string;
  readonly bytes: number;
  readonly load: (scene: Phaser.Scene, whenStill: WhenStill) => void;
}

function keptSheet({ name, share }: ClipSheet): Kept | null {
  const sheet = sheetOf(name);
  if (!sheet) return null;
  const { side: whole } = powerBudget();
  if (whole !== null) {
    const side = whole * share;
    const slot = { width: side, height: side };
    return {
      key: bakedKeyOf(sheet, slot, false),
      bytes: side * side * 4,
      load: (scene, whenStill) =>
        void ensureBakedPictureLoaded(scene, sheet, slot, false, landed.get(scene)!, whenStill),
    };
  }
  return {
    key: sheet.key,
    bytes: SHEET.frameWidth * SHEET.columns * SHEET.frameHeight * ROWS * 4 * share ** 2,
    load: (scene, whenStill) => void ensurePictureLoaded(scene, sheet, landed.get(scene)!, whenStill),
  };
}

/**
 * Has ready everyone's powers and their allies', as far as this device's budget goes, and lets go of any other. What is
 * `playing` comes first, whatever became of who uses it. Then comes what whoever is looked at and whose turn it is can
 * do next: themselves, a card being played, one in hand with a power of its own, their allies in play. Then the others,
 * then allies still in hand. One still on its way when it is wanted is simply not played. Each lands when
 * the table is still.
 */
export function readyPowers(
  scene: Phaser.Scene,
  game: GameState,
  perspectiveId: PlayerId | null,
  playing: readonly PowerClip[],
  whenStill: WhenStill,
): void {
  // The plain canvas renderer has no shaders to draw them with.
  if (!("gl" in scene.renderer)) return;
  const turn = "activePlayerId" in game.step ? game.step.activePlayerId : game.firstPlayerId;
  const near = [...new Set([perspectiveId, turn])].flatMap(
    (id) => game.players.find(({ playerId }) => playerId === id) ?? [],
  );
  const others = game.players.filter((player) => !near.includes(player));
  const cardOf = (id: InstanceId): string | undefined => getInstance(game, id)?.cardId;
  const hands = near.flatMap((player) => player.hand);
  const ids = [
    ...near.map((player) => player.identity.instanceId),
    ...game.players.flatMap((player) => player.resolving),
    ...hands.filter((id) => hasOwnClip(cardOf(id) ?? "")),
    ...near.flatMap((player) => player.playArea),
    ...others.map((player) => player.identity.instanceId),
    ...others.flatMap((player) => player.playArea),
    ...hands,
  ].flatMap((id) => cardOf(id) ?? []);
  let left = powerBudget().bytes;
  const sheets = [...new Set([...playing, ...clipsOf(ids)])].flatMap((clip) => {
    const all: Kept[] = [];
    for (const sheet of sheetsOf(clip)) {
      const kept = keptSheet(sheet);
      if (kept && !failed.get(scene)?.has(kept.key)) all.push(kept);
      else if (sheet.needed) return [];
    }
    const bytes = all.reduce((sum, sheet) => sum + sheet.bytes, 0);
    if (bytes > left) return [];
    left -= bytes;
    return all;
  });
  const wanted = new Set(sheets.map((sheet) => sheet.key));
  for (const key of claimed.get(scene) ?? []) if (!wanted.has(key)) releasePicture(scene, key);
  claimed.set(scene, wanted);
  holdPowerBytes(powerBudget().bytes - left);
  if (!listening.has(scene)) {
    const missed = new Set<string>();
    failed.set(scene, missed);
    landed.set(scene, () => warmWhenStill(scene, whenStill));
    listening.set(
      scene,
      onPictureLoadFailed((key) => void missed.add(key)),
    );
  }
  for (const sheet of sheets) sheet.load(scene, whenStill);
  warmWhenStill(scene, whenStill);
}

const warmed = new WeakSet<Phaser.Renderer.WebGL.WebGLRenderer>();
/** What gives up the warm-up each scene waits for. */
const warming = new WeakMap<Phaser.Scene, () => void>();

/** The warm-up takes one turn in the queue the sheets wait in, and only while there is something to do. */
function warmWhenStill(scene: Phaser.Scene, whenStill: WhenStill): void {
  const renderer = scene.renderer as Phaser.Renderer.WebGL.WebGLRenderer;
  if (warmed.has(renderer) || warming.has(scene) || !loadedClip(scene)) return;
  warming.set(scene, () => undefined);
  const giveUp = whenStill(() => {
    warming.delete(scene);
    warm(scene);
  });
  if (warming.has(scene)) warming.set(scene, giveUp);
}

const loadedClip = (scene: Phaser.Scene): PowerClip | undefined =>
  (Object.keys(CLIPS) as PowerClip[]).find((each) => powerReady(scene, each));

/** Draws a power once where nothing shows of it, so the first real one does not wait for its shader to be compiled. */
function warm(scene: Phaser.Scene): void {
  const renderer = scene.renderer as Phaser.Renderer.WebGL.WebGLRenderer;
  const clip = loadedClip(scene);
  if (!clip) return;
  const at = { x: 0, y: 0, scale: 0.01, rotation: 0, flip: false };
  const quad = quadOf(scene, sheetsOf(clip)[0]!, at, { frames: framesAt(clip, 0), alpha: 0 }, () =>
    warmed.add(renderer),
  );
  scene.events.once("render", () => quad?.destroy());
}

/** Lets go of them all, as the table closes. */
export function releasePowers(scene: Phaser.Scene): void {
  for (const key of claimed.get(scene) ?? []) releasePicture(scene, key);
  claimed.delete(scene);
  warming.get(scene)?.();
  warming.delete(scene);
  holdPowerBytes(0);
  listening.get(scene)?.();
  listening.delete(scene);
  failed.delete(scene);
}

/** Whether `playPower` would play it now. */
export function powerReady(scene: Phaser.Scene, clip: PowerClip): boolean {
  return sheetsOf(clip).every((sheet) => {
    const key = sheet.needed ? keptSheet(sheet)?.key : undefined;
    return !sheet.needed || (key !== undefined && scene.textures.exists(key));
  });
}

/** One of those a power hits, and how long after the hit its marks stay there; null for to the end. */
export interface Marked {
  readonly rect: Rect;
  readonly until: number | null;
  /** It is a side of the table, or a villain's part of one. */
  readonly side?: boolean | undefined;
  /** What is seen of them from the blow on, where that is less than `rect`: what is printed there is cut off at it. */
  readonly within?: Rect | undefined;
}

/** What a quad shows now: nothing while `frames` is null. */
interface Shown {
  frames: ReturnType<typeof framesAt>;
  alpha: number;
  /** What it is cut off at the edges of, being turned: the rest of it would lie on the table. */
  readonly within?: Rect | undefined;
}

/** Whether what a clip leaves fits what it hit: one that lifts a card needs a card's shape, not a side or a wide tile. */
export function marksFit(clip: PowerClip, { width, height }: Rect, side = false): boolean {
  return !CLIPS[clip].onCard || (!side && Math.abs(width / height / CARD_ASPECT - 1) < 0.15);
}

/** What draws the clip, lowest first, and what sets it to `t` ms from the hit; null while it is not loaded. */
export function playPower(
  scene: Phaser.Scene,
  clip: PowerClip,
  from: Point,
  target: Rect,
  marked: readonly Marked[],
): { readonly quads: readonly Phaser.GameObjects.Shader[]; readonly place: (t: number) => void } | null {
  if (!powerReady(scene, clip)) return null;
  const table = scene.scale.gameSize;
  const onSide = marked.some(({ rect, side }) => rect === target && side);
  const { power, sky, dash } = placeClip(clip, from, target, table, onSide);
  const layers = sheetsOf(clip).flatMap((sheet) => {
    const places =
      sheet.layer === "marks"
        ? marked
            .filter(({ rect, side }) => marksFit(clip, rect, side))
            .map(({ rect, until, side, within = rect }) => ({
              at: placeMarks(clip, from, rect, table, side),
              until,
              within: CLIPS[clip].prints && within,
            }))
        : [{ at: sheet.layer === "sky" ? sky : power, until: null, within: undefined }];
    return places.flatMap(({ at, until, within }) => {
      const shown: Shown = { frames: null, alpha: 1, within };
      const quad = quadOf(scene, sheet, at, shown);
      return quad ? [{ quad, shown, at, until, layer: sheet.layer }] : [];
    });
  });
  // The figure is over its own weather, and that over the marks.
  layers.reverse();
  return {
    quads: layers.map(({ quad }) => quad),
    place: (t) => {
      const frames = framesAt(clip, t);
      for (const { quad, shown, at, until, layer } of layers) {
        // A sheet's last frame still holds a little smoke.
        const gone = Math.min(until ?? Infinity, powerAfterMs(clip));
        shown.alpha = Math.max(0, Math.min(1, (gone - t) / FADE_MS));
        // There are no marks before the blow that leaves them.
        shown.frames =
          shown.alpha > 0 && (layer !== "marks" || t >= (CLIPS[clip].marksFrom ?? MARKS_FROM_MS)) ? frames : null;
        quad.setVisible(shown.frames !== null);
        if (layer !== "over") continue;
        const left = dashLeft(clip, t);
        quad.setPosition(at.x + dash.x * left, at.y + dash.y * left);
      }
    },
  };
}

/**
 * Mixes two frames of a sheet: drawn as two sprites, the table would show through a solid figure halfway between. A
 * figure is often drawn larger than its picture, where plain sampling leaves its edges jagged: each frame is read with a
 * Catmull-Rom filter, in five samples.
 */
const MIX = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uSheet;
uniform vec2 uTexels;
uniform vec2 uCell;
uniform vec2 uFrame;
uniform vec2 uNext;
uniform float uMix;
uniform float uAlpha;
uniform vec2 uSize;
uniform vec2 uHit;
uniform vec4 uTurn;
uniform vec2 uHalf;
varying vec2 outTexCoord;
vec4 smoothly(vec2 uv) {
  vec2 at = uv * uTexels;
  vec2 near = floor(at - 0.5) + 0.5;
  vec2 f = at - near;
  vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f));
  vec2 w1 = 1.0 + f * f * (-2.5 + 1.5 * f);
  vec2 w2 = f * (0.5 + f * (2.0 - 1.5 * f));
  vec2 w3 = f * f * (-0.5 + 0.5 * f);
  vec2 w12 = w1 + w2;
  vec2 before = (near - 1.0) / uTexels;
  vec2 middle = (near + w2 / w12) / uTexels;
  vec2 after = (near + 2.0) / uTexels;
  vec4 sum = texture2D(uSheet, middle) * w12.x * w12.y
    + texture2D(uSheet, vec2(before.x, middle.y)) * w0.x * w12.y
    + texture2D(uSheet, vec2(after.x, middle.y)) * w3.x * w12.y
    + texture2D(uSheet, vec2(middle.x, before.y)) * w12.x * w0.y
    + texture2D(uSheet, vec2(middle.x, after.y)) * w12.x * w3.y;
  sum /= w12.x * w12.y + (w0.x + w3.x) * w12.y + w12.x * (w0.y + w3.y);
  sum.a = clamp(sum.a, 0.0, 1.0);
  return vec4(clamp(sum.rgb, 0.0, sum.a), sum.a);
}
void main() {
  vec2 from = vec2(outTexCoord.x, 1.0 - outTexCoord.y) * uSize - uHit;
  vec2 over = abs(vec2(dot(from, uTurn.xy), dot(from, uTurn.zw))) - uHalf;
  if (max(over.x, over.y) > 0.0) discard;
  gl_FragColor = mix(
    smoothly((uFrame + outTexCoord) * uCell),
    smoothly((uNext + outTexCoord) * uCell),
    uMix
  ) * uAlpha;
}`;

/** A frame's column, and its row counted from the bottom, as a texture is. */
const cellOf = (frame: number): [number, number] => [
  frame % SHEET.columns,
  ROWS - 1 - Math.floor(frame / SHEET.columns),
];

function quadOf(
  scene: Phaser.Scene,
  sheet: ClipSheet,
  at: ClipPlace,
  shown: Shown,
  onDrawn: () => void = () => undefined,
): Phaser.GameObjects.Shader | null {
  const { share } = sheet;
  const key = keptSheet(sheet)?.key;
  if (key === undefined || !scene.textures.exists(key)) return null;
  const { width, height } = scene.textures.get(key).source[0]!;
  const setupUniforms = (set: (name: string, value: unknown) => void): void => {
    const { frames } = shown;
    if (!frames) return;
    set("uSheet", 0);
    set("uTexels", [width, height]);
    set("uCell", [1 / SHEET.columns, 1 / ROWS]);
    set("uFrame", cellOf(frames.frame));
    set("uNext", cellOf(frames.next));
    set("uMix", frames.mix);
    set("uAlpha", shown.alpha);
    // From a frame's own pixels to the table's, as the quad is laid.
    const { rotation, scale, flip } = at;
    const across = flip ? -scale : scale;
    const [cos, sin] = [Math.cos(rotation), Math.sin(rotation)];
    set("uSize", [SHEET.frameWidth, SHEET.frameHeight]);
    set("uHit", [HIT.x, HIT.y]);
    set("uTurn", [cos * across, -sin * scale, sin * across, cos * scale]);
    set("uHalf", shown.within ? [shown.within.width / 2, shown.within.height / 2] : [1e5, 1e5]);
    onDrawn();
  };
  return scene.add
    .shader(
      { name: "PowerClip", fragmentSource: MIX, setupUniforms },
      at.x,
      at.y,
      SHEET.frameWidth * share,
      SHEET.frameHeight * share,
      [key],
    )
    .setOrigin(HIT.x / SHEET.frameWidth, HIT.y / SHEET.frameHeight)
    .setScale((at.flip ? -at.scale : at.scale) / share, at.scale / share)
    .setRotation(at.rotation);
}
