/** A picture cut to a small square (or disc) texture, for the round portraits: Team-Up rings and the story bubble. */
import type Phaser from "phaser";
import { badgeCropRect } from "../view/badge-crop.js";
import type { Rect } from "../view/layout.js";
import { badgeFocusFor } from "./team-up-art.js";

/** The edge of the baked square: at least twice the largest circle's diameter, so it is only ever scaled down a little. */
export const BAKED_SIZE = 128;

/**
 * The closeup, cropped to a square (the whole picture centered, unless `art/team-up-art.ts#badgeFocusFor` says
 * otherwise for this pair, or `square` when given) and downscaled by halves into its own small texture, once per
 * picture, size and crop. Returns that texture's key.
 */
export function bakedBadge(
  scene: Phaser.Scene,
  key: string,
  source: { width: number; height: number },
  bakedSize: number = BAKED_SIZE,
  disc = false,
  square?: Rect,
): string {
  const cropTag = square ? `:${[square.x, square.y, square.width].map(Math.round).join(",")}` : "";
  const bakedKey = `${key}:badge:${bakedSize}${disc ? ":disc" : ""}${cropTag}`;
  if (scene.textures.exists(bakedKey)) return bakedKey;
  const image = scene.textures.get(key).getSourceImage() as CanvasImageSource;
  const crop = square ?? badgeCropRect(source, badgeFocusFor(key));
  const side = crop.width;
  let size = Math.round(side);
  let canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  canvas.getContext("2d")!.drawImage(image, crop.x, crop.y, side, side, 0, 0, size, size);
  while (size > bakedSize) {
    const next = Math.max(bakedSize, Math.round(size / 2));
    const half = document.createElement("canvas");
    half.width = half.height = next;
    const context = half.getContext("2d")!;
    context.imageSmoothingQuality = "high";
    context.drawImage(canvas, 0, 0, size, size, 0, 0, next, next);
    canvas = half;
    size = next;
  }
  if (disc) {
    // Corners cut away in the texture itself: a Mask filter in world space lands in the wrong place at a device
    // pixel ratio above 1 (a phone), leaving the ring's ink ground showing as a black circle (#365).
    const round = document.createElement("canvas");
    round.width = round.height = size;
    const context = round.getContext("2d")!;
    context.beginPath();
    context.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
    context.clip();
    context.drawImage(canvas, 0, 0);
    canvas = round;
  }
  scene.textures.addCanvas(bakedKey, canvas);
  return bakedKey;
}
