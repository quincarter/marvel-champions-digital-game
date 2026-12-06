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
  skippedTextOf,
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

const none: ReadonlyMap<string, readonly string[]> = new Map();
/** Installed packs, none of which needs another. */
const have = (...ids: string[]): ReadonlyMap<string, readonly string[]> => new Map(ids.map((id) => [id, []]));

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
    const plan = installPlanOf(box, "box", none);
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

  it("leaves out what is already installed, but keeps it among the set's members", () => {
    const plan = installPlanOf(box, "box", have("scen-a", "hero-b", "cards"));
    expect(plan.items.map((item) => item.id)).toEqual(["scen-b", "hero-a", "box"]);
    expect(plan.members.map((one) => `${one.role}:${one.id}`)).toEqual([
      "required:scen-a",
      "required:cards",
      "required:scen-b",
      "included:hero-a",
      "included:hero-b",
      "self:box",
    ]);
  });

  it("is just the pack for one that needs and includes nothing", () => {
    expect(installPlanOf(box, "hero-a", none).items.map((item) => item.id)).toEqual(["hero-a"]);
  });

  it("refuses a loop of packs that need each other: the loader could never load them", () => {
    const loop = indexOf(entry("a", { requires: ["b"] }), entry("b", { requires: ["a"] }));
    const plan = installPlanOf(loop, "a", none);
    expect(plan.unavailable).toEqual([
      { id: "a", role: "required", reason: "cycle" },
      { id: "b", role: "required", reason: "cycle" },
    ]);
    expect(blockedTextOf(plan, loop)).toBe(
      "This pack needs Pack a (its packs need each other, so none can load), Pack b (its packs need each other, so none can load), so it cannot be installed now. Nothing was installed.",
    );
  });

  it("skips only the included branch caught in a loop", () => {
    const loopy = indexOf(
      entry("box", { includes: ["hero-a", "hero-b"] }),
      entry("hero-a", { requires: ["hero-a2"] }),
      entry("hero-a2", { requires: ["hero-a"] }),
      entry("hero-b"),
    );
    const plan = installPlanOf(loopy, "box", none);
    expect(plan.items.map((item) => item.id)).toEqual(["hero-b", "box"]);
    expect(blockedTextOf(plan, loopy)).toBeNull();
    expect(plan.unavailable.every((one) => one.role === "included" && one.branch === "hero-a")).toBe(true);
  });

  it("pins each item to the catalog entry and version it was planned from, with what it needs", () => {
    const plan = installPlanOf(box, "box", none);
    const scenB = plan.items.find((item) => item.id === "scen-b")!;
    expect(scenB.entry).toBe(box.packs[2]);
    expect(scenB.version).toBe("1.0.0");
    expect(scenB.needs).toEqual(["cards"]);
  });

  it("names packs the store cannot supply, and blocks only on a needed one", () => {
    const gaps = indexOf(
      entry("box", { requires: ["gone"], includes: ["missing"] }),
      entry("gone", { withdrawn: true }),
    );
    const plan = installPlanOf(gaps, "box", none);
    expect(plan.unavailable).toEqual([
      { id: "gone", role: "required", reason: "missing" },
      { id: "missing", role: "included", reason: "missing", branch: "missing" },
    ]);
    expect(blockedTextOf(plan, gaps)).toBe(
      "This pack needs Pack gone (not in the store), so it cannot be installed now. Nothing was installed.",
    );
    expect(skippedTextOf(plan, gaps)).toBe("Not installed with the set: missing (not in the store).");
    const onlyIncluded = indexOf(entry("box", { includes: ["missing"] }));
    expect(blockedTextOf(installPlanOf(onlyIncluded, "box", none), onlyIncluded)).toBeNull();
  });

  it("keeps an included pack's missing prerequisite out of the box's own needs", () => {
    const optional = indexOf(
      entry("box", { requires: ["scen-a"], includes: ["hero-a", "hero-b"] }),
      entry("scen-a"),
      entry("hero-a", { requires: ["hero-a-extras"] }),
      entry("hero-b"),
    );
    const plan = installPlanOf(optional, "box", none);
    expect(plan.items.map((item) => `${item.role}:${item.id}`)).toEqual([
      "required:scen-a",
      "included:hero-b",
      "self:box",
    ]);
    expect(plan.unavailable).toEqual([{ id: "hero-a-extras", role: "included", reason: "missing", branch: "hero-a" }]);
    expect(blockedTextOf(plan, optional)).toBeNull();
    expect(skippedTextOf(plan, optional)).toBe(
      "Not installed with the set: Pack hero-a (needs hero-a-extras (not in the store)).",
    );
  });

  it("brings the packs an included box set includes, once each, even when boxes include each other", () => {
    const nested = indexOf(
      entry("big", { includes: ["small", "hero-a"] }),
      entry("small", { includes: ["hero-b", "big"] }),
      entry("hero-a"),
      entry("hero-b"),
    );
    const plan = installPlanOf(nested, "big", none);
    expect(plan.items.map((item) => `${item.role}:${item.id}`)).toEqual([
      "included:small",
      "included:hero-a",
      "included:hero-b",
      "self:big",
    ]);
    expect(plan.unavailable).toEqual([]);
  });

  it("fetches an installed pack again when the loader reported it as not loading", () => {
    const plan = installPlanOf(
      box,
      "box",
      have("scen-a", "scen-b", "cards", "hero-a", "hero-b"),
      undefined,
      new Set(["hero-a"]),
    );
    expect(plan.items.map((item) => item.id)).toEqual(["hero-a", "box"]);
  });

  it("plans a broken pack fetched again from the catalog's needs, not its installed copy's", () => {
    const newer = indexOf(entry("hero", { requires: ["cards"] }), entry("cards"));
    const plan = installPlanOf(newer, "hero", new Map([["cards", []]]), undefined, new Set(["hero"]));
    expect(plan.items.map((item) => item.id)).toEqual(["hero"]);
    const dep = indexOf(entry("box", { includes: ["a"] }), entry("a", { requires: ["new-need"] }), entry("new-need"));
    const repaired = installPlanOf(dep, "box", new Map([["a", []]]), undefined, new Set(["a"]));
    expect(repaired.items.map((item) => item.id)).toEqual(["new-need", "a", "box"]);
  });

  it("makes a pack wait on a fetched pack behind an installed one in between", () => {
    const chain = indexOf(
      entry("box", { includes: ["a"] }),
      entry("a", { requires: ["b"] }),
      entry("b", { requires: ["c"] }),
      entry("c"),
    );
    const plan = installPlanOf(chain, "box", new Map([["b", ["c"]]]));
    expect(plan.items.map((item) => `${item.id}<${item.needs.join(",")}`)).toEqual(["c<", "a<c", "box<"]);
  });

  it("expands a nested box kept as installed from its installed copy's contents, not the catalog's", () => {
    const nested = indexOf(
      entry("big", { includes: ["small"] }),
      entry("small", { includes: ["new-hero"] }),
      entry("new-hero"),
      entry("old-hero"),
    );
    // The installed copy of the nested box includes old-hero, which was later removed.
    const plan = installPlanOf(nested, "big", have("small"), undefined, undefined, new Map([["small", ["old-hero"]]]));
    expect(plan.items.map((item) => item.id)).toEqual(["old-hero", "big"]);
    expect(plan.members.map((one) => one.id)).toContain("old-hero");
  });

  it("skips what a nested box would bring when that box cannot be installed", () => {
    const nested = indexOf(
      entry("big", { includes: ["small"] }),
      entry("small", { requires: ["gone"], includes: ["new-hero"] }),
      entry("new-hero"),
    );
    const plan = installPlanOf(nested, "big", none);
    expect(plan.items.map((item) => item.id)).toEqual(["big"]);
    expect(plan.unavailable.map((one) => one.id)).toContain("gone");
  });

  it("orders a pack two nested boxes bring after both, whatever their depth", () => {
    const deep = indexOf(
      entry("root", { includes: ["a", "c"] }),
      entry("a", { includes: ["x"] }),
      entry("c", { includes: ["b"] }),
      entry("b", { includes: ["x"] }),
      entry("x"),
    );
    const ids = installPlanOf(deep, "root", none).items.map((item) => item.id);
    expect(ids.indexOf("x")).toBeGreaterThan(ids.indexOf("a"));
    expect(ids.indexOf("x")).toBeGreaterThan(ids.indexOf("b"));
    expect(ids.at(-1)).toBe("root");
  });

  it("installs a prerequisite shared by the box and an included pack once, as the box's", () => {
    const shared = indexOf(
      entry("box", { requires: ["cards"], includes: ["hero-a"] }),
      entry("cards"),
      entry("hero-a", { requires: ["cards"] }),
    );
    const plan = installPlanOf(shared, "box", none);
    expect(plan.items.map((item) => `${item.role}:${item.id}`)).toEqual([
      "required:cards",
      "included:hero-a",
      "self:box",
    ]);
  });
});

