import { afterEach, describe, expect, it, vi } from "vitest";
import { CORE_CARDS, type AnyCard } from "@mc/content";
import { forgetRunPacks, setOpenRunPacks } from "../../campaign/run-packs.js";
import type { PackRuntime } from "../../packs/pack-runtime.js";
import { browsablePool, identityOptions } from "../../view/deck-builder-model.js";

// Two loaded packs: a house rule that brings cards, and one that only changes the rules.
vi.mock("../../packs/pack-registry.js", () => ({
  loadedPacks: () => [
    {
      id: "hulk-angry-bf",
      version: "1.0.0",
      name: "Don't Make Me Angry!",
      houseRule: {},
      requires: [],
      cards: [{ id: "x.hulk-angry-bf.01" }],
      decks: [],
    },
    { id: "rules-only", version: "1.0.0", name: "Rules only", houseRule: {}, requires: [], cards: [], decks: [] },
  ],
  onLoadedPacksChange: () => () => {},
}));

const { packInfos, setCampaignMode } = await import("./pool-data.js");

const basic = CORE_CARDS.find((c) => "aspect" in c && c.aspect === "basic" && c.type === "event")!;
const runCard = { ...basic, id: "x.gone-mod.01", name: "Gone Card", setCode: "gone-mod", cycleId: "gone-mod" };
/** A run's copy of a pack that has since been uninstalled. */
const gone = { id: "gone-mod", version: "1.0.0", name: "Gone mod", requires: [], cards: [runCard], decks: [] };

afterEach(() => {
  setCampaignMode(false);
  forgetRunPacks();
});

describe("packInfos (#1387)", () => {
  it("lists a house rule that brings cards under Custom packs, so a wave pick keeps them", () => {
    const custom = packInfos().filter((pack) => pack.cycleId === "custom-packs");
    expect(custom.map((pack) => pack.code)).toEqual(["hulk-angry-bf"]);
  });

  it("in a campaign's deck editor, lists the run's own copy of a pack no longer installed; elsewhere it doesn't", () => {
    setOpenRunPacks([gone as unknown as PackRuntime]);
    setCampaignMode(true);
    const infos = packInfos();
    expect(infos.filter((p) => p.cycleId === "custom-packs").map((p) => p.code)).toEqual(["gone-mod", "hulk-angry-bf"]);
    const spiderMan = identityOptions(CORE_CARDS).find((c) => c.name === "Spider-Man")!;
    const pool = [...CORE_CARDS, runCard as unknown as AnyCard];
    const ids = (cycleIds: string[]) =>
      browsablePool(pool, spiderMan, ["justice"], { cycleIds }, undefined, infos).map((c) => c.id as string);
    expect(ids(["custom-packs"])).toEqual(["x.gone-mod.01"]);
    expect(ids(["core"])).not.toContain("x.gone-mod.01");
    setCampaignMode(false);
    expect(packInfos().map((p) => p.code)).not.toContain("gone-mod");
  });
});
