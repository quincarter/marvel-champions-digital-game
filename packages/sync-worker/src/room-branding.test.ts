import { describe, expect, it } from "vitest";
import {
  fitsRoomPicture,
  readRoomPicture,
  ROOM_PICTURE_BYTES,
  roomBrandingOf,
  roomPictureAt,
  roomPicturePath,
} from "./room-branding.js";

const bytes = (...parts: readonly (string | readonly number[])[]): Uint8Array =>
  new Uint8Array(
    parts.flatMap((part) => (typeof part === "string" ? [...part].map((c) => c.charCodeAt(0)) : [...part])),
  );
const PNG = bytes([0x89], "PNG", [0x0d, 0x0a, 0x1a, 0x0a], [0, 0, 0, 13], "IHDR", [0, 0, 2, 0], [0, 0, 1, 0]);
const JPEG = bytes([0xff, 0xd8, 0xff, 0xe0, 0, 4, 1, 1, 0xff, 0xff, 0xc2, 0, 17, 8, 4, 56, 7, 128, 3]);
const webp = (chunk: string, rest: readonly number[]): Uint8Array =>
  bytes("RIFF", [0, 0, 0, 0], "WEBP", chunk, [0, 0, 0, 0], rest);

describe("readRoomPicture", () => {
  it.each([
    ["a PNG", PNG, "image/png", 512, 256],
    ["a JPEG, past its other segments and padding", JPEG, "image/jpeg", 1920, 1080],
    ["an extended WebP", webp("VP8X", [0, 0, 0, 0, 0x7f, 0x07, 0, 0x37, 0x04, 0]), "image/webp", 1920, 1080],
    ["a lossless WebP", webp("VP8L", [0x2f, 0xff, 0xc1, 0x3f, 0]), "image/webp", 512, 256],
    ["a lossy WebP", webp("VP8 ", [0, 0, 0, 0x9d, 0x01, 0x2a, 0, 2, 0, 1]), "image/webp", 512, 256],
  ])("reads %s", (_, file, type, width, height) => {
    expect(readRoomPicture(file)).toEqual({ type, width, height, moves: false });
  });

  it.each([
    ["nothing", bytes()],
    ["a drawing that can hold scripts", bytes("<svg xmlns='http://www.w3.org/2000/svg'><script/></svg>")],
    ["a GIF", bytes("GIF89a", [1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])],
    ["a page", bytes("<!doctype html><html><body></body></html>")],
    ["a PNG cut short", PNG.slice(0, 20)],
    ["a JPEG without a size", bytes([0xff, 0xd8, 0xff, 0xda, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])],
    [
      "a JPEG that hides a smaller size behind a marker without a length",
      bytes([0xff, 0xd8, 0xff, 0x01, 0xff, 0xe5, 0, 12, 0xff, 0xc0, 0, 17, 8, 0, 100, 0, 100, 3], [...JPEG.slice(2)]),
    ],
    ["a PNG of no width", bytes([...PNG.slice(0, 16)], [0, 0, 0, 0], [0, 0, 1, 0])],
  ])("refuses %s", (_, file) => {
    expect(readRoomPicture(file)).toBeNull();
  });

  it("says when a picture is animated", () => {
    const animated = bytes([...PNG], [8, 6, 0, 0, 0, 1, 2, 3, 4], [0, 0, 0, 8], "acTL", [0, 0, 0, 2, 0, 0, 0, 0]);
    expect(readRoomPicture(animated)).toMatchObject({ moves: true });
    const moving = webp("VP8X", [0x02, 0, 0, 0, 0x7f, 0x07, 0, 0x37, 0x04, 0]);
    expect(readRoomPicture(moving)).toMatchObject({ moves: true });
  });

  it("reads bytes that are part of a larger buffer", () => {
    const larger = new Uint8Array(PNG.length + 7);
    larger.set(PNG, 7);
    expect(readRoomPicture(larger.subarray(7))).toMatchObject({ width: 512 });
  });
});

describe("fitsRoomPicture", () => {
  const facts = { type: "image/png", width: 4096, height: 10, moves: false } as const;
  it("takes one up to the limits of its kind", () => {
    expect(fitsRoomPicture("logo", facts, ROOM_PICTURE_BYTES.logo)).toBe(true);
    expect(fitsRoomPicture("logo", facts, ROOM_PICTURE_BYTES.logo + 1)).toBe(false);
    expect(fitsRoomPicture("background", facts, ROOM_PICTURE_BYTES.logo + 1)).toBe(true);
    expect(fitsRoomPicture("background", { ...facts, height: 4097 }, 100)).toBe(false);
    expect(fitsRoomPicture("background", { ...facts, moves: true }, 100)).toBe(false);
  });
});

describe("a picture's address", () => {
  const id = "0123456789abcdef0123456789abcdef";
  it("is read back as it was written, and nothing else is", () => {
    expect(roomPictureAt(roomPicturePath("logo", id))).toEqual({ picture: "logo", id });
    for (const path of [
      "/branding/logo",
      `/branding/other/${id}`,
      `/branding/logo/../${id}`,
      "/branding/logo/settings.json",
    ])
      expect(roomPictureAt(path)).toBeNull();
  });

  it("keeps only good ids of what a server says", () => {
    expect(roomBrandingOf({ logo: id, background: "../x", other: id })).toEqual({ logo: id });
    for (const said of [null, undefined, "logo", 3, [id]]) expect(roomBrandingOf(said)).toEqual({});
  });
});
