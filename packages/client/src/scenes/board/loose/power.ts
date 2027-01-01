/** Plays a power from the card that used it to what it hits, out of sheets of ready-made frames. */
import { getInstance, type GameState, type PlayerId } from "@mc/engine";
import type Phaser from "phaser";
import { shownPicture } from "../../../art/art-url.js";
import { powerBudget } from "../../../art/memory-budget.js";
import {
  bakedKeyOf,
  ensureBakedPictureLoaded,
  ensurePictureLoaded,
  releasePicture,
  type Picture,
} from "../../../art/pictures.js";
import { POWER_ART } from "../../../art/power-art.js";
import type { Rect } from "../../../view/layout.js";
import {
  clipsOf,
  dashLeft,
  FRAME_TIMES,
  framesAt,
  HIT,
  MARKS_SHARE,
  placeClip,
  SHEET,
  type ClipPlace,
  type Point,
  type PowerClip,
} from "../../../view/power-clips.js";

/** The sheets each scene asked for, by texture key. */
const claimed = new WeakMap<Phaser.Scene, Set<string>>();

const marksOf = (clip: PowerClip): string => `${clip}-marks`;
/** Null where there is none, or an installed app has not downloaded it. */
const sheetOf = (name: string): Picture | null => shownPicture(POWER_ART.get(name) ?? null);
const arrived = (): void => undefined;
const ROWS = Math.ceil(FRAME_TIMES.length / SHEET.columns);

/** A sheet is up to 4.4 MB: what a slow phone line may take for one. */
const DOWNLOAD_MS = 60_000;

/** A sheet as this device keeps it. */
interface Kept {
  readonly key: string;
  readonly bytes: number;
  readonly load: (scene: Phaser.Scene) => void;
}

function keptSheet(name: string, share: number): Kept | null {
  const sheet = sheetOf(name);
  if (!sheet) return null;
  const { side: whole } = powerBudget();
  if (whole !== null) {
    const side = whole * share;
    const slot = { width: side, height: side };
    return {
      key: bakedKeyOf(sheet, slot, false),
      bytes: side * side * 4,
      load: (scene) => void ensureBakedPictureLoaded(scene, sheet, slot, false, arrived, DOWNLOAD_MS),
    };
  }
  return {
    key: sheet.key,
    bytes: SHEET.frameWidth * SHEET.columns * SHEET.frameHeight * ROWS * 4 * share ** 2,
    load: (scene) => void ensurePictureLoaded(scene, sheet, arrived),
  };
}

/**
 * Has ready the powers of whoever is looked at, of whose turn it is and of their allies, as far as this device's budget
 * goes, and lets go of any other. One still on its way when it is wanted is simply not played, nor is that of anyone
 * else who strikes out of turn. `playing` are kept whatever became of who uses them.
 */
export function readyPowers(
  scene: Phaser.Scene,
  game: GameState,
  perspectiveId: PlayerId | null,
  playing: readonly PowerClip[] = [],
): void {
  // The plain canvas renderer has no shaders to draw them with.
  if (!("gl" in scene.renderer)) return;
  const turn = "activePlayerId" in game.step ? game.step.activePlayerId : game.firstPlayerId;
  // The one looked at first: they are never the one the budget leaves out.
  const players = [...new Set([perspectiveId, turn])].flatMap(
    (id) => game.players.find(({ playerId }) => playerId === id) ?? [],
  );
  const ids = [
    ...players.map((player) => player.identity.instanceId),
    ...players.flatMap((player) => player.playArea),
  ].flatMap((id) => getInstance(game, id)?.cardId ?? []);
  let left = powerBudget().bytes;
  const sheets = [...new Set([...playing, ...clipsOf(ids)])].flatMap((clip) => {
    const both = [keptSheet(clip, 1), keptSheet(marksOf(clip), MARKS_SHARE)].filter((sheet) => sheet !== null);
    left -= both.reduce((bytes, sheet) => bytes + sheet.bytes, 0);
    return left < 0 ? [] : both;
  });
  const wanted = new Set(sheets.map((sheet) => sheet.key));
  for (const key of claimed.get(scene) ?? []) if (!wanted.has(key)) releasePicture(scene, key);
  claimed.set(scene, wanted);
  for (const sheet of sheets) sheet.load(scene);
}

/** Lets go of them all, as the table closes. */
export function releasePowers(scene: Phaser.Scene): void {
  for (const key of claimed.get(scene) ?? []) releasePicture(scene, key);
  claimed.delete(scene);
}

/** Whether `playPower` would play it now. */
export function powerReady(scene: Phaser.Scene, clip: PowerClip): boolean {
  const key = keptSheet(clip, 1)?.key;
  return key !== undefined && scene.textures.exists(key);
}

/** What draws the clip, the marks it leaves first, and what sets it to `t` ms from the hit; null while it is not loaded. */
export function playPower(
  scene: Phaser.Scene,
  clip: PowerClip,
  from: Point,
  target: Rect,
): { readonly quads: readonly Phaser.GameObjects.Shader[]; readonly place: (t: number) => void } | null {
  const at = placeClip(clip, from, target, scene.scale.gameSize.height);
  const shown: { now: ReturnType<typeof framesAt> } = { now: null };
  const power = quadOf(scene, clip, 1, at.power, shown);
  if (!power) return null;
  const marks = quadOf(scene, marksOf(clip), MARKS_SHARE, at.marks, shown);
  const quads = marks ? [marks, power] : [power];
  return {
    quads,
    place: (t) => {
      shown.now = framesAt(t);
      for (const quad of quads) quad.setVisible(shown.now !== null);
      const left = dashLeft(clip, t);
      power.setPosition(at.power.x + at.dash.x * left, at.power.y + at.dash.y * left);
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
  gl_FragColor = mix(
    smoothly((uFrame + outTexCoord) * uCell),
    smoothly((uNext + outTexCoord) * uCell),
    uMix
  );
}`;

/** A frame's column, and its row counted from the bottom, as a texture is. */
const cellOf = (frame: number): [number, number] => [
  frame % SHEET.columns,
  ROWS - 1 - Math.floor(frame / SHEET.columns),
];

function quadOf(
  scene: Phaser.Scene,
  name: string,
  share: number,
  at: ClipPlace,
  shown: { readonly now: ReturnType<typeof framesAt> },
): Phaser.GameObjects.Shader | null {
  const key = keptSheet(name, share)?.key;
  if (key === undefined || !scene.textures.exists(key)) return null;
  const { width, height } = scene.textures.get(key).source[0]!;
  const setupUniforms = (set: (name: string, value: unknown) => void): void => {
    if (!shown.now) return;
    set("uSheet", 0);
    set("uTexels", [width, height]);
    set("uCell", [1 / SHEET.columns, 1 / ROWS]);
    set("uFrame", cellOf(shown.now.frame));
    set("uNext", cellOf(shown.now.next));
    set("uMix", shown.now.mix);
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
    .setScale(at.flip ? -at.scale : at.scale, at.scale)
    .setRotation(at.rotation);
}
