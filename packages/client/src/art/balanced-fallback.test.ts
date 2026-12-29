import { describe, expect, it } from "vitest";
import { normalScansFor } from "./balanced-fallback.js";

describe("normalScansFor", () => {
  it("names the normal scan a Balanced scan stands in for, in every image type", () => {
    expect(normalScansFor("bundles/cards/16070-balanced.png")).toEqual([
      "bundles/cards/16070.png",
      "bundles/cards/16070.webp",
      "bundles/cards/16070.jpg",
      "bundles/cards/16070.jpeg",
      "bundles/cards/16070.avif",
    ]);
  });

  it("strips a variant too", () => {
    expect(normalScansFor("bundles/cards/16106a-balanced-nokree.png")[0]).toBe("bundles/cards/16106a.png");
  });

  it("names the official scan a V2-style scan stands in for", () => {
    expect(normalScansFor("bundles/cards-v2/01097b.png")[0]).toBe("bundles/cards/01097b.png");
    // Kang's stages 1A and 1B: one stem, two file types.
    expect(normalScansFor("bundles/cards-v2/11007a.png")[0]).toBe("bundles/cards/11007a.png");
    expect(normalScansFor("bundles/cards-v2/11007.png")).toEqual(["bundles/cards/11007a.jpg"]);
  });

  it("has nothing for any other path", () => {
    expect(normalScansFor("bundles/cards/16070.png")).toEqual([]);
  });
});
