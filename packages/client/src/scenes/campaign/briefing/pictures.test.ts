import { afterEach, describe, expect, it } from "vitest";
import { setPackArtResolver } from "../../../art/art-source.js";
import { PictureLeases } from "../../../dom/picture-leases.js";
import { campaignCardsById } from "../../../content/campaign-pool.js";
import { heroFace } from "./pictures.js";

describe("heroFace with an identity printing (issue #1186)", () => {
  const leases = new PictureLeases();
  const identityId = "01001a";
  afterEach(() => setPackArtResolver(() => null));

  it("shows the printing's own hero face, filed under the printing's code", () => {
    expect(campaignCardsById().has(identityId)).toBe(true);
    setPackArtResolver((code) => (code === "x.ff.01g" ? { key: "scene:x.ff.01g", url: "/guardian.webp" } : null));
    expect(heroFace(leases, identityId, "x.ff.01g")?.src).toBe("/guardian.webp");
    expect(heroFace(leases, identityId)?.src).not.toBe("/guardian.webp");
  });
});
