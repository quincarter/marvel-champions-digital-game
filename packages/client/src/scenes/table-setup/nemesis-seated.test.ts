/**
 * Nemesis sets as modular sets (#1559): a hero seated after Random drew their own nemesis set. The flow takes the pick
 * back out; until it does, Deal waits with a line in the player's language, never the card builder's refusal.
 */
import { describe, expect, it, vi } from "vitest";
import { CORE_STARTER_DECKS, deckFromStarterDeck } from "@mc/content";
import { CARDS_BY_ID, POOL_SCENARIOS, POOL_VERSION } from "../../content/pool.js";
import { withoutNemesisModularSets } from "../../view/modular-random.js";
import { initialSetupDraft, setModularSetIds } from "../../view/setup-draft.js";
import { tableModelOf } from "./model.js";

vi.mock("../../session.js", async () => {
  const { defaultSettings } = await import("../../settings.js");
  const settings = { ...defaultSettings(), nemesisModularSets: true };
  return { appSession: () => ({ settings }) };
});

const ironMan = deckFromStarterDeck(
  CORE_STARTER_DECKS.find((deck) => deck.identityCardId === "01029a")!,
  POOL_VERSION,
);
const draftWith = (picks: readonly string[]) =>
  setModularSetIds(initialSetupDraft({ scenarioId: "rhino", seatDeckId: ironMan.id as string, seed: 1 }), picks);

const table = {
  scenario: POOL_SCENARIOS.find((scenario) => scenario.id === "rhino")!,
  cardsById: CARDS_BY_ID,
  seatedIdentityIds: ["01029a"],
};

describe("a seated hero's own nemesis set drawn as a modular set", () => {
  it("holds Deal with a translated line, and the flow's cleanup takes it out so the game deals", () => {
    const drawn = draftWith(["iron_man_nemesis"]);
    const held = tableModelOf(drawn, [ironMan]);
    expect(held.dealBlocked).toContain("nemesis set");
    expect(held.dealBlocked).not.toContain("belongs to a hero at the table");

    const kept = withoutNemesisModularSets(drawn, table);
    expect(kept.modularSetIds).toEqual([]);
    expect(tableModelOf(setModularSetIds(kept, ["bomb_scare"]), [ironMan]).dealBlocked).toBeNull();
  });

  it("another hero's nemesis set stays and deals", () => {
    const other = draftWith(["spider_man_nemesis"]);
    expect(withoutNemesisModularSets(other, table)).toBe(other);
    expect(tableModelOf(other, [ironMan]).dealBlocked).toBeNull();
  });
});
