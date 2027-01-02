import type { Rect } from "./layout.js";

/** The whole screen. Read side by side, never spread: Phaser's own size has getters, which a spread leaves out. */
export const screenRect = ({ width, height }: { readonly width: number; readonly height: number }): Rect => ({
  x: 0,
  y: 0,
  width,
  height,
});
