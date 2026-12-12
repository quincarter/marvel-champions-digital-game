import { PLAYABLE_CARDS } from "@mc/content";
import { consequentialAmountOf, constantAbilitiesDormant, createGame, type GameState } from "@mc/engine";
import { describe, expect, it, vi } from "vitest";
import { constant, exists, gets, not, query, YOUR_HERO } from "../../../dsl/index.js";
import { coreScenario } from "../../../core/setup.js";
import { buildCrossHeroDeck } from "../../../testing/cross-hero.js";
import { P1, firstLegal, identityOf, patchInstance, playerOf, settle } from "../../../testing/harness.js";
import { withForm } from "../../../testing/staging.js";
import { stagedInPlay } from "../../../wave9/falcon/testing.js";
import { WAVE11_DEPS as DEPS } from "../../index.js";

vi.setConfig({ testTimeout: 120_000 });

/**
 * The board dims a conditional constant while its `while` is false (#1424): Ronin (`fne` 60053, "While you do not
 * control any allies, your hero gets +1 DEF and gains retaliate 1") is on alone and off beside an ally. Generic: it
 * reads the ability's own `while`, not the card id. Also the ally's consequential damage the board shows (Patriot, `cw`
 * 56041).
 */
const RONIN = "60053";
const ALLY = "56041";

function coreGame(code: string): GameState {
  const config = coreScenario("rhino", {
    players: [{ starterDeckId: "core-black-panther-protection" }],
    seed: 1,
    difficulty: "standard",
    modularSetIds: [],
    cardPool: PLAYABLE_CARDS,
  } as never);
  const created = createGame(
    { ...config, players: [buildCrossHeroDeck(PLAYABLE_CARDS, "core-black-panther-protection", code)] },
    DEPS,
  );
  if (!created.ok) throw new Error(`${code}: ${created.error.code}`);
  return withForm(
    settle(created.state, firstLegal, (s) => s.step.phase === "player", DEPS),
    { heroForm: 0 },
  );
}

describe("conditional constants the board dims", () => {
  it("Ronin is dormant while you control an ally and live while you do not", () => {
    const alone = stagedInPlay(coreGame(RONIN), RONIN, { attach: true });
    const ronin = alone.id;
    expect(constantAbilitiesDormant(alone.state, ronin, DEPS)).toBe(false);

    const spare = playerOf(alone.state, P1).deck[0]!;
    const allied = stagedInPlay(patchInstance(alone.state, spare, { cardId: ALLY as never }), ALLY);
    expect(constantAbilitiesDormant(allied.state, ronin, DEPS)).toBe(true);
    // The ally's own constants are not conditional, and the hero has none.
    expect(constantAbilitiesDormant(allied.state, identityOf(allied.state, P1), DEPS)).toBe(false);
    expect(consequentialAmountOf(allied.state, DEPS, allied.id, "attack")).not.toBeNull();
    expect(consequentialAmountOf(allied.state, DEPS, identityOf(allied.state, P1), "attack")).toBeNull();
  });

  it("Ronin is dormant in alter-ego form, where YOUR_HERO reaches no card, whether or not you control an ally", () => {
    const alone = stagedInPlay(coreGame(RONIN), RONIN, { attach: true });
    expect(constantAbilitiesDormant(alone.state, alone.id, DEPS)).toBe(false);
    const alterEgo = withForm(alone.state, "alterEgo", P1);
    expect(constantAbilitiesDormant(alterEgo, alone.id, DEPS)).toBe(true);
  });

  it.each([
    ["50153", "Radiation Exposure: its printed -1 THW and -1 ATK apply without the Gamma trait"],
    ["40083", "Pushed to the Limit: its printed +1 ATK applies with no villain under Routed"],
    ["55016", "Crown of the Enchantress: its Forced Response works outside expert mode"],
    ["27181", "Snitches Get Stitches: its Forced Interrupt works while it is attached"],
  ])("%s is never dormant: %s", (code) => {
    const base = coreGame(RONIN);
    const spare = playerOf(base, P1).deck[0]!;
    const placed = stagedInPlay(patchInstance(base, spare, { cardId: code as never }), code, { attach: true });
    expect(constantAbilitiesDormant(placed.state, placed.id, DEPS)).toBe(false);
  });

  it("a card with one gated and one ungated effect is dormant only when neither is on", () => {
    const alone = stagedInPlay(coreGame(RONIN), RONIN, { attach: true });
    const noAllies = not(exists(query("ally", { controller: "you" })));
    const mixed = {
      ...DEPS,
      abilities: {
        ...DEPS.abilities,
        "60053.ronin-constant": constant(gets("def", 1, YOUR_HERO, { while: noAllies }), gets("atk", 1, YOUR_HERO)),
      },
    };
    // Alone: both are on. With an ally the gated one is off, but the ungated +1 ATK is still on.
    expect(constantAbilitiesDormant(alone.state, alone.id, mixed)).toBe(false);
    const spare = playerOf(alone.state, P1).deck[0]!;
    const allied = stagedInPlay(patchInstance(alone.state, spare, { cardId: ALLY as never }), ALLY);
    expect(constantAbilitiesDormant(allied.state, alone.id, mixed)).toBe(false);
    // In alter-ego form neither reaches a card.
    expect(constantAbilitiesDormant(withForm(allied.state, "alterEgo", P1), alone.id, mixed)).toBe(true);
  });
});
