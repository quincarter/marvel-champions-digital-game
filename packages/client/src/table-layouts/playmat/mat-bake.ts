/**
 * Prints one mat at one size: the ground, the character's picture in two inks, the motif, the dots and the edge, all
 * into one bitmap. Runs in `mat.worker.ts`; on the page only where there is no worker to run it.
 */

import { dominantHue, matColoursOf, type MatColours, type MatHue, type MatMood } from "./mat-palette.js";
import { paintDots, paintMotif, type MatMotif } from "./mat-patterns.js";

/** A part of a picture, as fractions of it (a card scan's art window). */
export interface MatCrop {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface MatPicture {
  readonly url: string;
  /** Where the subject is in the cropped part, 0..1 each way. */
  readonly focus?: { readonly x?: number; readonly y?: number };
  readonly crop?: MatCrop;
}

export interface MatPrint {
  /** The mat's size in table units, and the pixels each unit is printed with. */
  readonly width: number;
  readonly height: number;
  readonly scale: number;
  readonly picture: MatPicture | null;
  /** Null: taken from the picture. */
  readonly colours: MatColours | null;
  readonly mood: MatMood;
  readonly motif: MatMotif;
  /** How strongly the picture prints, 0..1. */
  readonly strength: number;
  /** A shade over the picture, 0..1; left out, none. */
  readonly darken?: number;
  readonly seed: string;
}

export interface MatCanvas {
  readonly canvas: CanvasImageSource & { width: number; height: number };
  readonly context: CanvasRenderingContext2D;
}

export type MakeCanvas = (width: number, height: number) => MatCanvas;

/** A decoded picture, already cropped and no bigger than a mat needs, and the hue read from it. */
export interface MatPlate {
  readonly source: CanvasImageSource & { width: number; height: number };
  readonly hue: MatHue | null;
  /** The luminance the darkest and lightest of it print at, for a duotone that uses both inks. */
  readonly levels: readonly [number, number];
}

export const CORNER = 18;
/** The shade at full darken: the picture still shows. */
const MAX_SHADE = 0.8;
/** The longest side a picture is kept decoded at. */
const PLATE_SIDE = 1100;

export function makePlate(
  image: CanvasImageSource & { width: number; height: number },
  picture: MatPicture,
  make: MakeCanvas,
): MatPlate {
  const crop = picture.crop ?? { x: 0, y: 0, width: 1, height: 1 };
  const sw = image.width * crop.width;
  const sh = image.height * crop.height;
  const shrink = Math.min(1, PLATE_SIDE / Math.max(sw, sh));
  const plate = make(Math.max(1, Math.round(sw * shrink)), Math.max(1, Math.round(sh * shrink)));
  plate.context.imageSmoothingQuality = "high";
  plate.context.drawImage(
    image,
    image.width * crop.x,
    image.height * crop.y,
    sw,
    sh,
    0,
    0,
    plate.canvas.width,
    plate.canvas.height,
  );
  const sample = make(48, 48);
  sample.context.drawImage(plate.canvas, 0, 0, 48, 48);
  const pixels = sample.context.getImageData(0, 0, 48, 48).data;
  const lights: number[] = [];
  for (let i = 0; i < pixels.length; i += 4) lights.push(lumaOf(pixels, i));
  lights.sort((a, b) => a - b);
  const low = lights[Math.floor(lights.length * 0.04)]!;
  const high = lights[Math.floor(lights.length * 0.97)]!;
  return { source: plate.canvas, hue: dominantHue(pixels, 48), levels: [low, Math.max(low + 40, high)] };
}

const lumaOf = (pixels: Uint8ClampedArray, i: number): number =>
  0.299 * pixels[i]! + 0.587 * pixels[i + 1]! + 0.114 * pixels[i + 2]!;

const css = (colour: number, alpha = 1): string =>
  `rgba(${(colour >> 16) & 255}, ${(colour >> 8) & 255}, ${colour & 255}, ${alpha})`;

/**
 * Where a picture of `aspect` (width / height) stands on a mat: large and right of centre, never stretched, at least
 * as tall as the mat so it has no floor or ceiling, and hung so that its subject is a little above the middle.
 */
export function picturePlace(
  width: number,
  height: number,
  aspect: number,
  mood: MatMood,
  focus: MatPicture["focus"] = {},
): { readonly x: number; readonly y: number; readonly width: number; readonly height: number } {
  // A tall picture stands narrower than a wide one, so its head and shoulders stay on the mat.
  const wanted = Math.min(width * 0.6, Math.max(width * 0.27, height * 1.65 * aspect));
  const drawnHeight = Math.max(height, wanted / aspect);
  const drawnWidth = drawnHeight * aspect;
  const centre = width * (mood === "bright" ? 0.72 : 0.66);
  const subject = drawnWidth * (focus.x ?? 0.5);
  // A wide picture is shifted left so it does not run far off the mat, but never its subject left of the middle.
  const x = Math.max(width * 0.5 - subject, Math.min(width - drawnWidth * 0.82, centre - subject));
  const y = Math.min(0, Math.max(height - drawnHeight, height * 0.45 - drawnHeight * (focus.y ?? 0.25)));
  return { x, y, width: drawnWidth, height: drawnHeight };
}

/** The picture in two inks on its own canvas, its sides faded into the ground. */
function duotone(print: MatPrint, plate: MatPlate, colours: MatColours, make: MakeCanvas) {
  const { width, height, scale } = print;
  const at = picturePlace(width, height, plate.source.width / plate.source.height, print.mood, print.picture?.focus);
  const left = Math.max(0, Math.floor(at.x * scale));
  const right = Math.min(Math.round(width * scale), Math.ceil((at.x + at.width) * scale));
  if (right <= left || Math.round(height * scale) < 1) return null;
  const layer = make(right - left, Math.round(height * scale));
  const { context } = layer;
  context.imageSmoothingQuality = "high";
  context.drawImage(plate.source, at.x * scale - left, at.y * scale, at.width * scale, at.height * scale);
  const image = context.getImageData(0, 0, layer.canvas.width, layer.canvas.height);
  const data = image.data;
  const [low, high] = plate.levels;
  const ink = [(colours.ink >> 16) & 255, (colours.ink >> 8) & 255, colours.ink & 255];
  const light = [(colours.light >> 16) & 255, (colours.light >> 8) & 255, colours.light & 255];
  for (let i = 0; i < data.length; i += 4) {
    const t = Math.min(1, Math.max(0, (lumaOf(data, i) - low) / (high - low)));
    data[i] = ink[0]! + (light[0]! - ink[0]!) * t;
    data[i + 1] = ink[1]! + (light[1]! - ink[1]!) * t;
    data[i + 2] = ink[2]! + (light[2]! - ink[2]!) * t;
  }
  context.putImageData(image, 0, 0);
  // Feathered: a long fade on the left, where cards and their text lie, a short one on the right.
  context.globalCompositeOperation = "destination-in";
  const fade = context.createLinearGradient(at.x * scale - left, 0, (at.x + at.width) * scale - left, 0);
  fade.addColorStop(0, "rgba(0,0,0,0)");
  fade.addColorStop(0.38, "rgba(0,0,0,1)");
  fade.addColorStop(0.82, "rgba(0,0,0,1)");
  fade.addColorStop(1, "rgba(0,0,0,0)");
  context.fillStyle = fade;
  context.fillRect(0, 0, layer.canvas.width, layer.canvas.height);
  return { canvas: layer.canvas, x: left };
}

export function rounded(context: CanvasRenderingContext2D, inset: number, width: number, height: number): void {
  const radius = Math.max(2, Math.min(CORNER - inset, width / 2, height / 2));
  context.beginPath();
  context.roundRect(inset, inset, width - inset * 2, height - inset * 2, radius);
}

/** Prints the mat onto `target`, a clear canvas of the mat's size in pixels. Returns the inks it used. */
export function printMat(print: MatPrint, plate: MatPlate | null, target: MatCanvas, make: MakeCanvas): MatColours {
  const { width, height, scale, mood } = print;
  const { context } = target;
  const colours = print.colours ?? matColoursOf(plate?.hue ?? null, mood);
  context.save();
  context.scale(scale, scale);
  rounded(context, 0, width, height);
  context.clip();
  context.fillStyle = css(colours.ground);
  context.fillRect(0, 0, width, height);

  const strength = Math.min(1, Math.max(0, print.strength));
  const picture = plate && strength > 0 ? duotone(print, plate, colours, make) : null;
  if (picture) {
    context.save();
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.globalAlpha = strength;
    context.drawImage(picture.canvas, picture.x, 0);
    context.restore();
  }

  if (picture && print.darken) {
    context.fillStyle = `rgba(0,0,0,${Math.min(1, Math.max(0, print.darken)) * MAX_SHADE})`;
    context.fillRect(0, 0, width, height);
  }

  if (plate)
    paintMotif(context, print.motif, width, height, css(colours.ink, print.motif === "hatch" ? 0.3 : 0.55), print.seed);
  paintDots(context, width, height, css(colours.ink, 0.7));

  // Both ends fall into shadow, the right one further.
  const sides = context.createLinearGradient(0, 0, width, 0);
  sides.addColorStop(0, css(colours.ink, 0.5));
  sides.addColorStop(0.14, css(colours.ink, 0));
  sides.addColorStop(0.72, css(colours.ink, 0));
  sides.addColorStop(1, css(colours.ink, 0.8));
  context.fillStyle = sides;
  context.fillRect(0, 0, width, height);
  const foot = context.createLinearGradient(0, 0, 0, height);
  foot.addColorStop(0, "rgba(0,0,0,0.16)");
  foot.addColorStop(0.2, "rgba(0,0,0,0)");
  foot.addColorStop(0.8, "rgba(0,0,0,0)");
  foot.addColorStop(1, "rgba(0,0,0,0.22)");
  context.fillStyle = foot;
  context.fillRect(0, 0, width, height);

  context.lineWidth = 1;
  context.strokeStyle = "rgba(255,255,255,0.3)";
  rounded(context, 6, width, height);
  context.stroke();
  context.lineWidth = 3;
  context.strokeStyle = "rgba(0,0,0,0.75)";
  rounded(context, 0, width, height);
  context.stroke();
  context.restore();
  return colours;
}
