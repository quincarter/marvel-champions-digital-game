/** The turning arrow over Flip and the back arrow over Undo, drawn in the button's own text colour. */
import type Phaser from "phaser";
import { markColor } from "./theme.js";

/** Draws its mark `size` px square, centred on (`cx`, `cy`). */
export type ButtonIcon = (
  graphics: Phaser.GameObjects.Graphics,
  cx: number,
  cy: number,
  size: number,
  color: number,
  alpha: number,
) => void;

const stroke = (size: number): number => Math.max(2, Math.round(size / 7));
const rad = (degrees: number): number => (degrees * Math.PI) / 180;

/** A nearly closed circle turning clockwise, its head at the top. */
export const flipIcon: ButtonIcon = (graphics, cx, cy, size, color, alpha) => {
  const head = size * 0.26;
  const radius = size / 2 - head / 2;
  graphics.lineStyle(stroke(size), markColor(color), alpha).beginPath();
  graphics.arc(cx, cy, radius, rad(-15), rad(270), false).strokePath();
  const top = cy - radius;
  graphics.fillStyle(markColor(color), alpha).fillTriangle(cx - 1, top - head, cx - 1, top + head, cx + head, top);
};

/** An arch leading back to the left, its head pointing down. */
export const undoIcon: ButtonIcon = (graphics, cx, cy, size, color, alpha) => {
  const head = size * 0.28;
  const radius = size / 2 - head;
  const middle = cy + 1;
  graphics.lineStyle(stroke(size), markColor(color), alpha).beginPath();
  graphics.arc(cx, middle, radius, rad(180), rad(360), false);
  graphics.lineTo(cx + radius, middle + radius * 0.7).strokePath();
  const left = cx - radius;
  graphics.fillStyle(markColor(color), alpha);
  graphics.fillTriangle(left - head, middle - 1, left + head, middle - 1, left, middle + head);
};
