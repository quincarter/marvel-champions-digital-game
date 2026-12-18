/**
 * The "Nemesis sets as modular sets" house option (#1559) at the scenario builder: `nemesisModularSetIds` count toward
 * the scenario's number and are built as a counted modular set is, never for a hero at the table.
 */
import { activeEncounterDeckId, createGame } from "@mc/engine";
import { describe, expect, it } from "vitest";
import { encounterCardsOf } from "../core/setup.js";
import { PLAYABLE_CARDS } from "@mc/content";
import { firstLegal, settle } from "../testing/harness.js";
import { revealOnTurnEnd } from "../testing/modular-matrix.js";
import { PLAYABLE_DEPS, PLAYABLE_NEMESIS_SETS, playableScenario } from "./index.js";

const SPIDER_MAN = [{ starterDeckId: "core-spider-man-justice" }] as const;
const base = { seed: 1, players: SPIDER_MAN } as const;
const sorted = (ids: readonly unknown[] | undefined): string[] => [...(ids ?? [])].map(String).sort();

describe("a nemesis set taken as a modular set", () => {
  it("fills the scenario's count, its cards shuffled in, and the game deals", () => {
    const config = playableScenario("rhino", {
      ...base,
      modularSetIds: [],
      nemesisModularSetIds: ["iron_man_nemesis"],
    });
    const nemesisCards = encounterCardsOf(["iron_man_nemesis"], PLAYABLE_CARDS).map(String);
    expect(nemesisCards.length).toBeGreaterThan(0);
    const deck = sorted(config.encounterDeck);
    for (const id of nemesisCards) expect(deck).toContain(id);
    // The nemesis set is the pick: Rhino's recommended set is not dealt in its place.
    const bombScare = encounterCardsOf(["bomb_scare"], PLAYABLE_CARDS).map(String);
    expect(bombScare.length).toBeGreaterThan(0);
    for (const id of bombScare) expect(deck).not.toContain(id);
    expect(createGame(config, PLAYABLE_DEPS).ok).toBe(true);
  });

  it("counts toward a Fear No Evil scenario's number too, where the wave's own builder checks the count", () => {
    const config = playableScenario("art-museum-heist", {
      ...base,
      modularSetIds: ["cops"],
      nemesisModularSetIds: ["iron_man_nemesis"],
    });
    const deck = sorted(config.encounterDeck);
    for (const id of encounterCardsOf(["iron_man_nemesis"], PLAYABLE_CARDS).map(String)) expect(deck).toContain(id);
    expect(() =>
      playableScenario("art-museum-heist", {
        ...base,
        modularSetIds: ["cops", "the_owl"],
        nemesisModularSetIds: ["iron_man_nemesis"],
      }),
    ).toThrow();
  });

  it("counts toward the number: one pick too many is refused", () => {
    expect(() =>
      playableScenario("rhino", { ...base, modularSetIds: ["bomb_scare"], nemesisModularSetIds: ["iron_man_nemesis"] }),
    ).toThrow();
  });

  it("refuses a seated hero's own nemesis set, a set that is no nemesis set, and a missing pick list", () => {
    expect(() =>
      playableScenario("rhino", { ...base, modularSetIds: [], nemesisModularSetIds: ["spider_man_nemesis"] }),
    ).toThrow("hero at the table");
    expect(() =>
      playableScenario("rhino", { ...base, modularSetIds: [], nemesisModularSetIds: ["bomb_scare"] }),
    ).toThrow("not a playable nemesis set");
    expect(() => playableScenario("rhino", { ...base, nemesisModularSetIds: ["iron_man_nemesis"] })).toThrow(
      "other picks named",
    );
  });
});

describe("every playable nemesis set, taken as a modular set away from its hero", () => {
  // A nemesis set's cards are printed for a game with their hero in it ("your nemesis", the hero's own side scheme);
  // here the hero is not at the table, so each card must still deal and resolve without them.
  for (const set of PLAYABLE_NEMESIS_SETS) {
    it(`${set.id} builds, deals and resolves each of its cards at Rhino`, () => {
      const hero = set.nemesisOfIdentityId === "01001a" ? "core-she-hulk-aggression" : "core-spider-man-justice";
      const config = playableScenario("rhino", {
        seed: 3,
        players: [{ starterDeckId: hero }],
        modularSetIds: [],
        nemesisModularSetIds: [set.id],
      });
      const created = createGame(config, PLAYABLE_DEPS);
      if (!created.ok) throw new Error(`${set.id}: ${created.error.message}`);
      // Through setup (the mulligan) to the player phase, as a game starts.
      const state = settle(created.state, firstLegal, (s) => s.step.phase === "player", PLAYABLE_DEPS);
      const piles = state.encounterDecks[activeEncounterDeckId(state)]!;
      const ids = new Set(encounterCardsOf([set.id], PLAYABLE_CARDS).map(String));
      const seen = new Set<string>();
      for (const id of [...piles.deck, ...piles.discard]) {
        const printed = state.instances[id]!.cardId as string;
        if (!ids.has(printed) || seen.has(printed)) continue;
        seen.add(printed);
        // A throw here is an engine rejection or a choice that never settles; the card must also have come up.
        const run = revealOnTurnEnd(state, id, { form: "hero" });
        expect(run.revealed || run.state.outcome !== null, `${set.id} ${printed}`).toBe(true);
      }
      expect(seen.size).toBeGreaterThan(0);
    });
  }
});
