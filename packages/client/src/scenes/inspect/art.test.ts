import { describe, expect, it } from "vitest";
import { PictureLeases } from "../../dom/picture-leases.js";
import { scanPictureOf } from "./art.js";

describe("scanPictureOf", () => {
  it("hands the page the scan's URL, with what to say if it does not load", () => {
    const leases = new PictureLeases();
    leases.begin();
    expect(scanPictureOf(leases, { key: "card-01001a", url: "/art/01001a.webp" }, "no scan")).toEqual({
      src: "/art/01001a.webp",
      missing: "no scan",
    });
    leases.end();
    leases.dispose();
  });

  it("gives no picture for a card with no scan", () => {
    const leases = new PictureLeases();
    leases.begin();
    expect(scanPictureOf(leases, null, "facedown")).toBeNull();
    leases.end();
    leases.dispose();
  });
});
