/** A picture cut to a disc texture, for the round portraits: Team-Up rings and their panel, the story bubble, the table's round tokens. */
import type Phaser from "phaser";
import { badgeCropRect } from "../view/badge-crop.js";
import type { Rect } from "../view/layout.js";
import { currentRenderScale } from "../ui/render-scale.js";
import { averagedSquare } from "./area-average.js";
import { badgeFocusFor } from "./team-up-art.js";

export interface RoundPicture {
  /** The loaded texture the circle is cut from. */
  readonly key: string;
  /** The circle's top left corner and diameter, in the scene's own (CSS) pixels. */
  readonly x: number;
  readonly y: number;
  readonly diameter: number;
  /** The square to cut, in the picture's pixels; the pair's own crop (`art/team-up-art.ts#badgeFocusFor`) when absent. */
  readonly square?: Rect;
}

/**
 * A picture in a circle, its copy baked at exactly the screen pixels it covers and laid on whole ones, so the GPU
 * copies it pixel for pixel. Textures here have no mipmaps: a copy of any fixed size drops pixels where it is drawn at
 * under half of it (a 44 px ring at 1x) and goes soft where it is drawn larger (the same ring on a dense screen).
 */
export function addRoundPicture(scene: Phaser.Scene, picture: RoundPicture): Phaser.GameObjects.Image {
  const scale = currentRenderScale();
  const pixels = Math.max(1, Math.round(picture.diameter * scale));
  const snap = (value: number): number => Math.round(value * scale) / scale;
  return scene.add
    .image(snap(picture.x), snap(picture.y), bakedDisc(scene, picture.key, pixels, picture.square))
    .setOrigin(0, 0)
    .setDisplaySize(pixels / scale, pixels / scale);
}

/**
 * The picture's square shrunk to a disc `bakedSize` pixels across (never larger than the square itself), once per
 * picture, size and crop. Returns that texture's key.
 */
function bakedDisc(scene: Phaser.Scene, key: string, bakedSize: number, square?: Rect): string {
  const cropTag = square ? `:${[square.x, square.y, square.width].map(Math.round).join(",")}` : "";
  const bakedKey = `${key}:badge:${bakedSize}${cropTag}`;
  if (scene.textures.exists(bakedKey)) return bakedKey;
  const image = scene.textures.get(key).getSourceImage() as CanvasImageSource & { width: number; height: number };
  const crop = square ?? badgeCropRect(image, badgeFocusFor(key));
  const side = Math.max(1, Math.round(crop.width));
  const size = Math.min(side, bakedSize);
  const full = squareCanvas(side);
  full.drawImage(image, crop.x, crop.y, crop.width, crop.height, 0, 0, side, side);
  const disc = squareCanvas(size);
  disc.putImageData(new ImageData(averagedSquare(full.getImageData(0, 0, side, side).data, side, size), size), 0, 0);
  // Corners cut away in the texture itself: a Mask filter in world space lands in the wrong place at a device
  // pixel ratio above 1 (a phone), leaving the ring's ink ground showing as a black circle (#365).
  disc.globalCompositeOperation = "destination-in";
  disc.beginPath();
  disc.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
  disc.fill();
  scene.textures.addCanvas(bakedKey, disc.canvas);
  return bakedKey;
}

function squareCanvas(side: number): CanvasRenderingContext2D {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = side;
  return canvas.getContext("2d", { willReadFrequently: true })!;
}
