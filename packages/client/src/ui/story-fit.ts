/** What the talk bubbles of the loose-card tables share: the "What it means" plate and words cut to the room. */
import type Phaser from "phaser";
import { surface, typeRole } from "../tokens.js";
import { textStyle } from "./theme.js";

export const CHIP_HEIGHT = 16;
/** How far a plate reaches up into the bubble's foot: kept under the words by the bubble's own padding. */
export const CHIP_LAP = 5;

/** A small plate with a word on it, its top at `y`; `right` sets which end `x` is. */
export function plate(
  scene: Phaser.Scene,
  x: number,
  y: number,
  word: string,
  colors: { readonly fill: number; readonly ink: number },
): { readonly objects: Phaser.GameObjects.GameObject[]; readonly left: number } {
  const middle = y + CHIP_HEIGHT / 2;
  const text = scene.add.text(0, middle, word, textStyle(typeRole.label, colors.ink)).setOrigin(0, 0.5);
  const width = text.width + 12;
  const left = x - width;
  const box = scene.add.graphics();
  box.fillStyle(colors.fill, 1).fillRoundedRect(left, y, width, CHIP_HEIGHT, 8);
  box.lineStyle(1.5, surface.ink.hex, 1).strokeRoundedRect(left, y, width, CHIP_HEIGHT, 8);
  text.setX(left + 6);
  scene.children.bringToTop(text);
  return { objects: [box, text], left };
}

/** `said` whole where it fits, else as many of its words as do, with an ellipsis. A press opens the rest. */
export function cutToFit(said: string, fits: (text: string) => boolean): string {
  if (fits(said)) return said;
  const words = said.split(" ");
  let least = 1;
  let most = words.length - 1;
  while (least < most) {
    const half = Math.ceil((least + most) / 2);
    if (fits(`${words.slice(0, half).join(" ")}…`)) least = half;
    else most = half - 1;
  }
  return `${words.slice(0, least).join(" ")}…`;
}
