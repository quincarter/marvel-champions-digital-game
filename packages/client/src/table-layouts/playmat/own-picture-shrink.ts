/** Turns a chosen file into the picture that is kept: decoded, no longer than `MAX_SIDE`, WebP or else JPEG. */

export const MAX_SIDE = 2560;
const QUALITY = 0.86;

export interface ShrunkPicture {
  readonly blob: Blob;
  readonly width: number;
  readonly height: number;
}

/** `picture` null: the file does not decode as a picture. */
export type ShrinkResult = { readonly picture: ShrunkPicture | null };

type Canvas = OffscreenCanvas | HTMLCanvasElement;

function encode(canvas: Canvas, type: string): Promise<Blob | null> {
  if ("convertToBlob" in canvas) return canvas.convertToBlob({ type, quality: QUALITY });
  return new Promise((resolve) => canvas.toBlob(resolve, type, QUALITY));
}

/** Throws when the canvas itself fails, which says nothing about the file. */
export async function shrinkPicture(
  file: Blob,
  canvasOf: (width: number, height: number) => Canvas,
): Promise<ShrinkResult> {
  let image: ImageBitmap;
  try {
    image = await createImageBitmap(file);
  } catch {
    return { picture: null };
  }
  try {
    const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height));
    const width = Math.max(1, Math.round(image.width * scale));
    const height = Math.max(1, Math.round(image.height * scale));
    const canvas = canvasOf(width, height);
    const context = canvas.getContext("2d") as CanvasRenderingContext2D | null;
    if (!context) throw new Error("no 2D canvas context");
    context.imageSmoothingQuality = "high";
    context.drawImage(image, 0, 0, width, height);
    let blob = await encode(canvas, "image/webp");
    // A browser that cannot write WebP hands back a PNG: JPEG then, on black where the picture was clear.
    if (blob?.type !== "image/webp") {
      context.globalCompositeOperation = "destination-over";
      context.fillStyle = "#000";
      context.fillRect(0, 0, width, height);
      blob = await encode(canvas, "image/jpeg");
    }
    if (!blob) throw new Error("the picture could not be written");
    return { picture: { blob, width, height } };
  } finally {
    image.close();
  }
}
