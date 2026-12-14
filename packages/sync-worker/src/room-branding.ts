/**
 * The logo and the background a self-hosted room server shows in its rooms' lobby (#1454), as the server, its admin
 * panel and the game all read them.
 */

export const ROOM_PICTURES = ["logo", "background"] as const;
export type RoomPicture = (typeof ROOM_PICTURES)[number];
export const isRoomPicture = (value: unknown): value is RoomPicture => ROOM_PICTURES.includes(value as RoomPicture);

export const ROOM_PICTURE_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;
export type RoomPictureType = (typeof ROOM_PICTURE_TYPES)[number];

/** The largest file of each, as it is picked, sent and served. */
export const ROOM_PICTURE_BYTES: Readonly<Record<RoomPicture, number>> = {
  logo: 1024 * 1024,
  background: 5 * 1024 * 1024,
};
/** The longest side a served picture may have: a small file can unpack to one that takes a phone's whole memory. */
export const ROOM_PICTURE_SIDE = 4096;

/**
 * The pictures a server has, each by its id, as `/health` says under `branding`. The id comes from the picture's bytes,
 * so another picture is another address and each can be kept for good.
 */
export type RoomBranding = { readonly [K in RoomPicture]?: string };

const ID = /^[0-9a-f]{32}$/;

/** Where a server has the picture, under its own address. Anyone can get it, as they can `/health`. */
export const roomPicturePath = (picture: RoomPicture, id: string): string => `/branding/${picture}/${id}`;

/** The picture a path asks for, or null when it is not one of these. */
export function roomPictureAt(path: string): { readonly picture: RoomPicture; readonly id: string } | null {
  const [, picture, id = ""] = /^\/branding\/([a-z]+)\/([^/]+)$/.exec(path) ?? [];
  return isRoomPicture(picture) && ID.test(id) ? { picture, id } : null;
}

/** What `/health` says, or only what of it is as expected: another server may say anything. */
export function roomBrandingOf(value: unknown): RoomBranding {
  const said = (typeof value === "object" && value !== null ? value : {}) as Readonly<Record<string, unknown>>;
  return Object.fromEntries(
    ROOM_PICTURES.flatMap((picture) => {
      const id = said[picture];
      return typeof id === "string" && ID.test(id) ? [[picture, id]] : [];
    }),
  );
}

export interface RoomPictureFacts {
  readonly type: RoomPictureType;
  readonly width: number;
  readonly height: number;
  /** An animated picture. Players who asked for less motion can't stop it. */
  readonly moves: boolean;
}

/** What kind of picture these bytes are and how large, read from the bytes alone; null when it is none of the kinds taken. */
export function readRoomPicture(bytes: Uint8Array): RoomPictureFacts | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  try {
    const found = pngSize(view) ?? jpegSize(view) ?? webpSize(view);
    return found && found.width > 0 && found.height > 0 ? found : null;
  } catch (error) {
    // Cut short before its size.
    if (error instanceof RangeError) return null;
    throw error;
  }
}

/** Whether a picture may be kept, served and drawn. */
export const fitsRoomPicture = (
  picture: RoomPicture,
  { width, height, moves }: RoomPictureFacts,
  size: number,
): boolean => !moves && size <= ROOM_PICTURE_BYTES[picture] && Math.max(width, height) <= ROOM_PICTURE_SIDE;

const textAt = (view: DataView, at: number, length: number): string =>
  String.fromCharCode(...Array.from({ length }, (_, i) => view.getUint8(at + i)));

function pngSize(view: DataView): RoomPictureFacts | null {
  if (view.getUint32(0) !== 0x89504e47 || view.getUint32(4) !== 0x0d0a1a0a || textAt(view, 12, 4) !== "IHDR")
    return null;
  return { type: "image/png", width: view.getUint32(16), height: view.getUint32(20), moves: pngMoves(view) };
}

/** An animated PNG says so in a chunk before its first picture data. */
function pngMoves(view: DataView): boolean {
  for (let at = 8; at + 8 <= view.byteLength; at += 12 + view.getUint32(at)) {
    const chunk = textAt(view, at + 4, 4);
    if (chunk === "acTL") return true;
    if (chunk === "IDAT") return false;
  }
  return false;
}

function jpegSize(view: DataView): RoomPictureFacts | null {
  if (view.getUint16(0) !== 0xffd8) return null;
  let at = 2;
  for (;;) {
    if (view.getUint8(at) !== 0xff) return null;
    const marker = view.getUint8(at + 1);
    // Padding before a marker.
    if (marker === 0xff) {
      at += 1;
      continue;
    }
    // A frame header: C0 to CF, but for the three that are tables.
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { type: "image/jpeg", width: view.getUint16(at + 7), height: view.getUint16(at + 5), moves: false };
    }
    // The picture itself or its end, before any size; or a marker without a length, which has no place here. Reading a
    // length after one would lead to another size than the one a browser finds.
    if (marker < 0xc0 || (marker >= 0xd0 && marker <= 0xda)) return null;
    at += 2 + view.getUint16(at + 2);
  }
}

function webpSize(view: DataView): RoomPictureFacts | null {
  if (textAt(view, 0, 4) !== "RIFF" || textAt(view, 8, 4) !== "WEBP") return null;
  const size = (width: number, height: number, moves = false): RoomPictureFacts => ({
    type: "image/webp",
    width,
    height,
    moves,
  });
  const three = (at: number): number => view.getUint16(at, true) + view.getUint8(at + 2) * 0x10000;
  switch (textAt(view, 12, 4)) {
    case "VP8X":
      return size(three(24) + 1, three(27) + 1, (view.getUint8(20) & 0x02) !== 0);
    case "VP8L": {
      const bits = view.getUint32(21, true);
      return view.getUint8(20) === 0x2f ? size((bits & 0x3fff) + 1, ((bits >>> 14) & 0x3fff) + 1) : null;
    }
    case "VP8 ":
      return view.getUint16(23) === 0x9d01 && view.getUint8(25) === 0x2a
        ? size(view.getUint16(26, true) & 0x3fff, view.getUint16(28, true) & 0x3fff)
        : null;
    default:
      return null;
  }
}
