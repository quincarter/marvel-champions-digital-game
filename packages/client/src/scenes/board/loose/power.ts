/** Plays a power from the card that used it to what it hits: sprites stepping through sheets of ready-made frames. */
import { getInstance, type GameState, type PlayerId } from "@mc/engine";
import type Phaser from "phaser";
import { shownPicture } from "../../../art/art-url.js";
import { ensurePictureLoaded, releasePicture, type Picture } from "../../../art/pictures.js";
import { POWER_ART } from "../../../art/power-art.js";
import type { Rect } from "../../../view/layout.js";
import {
  clipsOf,
  frameAt,
  MARKS_SHARE,
  placeClip,
  SHEET,
  type ClipPlace,
  type Point,
  type PowerClip,
} from "../../../view/power-clips.js";

/** A sheet takes up to 58 MB of graphics memory with its marks, so a table full of allies does not load them all. */
const MOST_READY = 3;

/** The sheets each scene asked for, by texture key. */
const claimed = new WeakMap<Phaser.Scene, Set<string>>();

const marksOf = (clip: PowerClip): string => `${clip}-marks`;
/** Null where there is none, or an installed app has not downloaded it. */
const sheetOf = (name: string): Picture | null => shownPicture(POWER_ART.get(name) ?? null);
const arrived = (): void => undefined;

/**
 * Has ready the powers of whoever is looked at, of whose turn it is and of their allies, and lets go of any other. One
 * still on its way when it is wanted is simply not played.
 */
export function readyPowers(scene: Phaser.Scene, game: GameState, perspectiveId: PlayerId | null): void {
  const turn = "activePlayerId" in game.step ? game.step.activePlayerId : game.firstPlayerId;
  const players = game.players.filter(({ playerId }) => playerId === perspectiveId || playerId === turn);
  const ids = [
    ...players.map((player) => player.identity.instanceId),
    ...players.flatMap((player) => player.playArea),
  ].flatMap((id) => getInstance(game, id)?.cardId ?? []);
  const sheets = clipsOf(ids)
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

/** What draws the clip, the marks it leaves first, and what sets it to `t` ms from the hit; null while it is not loaded. */
export function playPower(
  scene: Phaser.Scene,
  clip: PowerClip,
  from: Point,
  target: Rect,
): { readonly sprites: readonly Phaser.GameObjects.Image[]; readonly place: (t: number) => void } | null {
  const at = placeClip(clip, from, target, scene.scale.gameSize.height);
  const power = spriteOf(scene, clip, 1, at.power);
  if (!power) return null;
  const marks = spriteOf(scene, marksOf(clip), MARKS_SHARE, at.marks);
  const sprites = marks ? [marks, power] : [power];
  return {
    sprites,
    place: (t) => {
      const frame = frameAt(t);
      for (const sprite of sprites) {
        sprite.setVisible(frame !== null);
        // The origin is the clip's own: a frame set the usual way would put it back.
        if (frame !== null) sprite.setFrame(frame, false, false);
      }
    },
  };
}

function spriteOf(scene: Phaser.Scene, name: string, share: number, at: ClipPlace): Phaser.GameObjects.Image | null {
  const key = sheetOf(name)?.key;
  if (key === undefined || !scene.textures.exists(key)) return null;
  const texture = scene.textures.get(key);
  if (!texture.has("0")) {
    const width = SHEET.frameWidth * share;
    const height = SHEET.frameHeight * share;
    for (let i = 0; i < SHEET.frames; i++)
      texture.add(i, 0, (i % SHEET.columns) * width, Math.floor(i / SHEET.columns) * height, width, height);
  }
  return scene.add
    .image(at.x, at.y, key, 0)
    .setOrigin(at.originX, at.originY)
    .setScale(at.scale)
    .setRotation(at.rotation)
    .setFlipX(at.flip);
}
