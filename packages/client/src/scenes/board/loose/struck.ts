/**
 * How a card takes a hit, as the designs draw it (#659): a white flash in its shape and a short shake. Only the
 * numbers and the flash's drawing, for whoever moves the card: the players' own motion and the villain phase's.
 */
import type Phaser from "phaser";
import { fillCardShape } from "../../../ui/card-frame.js";
import type { Rect } from "../../../view/layout.js";
import { stopsAt, type Stops } from "../../../view/loose-motion-curve.js";

export const STRUCK_FLASH_MS = 220;
export const STRUCK_SHAKE_MS = 300;

/** The shake's px on a full-sized screen, evenly spaced over `STRUCK_SHAKE_MS`. */
const SHAKE: Stops = [0, -8, 8, -4.8, 4.8, 0].map((dx, i) => [(i * STRUCK_SHAKE_MS) / 5, dx] as const);

/** How white the hit card is `ms` after the blow; 0 before it and once over. */
export const struckFlashAlpha = (ms: number): number =>
  ms < 0 || ms >= STRUCK_FLASH_MS ? 0 : 0.75 * (1 - ms / STRUCK_FLASH_MS);

/** How far sideways the hit card is `ms` after the blow: half as far on a phone. */
export const struckShakeX = (ms: number, phone: boolean): number => stopsAt(ms, SHAKE) * (phone ? 0.5 : 1);

/** A white card over `rect`, clear until its alpha is set from `struckFlashAlpha`. */
export function struckFlash(scene: Phaser.Scene, rect: Rect): Phaser.GameObjects.Graphics {
  const flash = scene.add.graphics();
  fillCardShape(flash.fillStyle(0xffffff, 1), rect);
  return flash.setAlpha(0);
}
