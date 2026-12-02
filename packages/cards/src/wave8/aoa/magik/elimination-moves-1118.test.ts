/**
 * Issue #1118 (PR #1119 review): an eliminated player's hand, deck and dealt cards go to discard piles (RRG 1.8 "Player
 * Elimination", p. 34, step 4), and each of those moves says so (`cardMoved.why`), so the log never reads the cleanup
 * as a mill. Magik shows why the log can't infer it from the events around the moves instead: she is marked eliminated
 * before her deck empties, her constant stops showing the top card, and a `deckTopHidden` lands among the moves.
 */
import { AOA_CARDS, AOA_STARTER_DECKS, CORE_CARDS } from "@mc/content";
import { createGame, type EngineDeps, type GameEvent, type GameState } from "@mc/engine";
import { describe, expect, it } from "vitest";
import { coreScenario } from "../../../core/setup.js";
import { P1, applyOk, firstLegal, identityOf, playerOf, settle } from "../../../testing/harness.js";
import { driveEventsPicking, withDamage } from "../../../testing/staging.js";
import { WAVE7_ABILITIES } from "../../../wave7/index.js";
import { MAGIK_IDENTITY } from "./identity.js";

const DECK = AOA_STARTER_DECKS.find((d) => d.id === "magik-aggression")!;
const DEPS: EngineDeps = { abilities: { ...WAVE7_ABILITIES, ...MAGIK_IDENTITY } };

function setupGame(): GameState {
  const config = coreScenario("rhino", {
    players: [{ starterDeckId: "core-spider-man-justice" }],
    seed: 1,
    difficulty: "standard",
    modularSetIds: [],
    cardPool: [...CORE_CARDS, ...AOA_CARDS],
  } as never);
  const seat = {
    identityCardId: DECK.identityCardId,
    aspects: DECK.aspects,
    deck: DECK.cards.flatMap((c) => Array.from({ length: c.quantity }, () => c.cardId)),
  };
  const created = createGame({ ...config, players: [seat] }, DEPS);
  if (!created.ok) throw new Error(created.error.message);
  return settle(created.state, firstLegal, (s) => s.step.phase === "player", DEPS);
}

/** Magik in hero form with 9 damage, her first turn ended: Rhino's attack waits on her defense, her hand emptied. */
function attackedWithEmptyHand(): GameState {
  let s = setupGame();
  s = {
    ...s,
    players: s.players.map((p) => ({ ...p, identity: { ...p.identity, form: "hero", heroFormIndex: 0 } })),
  };
  s = applyOk(withDamage(s, identityOf(s), 9), { type: "endTurn", playerId: P1 }, DEPS).state;
  s = settle(s, firstLegal, (x) => x.step.phase === "villain" && x.pendingChoice !== null, DEPS);
  expect(s.pendingChoice).toBeTruthy();
  expect(s.pendingChoice!.prompt.kind).toBe("declareDefender");
  // Test surgery: her hand (refilled as the turn ended) goes to her discard pile, so her deck is the first zone emptied.
  return {
    ...s,
    players: s.players.map((p) => (p.playerId === P1 ? { ...p, hand: [], discard: [...p.hand, ...p.discard] } : p)),
  };
}

describe("issue #1118: an eliminated player's cleanup moves say why", () => {
  it("Magik defeated in hero form with an empty hand: every deck move is the elimination's, a hidden top among them", () => {
    const before = attackedWithEmptyHand();
    const deckSize = playerOf(before, P1).deck.length;
    expect(deckSize).toBeGreaterThan(1);
    const { state, events } = driveEventsPicking(DEPS, before, firstLegal);
    expect(playerOf(state, P1).eliminated).toBe(true);
    const defeated = events.findIndex((e) => e.type === "characterDefeated");
    const eliminated = events.findIndex((e) => e.type === "playerEliminated");
    expect(defeated).toBeGreaterThan(-1);
    const cleanup = events.slice(defeated + 1, eliminated);
    const deckMoves = cleanup.filter(
      (e): e is Extract<GameEvent, { type: "cardMoved" }> =>
        e.type === "cardMoved" && e.from.kind === "deck" && e.to.kind === "discard",
    );
    expect(deckMoves).toHaveLength(deckSize);
    expect(deckMoves.every((e) => e.why?.kind === "playerEliminated")).toBe(true);
    // The event a forward scan stopped at: shown before, hidden once she is eliminated, after the first deck move.
    const hidden = cleanup.findIndex((e) => e.type === "deckTopHidden");
    const firstMove = cleanup.indexOf(deckMoves[0]!);
    expect(hidden).toBeGreaterThan(firstMove);
    expect(cleanup.slice(hidden + 1).some((e) => e.type === "cardMoved" && e.why?.kind === "playerEliminated")).toBe(
      true,
    );
  });

  it("only the cleanup's moves carry the reason: none before the defeat or after the elimination", () => {
    const { events } = driveEventsPicking(DEPS, attackedWithEmptyHand(), firstLegal);
    const defeated = events.findIndex((e) => e.type === "characterDefeated");
    const eliminated = events.findIndex((e) => e.type === "playerEliminated");
    const tagged = events.flatMap((e, i) => (e.type === "cardMoved" && e.why ? [i] : []));
    expect(tagged.length).toBeGreaterThan(0);
    expect(tagged.every((i) => i > defeated && i < eliminated)).toBe(true);
    expect(events.slice(0, defeated).some((e) => e.type === "cardMoved")).toBe(true);
  });
});
