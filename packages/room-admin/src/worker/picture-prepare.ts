/**
 * Makes the picture an owner picked into the one the server keeps: read from its bytes first (so a huge picture is not
 * decoded blindly), drawn again at the size it is shown at, which drops its location and camera data, and encoded small
 * enough. The drawing itself is passed in, so the steps are tested without a browser.
 */
import {
  readRoomPicture,
  ROOM_PICTURE_BYTES,
  ROOM_PICTURE_TYPES,
  type RoomPicture,
  type RoomPictureType,
} from "@mc/sync-worker/room-branding";

/** The most a picked file may weigh, and how many pixels it may have: what a phone's camera makes, and no more. */
export const PICK_BYTES = 20 * 1024 * 1024;
export const PICK_PIXELS = 50_000_000;
/** How far into the file its size is looked for: a JPEG's size can follow a few large tables. */
const HEAD_BYTES = 2 * 1024 * 1024;

/** The box each picture is fitted into, never enlarged. */
export const FIT: Readonly<Record<RoomPicture, { readonly width: number; readonly height: number }>> = {
  logo: { width: 512, height: 512 },
  background: { width: 1920, height: 1080 },
};

/** Smaller and softer, one try after another, until the picture is under the server's limit. */
const TRIES: readonly (readonly [scale: number, quality: number])[] = [
  [1, 0.9],
  [1, 0.75],
  [0.75, 0.8],
  [0.5, 0.8],
  [0.35, 0.75],
];

export type PictureProblem =
  | "not-picture"
  | "too-big"
  | "unreadable"
  | "unsupported"
  | "still-too-large"
  | "upload-failed";

export class PictureRefused extends Error {
  constructor(readonly problem: PictureProblem) {
    super(problem);
  }
}

/** A decoded picture, its orientation applied. */
export interface DrawnPicture {
  readonly width: number;
  readonly height: number;
  /** Whether any of it is not opaque. */
  transparent(): boolean;
  /** Drawn at this size and encoded. The blob's own type says what the browser made of the request. */
  encode(width: number, height: number, type: RoomPictureType, quality: number): Promise<Blob>;
  close(): void;
}

export interface PictureDrawing {
  /** Throws `PictureRefused("unsupported")` where the browser can't draw in a worker, anything else when it can't read. */
  open(file: Blob): Promise<DrawnPicture>;
}

export interface PreparedPicture {
  readonly bytes: Uint8Array;
  readonly type: RoomPictureType;
}

const isPictureType = (type: string): type is RoomPictureType => ROOM_PICTURE_TYPES.includes(type as RoomPictureType);

export async function preparePicture(
  picture: RoomPicture,
  file: Blob,
  drawing: PictureDrawing,
): Promise<PreparedPicture> {
  if (file.size > PICK_BYTES) throw new PictureRefused("too-big");
  const facts = readRoomPicture(new Uint8Array(await file.slice(0, HEAD_BYTES).arrayBuffer()));
  if (!facts) throw new PictureRefused("not-picture");
  if (facts.width * facts.height > PICK_PIXELS) throw new PictureRefused("too-big");
  let drawn: DrawnPicture;
  try {
    drawn = await drawing.open(file);
  } catch (error) {
    throw error instanceof PictureRefused ? error : new PictureRefused("unreadable");
  }
  try {
    const box = FIT[picture];
    // Read from the drawn picture: a photo taken sideways is turned by now.
    const fit = Math.min(1, box.width / drawn.width, box.height / drawn.height);
    // A lossy type for what is opaque (a photo, and Safari can't make WebP); a transparent one keeps its holes.
    const type: RoomPictureType = drawn.transparent() ? "image/webp" : "image/jpeg";
    for (const [scale, quality] of TRIES) {
      const width = Math.max(1, Math.round(drawn.width * fit * scale));
      const height = Math.max(1, Math.round(drawn.height * fit * scale));
      const blob = await drawn.encode(width, height, type, quality);
      // A browser that can't make the type gives another, PNG: taken, if it is small enough.
      if (isPictureType(blob.type) && blob.size <= ROOM_PICTURE_BYTES[picture]) {
        return { bytes: new Uint8Array(await blob.arrayBuffer()), type: blob.type };
      }
    }
  } catch (error) {
    throw error instanceof PictureRefused ? error : new PictureRefused("unreadable");
  } finally {
    drawn.close();
  }
  throw new PictureRefused("still-too-large");
}

const THUMBNAIL = 128;

/** The browser's own: `createImageBitmap` and an `OffscreenCanvas`, which a worker has where the page has them. */
export function browserDrawing(): PictureDrawing {
  return {
    async open(file) {
      if (typeof createImageBitmap !== "function" || typeof OffscreenCanvas === "undefined") {
        throw new PictureRefused("unsupported");
      }
      if (!new OffscreenCanvas(1, 1).getContext("2d")) throw new PictureRefused("unsupported");
      const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
      const draw = (width: number, height: number): OffscreenCanvasRenderingContext2D => {
        const canvas = new OffscreenCanvas(width, height);
        const context = canvas.getContext("2d")!;
        context.imageSmoothingQuality = "high";
        context.drawImage(bitmap, 0, 0, width, height);
        return context;
      };
      return {
        width: bitmap.width,
        height: bitmap.height,
        transparent() {
          const side = Math.min(1, THUMBNAIL / Math.max(bitmap.width, bitmap.height));
          const width = Math.max(1, Math.round(bitmap.width * side));
          const height = Math.max(1, Math.round(bitmap.height * side));
          const { data } = draw(width, height).getImageData(0, 0, width, height);
          for (let at = 3; at < data.length; at += 4) if (data[at]! < 250) return true;
          return false;
        },
        async encode(width, height, type, quality) {
          const context = draw(width, height);
          return context.canvas.convertToBlob({ type, quality });
        },
        close: () => bitmap.close(),
      };
    },
  };
}
