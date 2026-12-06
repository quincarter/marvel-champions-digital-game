import { describe, expect, it } from "vitest";
import type { PackIndex, PackIndexEntry } from "@mc/content";
import { PARTIAL_BOX_PREFIX, partialBoxVolumes } from "./partial-box-volumes.js";

const entry = (id: string, requires: string[] = [], includes?: string[], withdrawn = false): PackIndexEntry => ({
  id,
  kind: includes ? "campaign" : "scenario",
  name: `Pack ${id}`,
  creator: "Someone",
  summary: "",
  tags: [],
  approved: "2026-12-01",
  latest: "1.0.0",
  withdrawn,
  versions: {
    "1.0.0": {
      manifest: "m",
      base: "b/",
      zip: "z",
      zipBytes: 10,
      zipSha256: "0".repeat(64),
      requires: { app: ">=0.0.1", packs: requires },
      ...(includes ? { includes: { packs: includes } } : {}),
    },
  },
});

const index: PackIndex = {
  schema: 2,
  generated: "now",
  packs: [
    {
      ...entry("ff-box", ["scen-1", "scen-2", "scen-3"], ["hero-a"]),
      thumbnail: "https://packs.example/ff/thumb.webp",
    },
    entry("scen-1"),
    entry("scen-3"),
  ],
};

describe("partialBoxVolumes", () => {
  it("shows a box set the player has part of, counting the box itself among its packs", () => {
    expect(partialBoxVolumes(index, new Set(["scen-3"]), 101)).toEqual([
      {
        number: 101,
        campaignId: `${PARTIAL_BOX_PREFIX}ff-box`,
        boxCode: "",
        name: "Pack ff-box",
        custom: {
          packId: "ff-box",
          packName: "Pack ff-box",
          partial: { installed: 1, total: 5, cover: "https://packs.example/ff/thumb.webp" },
        },
      },
    ]);
  });

  it("shows nothing once the box is installed, with none of its packs, without a catalog, or for a withdrawn box", () => {
    expect(partialBoxVolumes(index, new Set(["ff-box", "scen-3"]), 101)).toEqual([]);
    expect(partialBoxVolumes(index, new Set(["other"]), 101)).toEqual([]);
    expect(partialBoxVolumes(undefined, new Set(["scen-3"]), 101)).toEqual([]);
    const gone = { ...index, packs: [entry("ff-box", ["scen-3"], ["hero-a"], true)] };
    expect(partialBoxVolumes(gone, new Set(["scen-3"]), 101)).toEqual([]);
  });
});
