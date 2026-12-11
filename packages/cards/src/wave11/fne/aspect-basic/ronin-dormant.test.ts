import { PLAYABLE_CARDS } from "@mc/content";
import { consequentialAmountOf, constantAbilitiesDormant, createGame, type GameState } from "@mc/engine";
import { describe, expect, it, vi } from "vitest";
import { coreScenario } from "../../../core/setup.js";
import { buildCrossHeroDeck } from "../../../testing/cross-hero.js";
import { P1, firstLegal, identityOf, patchInstance, playerOf, settle } from "../../../testing/harness.js";
import { withForm } from "../../../testing/staging.js";
import { stagedInPlay } from "../../../wave9/falcon/testing.js";
import { WAVE11_DEPS as DEPS } from "../../index.js";

vi.setConfig({ testTimeout: 120_000 });

/**
 * The board dims a conditional constant while its `while` is false (#1424): Ronin (`fne` 60053, "While you do not control
 * any allies, your hero gets +1 DEF and gains retaliate 1") is on alone and off beside an ally. Generic: it reads the
 * ability's own `while`, not the card id. Also the ally's consequential damage the board shows (Patriot, `cw` 56041).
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
});
