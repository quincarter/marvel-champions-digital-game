import { afterEach, describe, expect, it } from "vitest";
import { packPictureCreditFor, resetPackArt, setPackArt } from "./pack-art.js";

const manifest = {
  id: "demo",
  version: "1.0.0",
  files: [{ path: "art/villain-wins.webp", bytes: 1, sha256: "" }],
  pictures: { "villain-wins": { "x.demo.01": "art/villain-wins.webp" } },
  pictureCredits: { "villain-wins": { "x.demo.01": "Sub-Mariner #1 (Marvel, 1968)" } },
} as unknown as Parameters<typeof setPackArt>[0][number];

describe("packPictureCreditFor", () => {
  afterEach(() => resetPackArt());
  it("gives the credit line of a loaded pack's picture, and nothing else", () => {
    setPackArt([manifest], undefined);
    expect(packPictureCreditFor("villain-wins", "x.demo.01")).toBe("Sub-Mariner #1 (Marvel, 1968)");
    expect(packPictureCreditFor("villain-loses", "x.demo.01")).toBeUndefined();
    expect(packPictureCreditFor("villain-wins", "x.other.01")).toBeUndefined();
    expect(packPictureCreditFor("villain-wins", "01001")).toBeUndefined();
  });
  it("is undefined once the pack is gone", () => {
    setPackArt([manifest], undefined);
    setPackArt([], undefined);
    expect(packPictureCreditFor("villain-wins", "x.demo.01")).toBeUndefined();
  });
});
