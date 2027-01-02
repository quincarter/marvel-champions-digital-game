/**
 * Pictures drawn from a copy baked at exactly the screen pixels they cover: the round portraits (Team-Up rings and
 * their panel, the story bubble, the table's round tokens) and the Team-Up splash.
 */
import type Phaser from "phaser";
import { badgeCropRect } from "../view/badge-crop.js";
import type { Rect } from "../view/layout.js";
import { currentRenderScale } from "../ui/render-scale.js";
import { releasePicture, texturesDrawn } from "./pictures.js";
import { badgeFocusFor } from "./team-up-art.js";

export interface RoundPicture {
  /** The loaded texture the circle is cut from. */
  readonly key: string;
  /** The circle's top left corner and diameter, in the scene's own (CSS) pixels. */
  readonly x: number;
  readonly y: number;
  readonly diameter: number;
  /** The square to cut, in the picture's pixels; the pair's own crop (`badgeFocusFor`) when absent. */
  readonly square?: Rect;
}

/** A picture in a circle. */
export function addRoundPicture(scene: Phaser.Scene, picture: RoundPicture): Phaser.GameObjects.Image {
  const { key, x, y, diameter } = picture;
  const crop = picture.square ?? badgeCropRect(sizeOf(scene, key), badgeFocusFor(key));
  return addCopy(scene, key, crop, { x, y, width: diameter, height: diameter }, true);
}

/** The whole picture `key`, filling `rect`, which has its shape. */
export function addWholePicture(scene: Phaser.Scene, key: string, rect: Rect): Phaser.GameObjects.Image {
  return addCopy(scene, key, { x: 0, y: 0, ...sizeOf(scene, key) }, rect, false);
}

/**
 * Textures here have no mipmaps, so the GPU drops pixels from a copy drawn at under half its size and softens one
 * drawn larger. A copy of the size it covers, laid on whole screen pixels, is neither. (Inside a container only its
 * place in the container is whole: a moving token can still blend by up to half a pixel.)
 */
function addCopy(scene: Phaser.Scene, key: string, crop: Rect, rect: Rect, disc: boolean): Phaser.GameObjects.Image {
  const scale = currentRenderScale();
  const pixels = (value: number): number => Math.max(1, Math.round(value * scale));
  const width = pixels(rect.width);
  const height = pixels(rect.height);
  const snap = (value: number): number => Math.round(value * scale) / scale;
  return scene.add
    .image(snap(rect.x), snap(rect.y), bakedCopy(scene, key, crop, { width, height }, disc))
    .setOrigin(0, 0)
    .setDisplaySize(width / scale, height / scale);
}

interface Size {
  readonly width: number;
  readonly height: number;
}

const sizeOf = (scene: Phaser.Scene, key: string): Size => {
  const { width, height } = scene.textures.get(key).getSourceImage();
  return { width, height };
};

/** The texture of `crop` at `size` (never larger than the crop itself), baked once. Older sizes nothing draws go. */
function bakedCopy(scene: Phaser.Scene, key: string, crop: Rect, size: Size, disc: boolean): string {
  const { textures } = scene;
  const where = [crop.x, crop.y, crop.width, crop.height].map(Math.round).join(",");
  const cut = `${key}:badge:${disc ? "round" : "whole"}:${where}@`;
  const bakedKey = `${cut}${size.width}x${size.height}`;
  if (textures.exists(bakedKey)) return bakedKey;
  const drawn = texturesDrawn(scene.game.scene.scenes);
  for (const old of textures.getTextureKeys()) if (old.startsWith(cut) && !drawn.has(old)) releasePicture(scene, old);
  const copy = shrunk(textures.get(key).getSourceImage() as CanvasImageSource, crop, size);
  if (disc) cutRound(copy);
  textures.addImage(bakedKey, copy as unknown as HTMLImageElement);
  return bakedKey;
}

/**
 * `crop` at `size`. First drawn at the size doubled as often as the crop allows, then halved back: each pixel of an
 * exact half is the plain average of four, in every browser. Any other step is the browser's own idea of smoothing, and
 * WebKitGTK's "high" (the Linux app) sharpens each time, which broke fine line art into speckle.
 */
export function shrunk(source: CanvasImageSource, crop: Rect, size: Size): HTMLCanvasElement {
  const fit = Math.min(1, crop.width / size.width, crop.height / size.height);
  const width = Math.max(1, Math.round(size.width * fit));
  const height = Math.max(1, Math.round(size.height * fit));
  let times = 1;
  while (width * times * 2 <= crop.width && height * times * 2 <= crop.height) times *= 2;
  let canvas = canvasOf(width * times, height * times);
  contextOf(canvas).drawImage(source, crop.x, crop.y, crop.width, crop.height, 0, 0, canvas.width, canvas.height);
  for (; times > 1; times /= 2) {
    const half = canvasOf(canvas.width / 2, canvas.height / 2);
    contextOf(half).drawImage(canvas, 0, 0, half.width, half.height);
    canvas = half;
  }
  return canvas;
}

/**
 * Cuts the corners away in the texture itself: a Mask filter in world space lands in the wrong place at a device pixel
 * ratio above 1 (a phone), leaving the ring's ink ground showing as a black circle (#365).
 */
function cutRound(canvas: HTMLCanvasElement): void {
  const context = contextOf(canvas);
  const radius = canvas.width / 2;
  context.globalCompositeOperation = "destination-in";
  context.beginPath();
  context.arc(radius, radius, radius, 0, Math.PI * 2);
  context.fill();
}

function canvasOf(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function contextOf(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const context = canvas.getContext("2d")!;
  context.imageSmoothingQuality = "medium";
  return context;
}