describe("installPlanOf: what stops or thins a plan", () => {
  it("blocks the only missing pack the root needs, even with nothing else to install", () => {
    const solo = indexOf(entry("doom", { requires: ["cards"] }));
    const plan = installPlanOf(solo, "doom", none);
    expect(plan.items.map((item) => item.id)).toEqual(["doom"]);
    expect(blockedTextOf(plan, solo)).toMatch(/^This pack needs cards \(not in the store\)/);
  });

  it("treats a pack this game is too old for as unavailable", () => {
    const tooNew = (one: PackIndexEntry) => one.id !== "hero-b" && one.id !== "cards";
    const plan = installPlanOf(box, "box", none, tooNew);
    expect(plan.items.map((item) => item.id)).toEqual(["scen-a", "scen-b", "hero-a", "box"]);
    expect(plan.unavailable).toEqual([
      { id: "cards", role: "required", reason: "incompatible" },
      { id: "hero-b", role: "included", reason: "incompatible", branch: "hero-b" },
    ]);
    expect(blockedTextOf(plan, box)).toBe(
      "This pack needs Pack cards (needs a newer game), so it cannot be installed now. Nothing was installed.",
    );
  });

  it("plans a pack an installed pack still needs when it was removed", () => {
    const plan = installPlanOf(
      box,
      "box",
      new Map([
        ["scen-b", ["cards"]],
        ["scen-a", []],
      ]),
    );
    expect(plan.items.map((item) => item.id)).toEqual(["cards", "hero-a", "hero-b", "box"]);
  });
});

describe("box set words", () => {
  it("knows a box set by its included packs", () => {
    expect(isBoxSet(box.packs[0])).toBe(true);
    expect(isBoxSet(box.packs[1])).toBe(false);
    expect(includedPacksOf(box.packs[0]!)).toEqual(["hero-a", "hero-b"]);
  });

  it("says why a box set's missing pack cannot be installed now", () => {
    const shelf = indexOf(
      entry("box", { includes: ["gone", "pulled", "new"] }),
      entry("pulled", { withdrawn: true }),
      entry("new"),
    );
    const text = contentsParagraphOf(shelf.packs[0]!, shelf, new Set(), (one) => one.id !== "new") ?? "";
    expect(text).toContain("- gone (not in the store right now)");
    expect(text).toContain("- Pack pulled (not in the store right now)");
    expect(text).toContain("- Pack new (needs a newer version of the game)");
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
    expect(partialTextOf([{ name: "Thing", why: "download failed" }])).toBe(
      "Installed, but 1 pack of the set did not install or load: Thing (download failed).",
    );
  });
});
