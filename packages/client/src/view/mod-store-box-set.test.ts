import { describe, expect, it } from "vitest";
import type { PackIndex, PackIndexEntry } from "@mc/content";
import {
  blockedTextOf,
  contentsParagraphOf,
  extraCountOf,
  includedPacksOf,
  installPlanOf,
  isBoxSet,
  partialTextOf,
  stepPrefixOf,
} from "./mod-store-box-set.js";

const entry = (
  id: string,
  options: { requires?: string[]; includes?: string[]; withdrawn?: boolean } = {},
): PackIndexEntry => ({
  id,
  kind: options.includes ? "campaign" : "hero",
  name: `Pack ${id}`,
  creator: "Someone",
  summary: "",
  tags: [],
  approved: "2026-12-01",
  latest: "1.0.0",
  withdrawn: options.withdrawn ?? false,
  versions: {
    "1.0.0": {
      manifest: "m",
      base: "b/",
      zip: "z",
      zipBytes: 10,
      zipSha256: "0".repeat(64),
      requires: { app: ">=1.0.0", ...(options.requires ? { packs: options.requires } : {}) },
      ...(options.includes ? { includes: { packs: options.includes } } : {}),
    },
  },
});

const indexOf = (...packs: PackIndexEntry[]): PackIndex => ({ schema: 2, generated: "now", packs });

// A campaign box: needs two scenarios (one of which needs the campaign cards) and includes two heroes.
const box = indexOf(
  entry("box", { requires: ["scen-a", "scen-b"], includes: ["hero-a", "hero-b"] }),
  entry("scen-a"),
  entry("scen-b", { requires: ["cards"] }),
  entry("cards"),
  entry("hero-a"),
  entry("hero-b"),
);

describe("installPlanOf", () => {
  it("installs needed packs before the packs that need them, then the included ones, then the box", () => {
    const plan = installPlanOf(box, "box", new Set());
    expect(plan.items.map((item) => `${item.role}:${item.id}`)).toEqual([
      "required:scen-a",
      "required:cards",
      "required:scen-b",
      "included:hero-a",
      "included:hero-b",
      "self:box",
    ]);
    expect(plan.unavailable).toEqual([]);
    expect(extraCountOf(plan)).toBe(5);
  });

  it("leaves out what is already installed", () => {
    const plan = installPlanOf(box, "box", new Set(["scen-a", "hero-b", "cards"]));
    expect(plan.items.map((item) => item.id)).toEqual(["scen-b", "hero-a", "box"]);
  });

  it("is just the pack for one that needs and includes nothing", () => {
    expect(installPlanOf(box, "hero-a", new Set()).items.map((item) => item.id)).toEqual(["hero-a"]);
  });

  it("follows a loop of requires.packs once", () => {
    const loop = indexOf(entry("a", { requires: ["b"] }), entry("b", { requires: ["a"] }));
    expect(installPlanOf(loop, "a", new Set()).items.map((item) => item.id)).toEqual(["b", "a"]);
  });

  it("names packs the store cannot supply, and blocks only on a needed one", () => {
    const gaps = indexOf(
      entry("box", { requires: ["gone"], includes: ["missing"] }),
      entry("gone", { withdrawn: true }),
    );
    const plan = installPlanOf(gaps, "box", new Set());
    expect(plan.unavailable).toEqual([
      { id: "gone", role: "required" },
      { id: "missing", role: "included" },
    ]);
    expect(blockedTextOf(plan, gaps)).toBe(
      "This pack needs Pack gone, which the store does not offer right now. Nothing was installed.",
    );
    const onlyIncluded = indexOf(entry("box", { includes: ["missing"] }));
    expect(blockedTextOf(installPlanOf(onlyIncluded, "box", new Set()), onlyIncluded)).toBeNull();
  });
});

describe("box set words", () => {
  it("knows a box set by its included packs", () => {
    expect(isBoxSet(box.packs[0])).toBe(true);
    expect(isBoxSet(box.packs[1])).toBe(false);
    expect(includedPacksOf(box.packs[0]!)).toEqual(["hero-a", "hero-b"]);
  });

  it("lists a box set's packs, marking the installed ones", () => {
    expect(contentsParagraphOf(box.packs[0]!, box, new Set(["hero-a"]))).toBe(
      [
        "Box set: one install also brings these 4 packs:",
        "- Pack scen-a",
        "- Pack scen-b",
        "- Pack hero-a (installed)",
        "- Pack hero-b",
      ].join("\n"),
    );
    expect(contentsParagraphOf(box.packs[2]!, box, new Set())).toBe(
      "Needs these packs, installed with it:\n- Pack cards",
    );
    expect(contentsParagraphOf(box.packs[3]!, box, new Set())).toBeUndefined();
  });

  it("says which pack of the run is installing and which failed", () => {
    expect(stepPrefixOf({ name: "Human Torch", at: 3, of: 12 })).toBe("Human Torch (3 of 12): ");
    expect(stepPrefixOf(undefined)).toBe("");
    expect(partialTextOf([])).toBeNull();
    expect(partialTextOf([{ id: "hero-a", name: "Thing", role: "included" }])).toBe(
      "Installed, but 1 pack of the set did not install: Thing. Install it from its own page.",
    );
  });
});
