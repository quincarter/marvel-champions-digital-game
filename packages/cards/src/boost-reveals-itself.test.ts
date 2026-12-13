/**
 * Every encounter card of the pool whose boost ability reveals the card itself, played as the boost card of an attack on
 * the second player (issue #1424): that player, who is defending, reveals it, never the first player (RRG 1.8 "Defend,
 * Defense", p. 16: "you" in a boost ability is the defending player; FFG ruling, January 26, 2026, Ruling 4). It is
 * revealed as the boost ability resolves, before the attack's damage, unless the card prints "after this activation".
 *
 * The cards are found by their printed text, so a new set's are covered without being listed here.
 */
import { cardId, PLAYABLE_CARDS, type AnyCard } from "@mc/content";
import { activeEncounterDeck, maxHitPoints, type GameEvent, type GameState, type InstanceId } from "@mc/engine";
import { describe, expect, it } from "vitest";
import { endTurn, firstLegal, identityOf, P1, P2, patchInstance, playerOf, type Picker } from "./testing/harness.js";
import { DEPS, rhino } from "./testing/qa-bench.js";
import { driveEventsPicking } from "./testing/staging.js";

/** Advance: no star, so nothing happens when it is the boost card. */
const FILLER = "01186";
/** Black Widow. */
const ALLY = "01075";

const boostTextOf = (card: AnyCard): string | null => {
  const text = "text" in card && card.text ? card.text.current : "";
  const line = text.split("\n").find((one) => /\bBoost:.*\breveal this (card|minion|scheme)\b/i.test(one));
  return line ? line.slice(line.indexOf("Boost:")) : null;
};

const IF_AN_ALLY_DEFENDS = /^Boost: If an ally is defending\b/i;
const AFTER = /^Boost: After this activation/i;

/**
 * Cards that reveal themselves always, or when an ally defends. Any other "Boost: If …, reveal this card" is the card's
 * own test's.
 */
const REVEALERS = PLAYABLE_CARDS.flatMap((card) => {
  const text = boostTextOf(card);
  return text && (!/^Boost: If\b/i.test(text) || IF_AN_ALLY_DEFENDS.test(text))
    ? [{ code: card.id as string, name: card.name, text }]
    : [];
});

/** An ally of P2's in play, ready, relabeled from a card of their deck. */
function withAllyForP2(state: GameState): { readonly state: GameState; readonly ally: InstanceId } {
  const ally = playerOf(state, P2).deck.at(-1)!;
  const relabeled = patchInstance(state, ally, { cardId: cardId(ALLY), faceup: true, controllerId: P2 });
  return {
    ally,
    state: {
      ...relabeled,
      players: relabeled.players.map((p) =>
        p.playerId === P2 ? { ...p, deck: p.deck.filter((id) => id !== ally), playArea: [...p.playArea, ally] } : p,
      ),
    },
  };
}

interface Attacked {
  readonly state: GameState;
  readonly events: readonly GameEvent[];
  readonly card: InstanceId;
}

/**
 * Rhino attacks P1 (boost: the filler), then P2 (boost: the card under test), whose hero defends, or their ally when the
 * card asks for one. `lethal`: P2 has 1 hit point left and nobody defends.
 */
function attackOnSecondPlayer(code: string, text: string, lethal = false): Attacked {
  const bench = withAllyForP2(rhino(2026, "core-spider-man-justice", "rhino", ["hawkeye-leadership"]));
  const p2Hero = identityOf(bench.state, P2);
  const start = lethal
    ? patchInstance(bench.state, p2Hero, { damage: maxHitPoints(bench.state, p2Hero, DEPS)! - 1 })
    : bench.state;
  const p2Defender = lethal ? "decline" : IF_AN_ALLY_DEFENDS.test(text) ? bench.ally : p2Hero;
  const pick: Picker = (state) => {
    const prompt = state.pendingChoice?.prompt;
    if (prompt?.kind !== "declareDefender") return firstLegal(state);
    // A minion revealed this way then attacks P2 itself, when the ally may be gone.
    const offered = state.pendingChoice!.options.some((o) => o.optionId === p2Defender);
    return [prompt.attack.targetPlayerId === P2 && offered ? p2Defender : "decline"];
  };
  const heroes: GameState = {
    ...start,
    players: start.players.map((p) => ({ ...p, identity: { ...p.identity, form: "hero" as const } })),
  };
  const [first, card] = activeEncounterDeck(heroes).deck;
  const staged = patchInstance(patchInstance(heroes, first!, { cardId: cardId(FILLER) }), card!, {
    cardId: cardId(code),
  });
  const { state, events } = driveEventsPicking(DEPS, staged, pick, endTurn(P1), endTurn(P2));
  return { state, events, card: card! };
}

describe('"Boost: Reveal this card" on an attack against the second player', () => {
  it("finds the cards by their text", () => {
    expect(REVEALERS.map((one) => one.code)).toEqual(
      expect.arrayContaining([
        "04084",
        "04092",
        "16074",
        "16140",
        "21068",
        "45149",
        "60073",
        "65006",
        "65028",
        "65035",
      ]),
    );
  });

  it.each(REVEALERS)("$code $name: the defending player reveals it ($text)", ({ code, text }) => {
    const { events, card } = attackOnSecondPlayer(code, text);
    const revealedAt = events.findIndex((e) => e.type === "encounterCardRevealed" && e.instanceId === card);
    const reveal = events[revealedAt];
    expect(reveal?.type === "encounterCardRevealed" ? reveal.playerId : "not revealed").toBe(P2);

    const attackedAt = events.findIndex((e) => e.type === "enemyActivated" && e.playerId === P2);
    const resolvedAt = events.findIndex((e, i) => i > attackedAt && e.type === "attackResolved");
    expect(attackedAt).toBeGreaterThanOrEqual(0);
    expect(resolvedAt).toBeGreaterThan(attackedAt);
    if (AFTER.test(text)) expect(revealedAt).toBeGreaterThan(resolvedAt);
    else expect(revealedAt).toBeLessThan(resolvedAt);
  });

  it.each(REVEALERS.filter((one) => AFTER.test(one.text)))(
    "$code $name: when that attack eliminates the defending player, the first player reveals it",
    ({ code, text }) => {
      const { state, events, card } = attackOnSecondPlayer(code, text, true);
      const eliminatedAt = events.findIndex((e) => e.type === "playerEliminated" && e.playerId === P2);
      const reveals = events.filter((e) => e.type === "encounterCardRevealed" && e.instanceId === card);
      expect(eliminatedAt).toBeGreaterThan(-1);
      expect(state.outcome ?? null).toBeNull();
      expect(reveals).toMatchObject([{ playerId: P1 }]);
      expect(events.indexOf(reveals[0]!)).toBeGreaterThan(eliminatedAt);
    },
  );
});
