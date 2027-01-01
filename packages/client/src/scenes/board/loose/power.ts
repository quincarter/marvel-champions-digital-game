/** Plays a power from the card that used it to what it hits, out of sheets of ready-made frames. */
import { getInstance, type GameState, type PlayerId } from "@mc/engine";
import type Phaser from "phaser";
import { shownPicture } from "../../../art/art-url.js";
import { ensurePictureLoaded, releasePicture, type Picture } from "../../../art/pictures.js";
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

/** A sheet takes up to 75 MB of graphics memory with its marks, so a table full of allies does not load them all. */
const MOST_READY = 3;

/** The sheets each scene asked for, by texture key. */
const claimed = new WeakMap<Phaser.Scene, Set<string>>();

const marksOf = (clip: PowerClip): string => `${clip}-marks`;
/** Null where there is none, or an installed app has not downloaded it. */
const sheetOf = (name: string): Picture | null => shownPicture(POWER_ART.get(name) ?? null);
const arrived = (): void => undefined;

/**
 * Has ready the powers of whoever is looked at, of whose turn it is and of their allies, and lets go of any other. One
 * still on its way when it is wanted is simply not played. `playing` are kept whatever became of who uses them.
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
  const players = game.players.filter(({ playerId }) => playerId === perspectiveId || playerId === turn);
  const ids = [
    ...players.map((player) => player.identity.instanceId),
    ...players.flatMap((player) => player.playArea),
  ].flatMap((id) => getInstance(game, id)?.cardId ?? []);
  const sheets = [...new Set([...playing, ...clipsOf(ids)])]
    .slice(0, MOST_READY)
    .flatMap((clip) => [sheetOf(clip), sheetOf(marksOf(clip))])
    .filter((sheet) => sheet !== null);
  const wanted = new Set(sheets.map((sheet) => sheet.key));
  for (const key of claimed.get(scene) ?? []) if (!wanted.has(key)) releasePicture(scene, key);
  claimed.set(scene, wanted);
  for (const sheet of sheets) ensurePictureLoaded(scene, sheet, arrived);
}

/** Lets go of them all, as the table closes. */
export function releasePowers(scene: Phaser.Scene): void {
  for (const key of claimed.get(scene) ?? []) releasePicture(scene, key);
  claimed.delete(scene);
}

/** Whether `playPower` would play it now. */
export function powerReady(scene: Phaser.Scene, clip: PowerClip): boolean {
  const key = sheetOf(clip)?.key;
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

/** Mixes two frames of a sheet: drawn as two sprites, the table would show through a solid figure halfway between. */
const MIX = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uSheet;
uniform vec2 uCell;
uniform vec2 uFrame;
uniform vec2 uNext;
uniform float uMix;
varying vec2 outTexCoord;
void main() {
  gl_FragColor = mix(
    texture2D(uSheet, (uFrame + outTexCoord) * uCell),
    texture2D(uSheet, (uNext + outTexCoord) * uCell),
    uMix
  );
}`;

const ROWS = Math.ceil(FRAME_TIMES.length / SHEET.columns);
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
  const key = sheetOf(name)?.key;
  if (key === undefined || !scene.textures.exists(key)) return null;
  const setupUniforms = (set: (name: string, value: unknown) => void): void => {
    if (!shown.now) return;
    set("uSheet", 0);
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
