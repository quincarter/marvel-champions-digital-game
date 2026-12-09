import { describe, expect, it, vi } from "vitest";

// Two loaded packs: a house rule that brings cards, and one that only changes the rules.
vi.mock("../../packs/pack-registry.js", () => ({
  loadedPacks: () => [
    {
      id: "hulk-angry-bf",
      name: "Don't Make Me Angry!",
      houseRule: {},
      cards: [{ id: "x.hulk-angry-bf.01" }],
      decks: [],
    },
    { id: "rules-only", name: "Rules only", houseRule: {}, cards: [], decks: [] },
  ],
  onLoadedPacksChange: () => () => {},
}));

const { packInfos } = await import("./pool-data.js");

describe("packInfos (#1387)", () => {
  it("lists a house rule that brings cards under Custom packs, so a wave pick keeps them", () => {
    const custom = packInfos().filter((pack) => pack.cycleId === "custom-packs");
    expect(custom.map((pack) => pack.code)).toEqual(["hulk-angry-bf"]);
  });
});
