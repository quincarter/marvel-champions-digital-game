/**
 * Every encounter card of the pool whose boost ability reveals the card itself, played as the boost card of an attack on
 * the second player (issue #1424): that player, who is defending, reveals it, never the first player (RRG 1.8 "Defend,
 * Defense", p. 16: "you" in a boost ability is the defending player; FFG ruling, January 26, 2026, Ruling 4). It is
 * revealed as the boost ability resolves, before the attack's damage, unless the card prints "after this activation".
 *
 * The cards are found by their printed text, so a new set's are covered without being listed here.
 */
import { cardId, PLAYABLE_CARDS, type AnyCard } from "@mc/content";
import { activeEncounterDeck, type GameEvent, type GameState, type InstanceId } from "@mc/engine";
import { describe, expect, it } from "vitest";
import { endTurn, P1, P2, patchInstance } from "./testing/harness.js";
import { drive, rhino } from "./testing/qa-bench.js";

/** Advance: no star, so nothing happens when it is the boost card. */
const FILLER = "01186";

const boostTextOf = (card: AnyCard): string | null => {
  const text = "text" in card && card.text ? card.text.current : "";
  const line = text.split("\n").find((one) => /\bBoost:.*\breveal this card\b/i.test(one));
  return line ? line.slice(line.indexOf("Boost:")) : null;
};

/** Cards that reveal themselves with no condition on it ("Boost: If …, reveal this card" is the card's own test's). */
const REVEALERS = PLAYABLE_CARDS.flatMap((card) => {
  const text = boostTextOf(card);
  return text && !/^Boost: If\b/i.test(text) ? [{ code: card.id as string, name: card.name, text }] : [];
});

/** Rhino attacks P1 (boost: the filler), then P2 (boost: the card under test). */
function attackOnSecondPlayer(code: string): { readonly events: readonly GameEvent[]; readonly card: InstanceId } {
  const start = rhino(2026, "core-spider-man-justice", "rhino", ["hawkeye-leadership"]);
  const heroes: GameState = {
    ...start,
    players: start.players.map((p) => ({ ...p, identity: { ...p.identity, form: "hero" as const } })),
  };
  const [first, card] = activeEncounterDeck(heroes).deck;
  const staged = patchInstance(patchInstance(heroes, first!, { cardId: cardId(FILLER) }), card!, {
    cardId: cardId(code),
  });
  const turnOne = drive(staged, endTurn(P1));
  const turnTwo = drive(turnOne.state, endTurn(P2));
  expect(turnOne.accepted && turnTwo.accepted).toBe(true);
  return { events: [...turnOne.events, ...turnTwo.events], card: card! };
}

describe('"Boost: Reveal this card" on an attack against the second player', () => {
  it("finds the cards by their text", () => {
    expect(REVEALERS.map((one) => one.code)).toEqual(
      expect.arrayContaining(["04084", "04092", "16074", "16140", "21068", "45149", "65035"]),
    );
  });

  it.each(REVEALERS)("$code $name: the defending player reveals it ($text)", ({ code, text }) => {
    const { events, card } = attackOnSecondPlayer(code);
    const revealedAt = events.findIndex((e) => e.type === "encounterCardRevealed" && e.instanceId === card);
    const reveal = events[revealedAt];
    expect(reveal?.type === "encounterCardRevealed" ? reveal.playerId : "not revealed").toBe(P2);

    const attackedAt = events.findIndex((e) => e.type === "enemyActivated" && e.playerId === P2);
    const resolvedAt = events.findIndex((e, i) => i > attackedAt && e.type === "attackResolved");
    expect(attackedAt).toBeGreaterThanOrEqual(0);
    expect(resolvedAt).toBeGreaterThan(attackedAt);
    if (/^Boost: After this activation/i.test(text)) expect(revealedAt).toBeGreaterThan(resolvedAt);
    else expect(revealedAt).toBeLessThan(resolvedAt);
  });
});
