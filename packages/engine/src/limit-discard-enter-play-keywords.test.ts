/**
 * Issue #1884. A card discarded to a limit on cards in play as it enters play (RRG 1.8 "Restricted", p. 38; "Ally
 * Limit", p. 7) gets nothing its keywords place: it holds no counters in the discard pile, and has the printed number
 * when it is played again. It did enter play, so what responds to that still does.
 *
 * Synthetic cards shaped like Plasma Pistol (20022: "Restricted. Uses (3 charge counters)."): the engine names no card.
 */
import type { CardId } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { EngineDeps } from "./abilities.js";
import { applyCommand } from "./engine.js";
import type { InstanceId } from "./ids.js";
import { NO_STATUSES, type GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { stubAlly, stubSupport, stubUpgrade } from "./testing/fixtures.js";
import { giveCard, resolvePending } from "./testing/scenario.js";
import { copiesOf, gameAtFirstTurn, P1 } from "./testing/wave3.js";

const USES = { name: "uses", count: 3, counterType: "charge" } as const;
const PISTOL = stubUpgrade({ id: "pistol", cost: 0, keywords: [{ name: "restricted" }, USES] });
const ALLY = stubAlly({
  id: "loaded-ally",
  cost: 0,
  atk: 1,
  thw: 1,
  hp: 2,
  keywords: [USES, { name: "toughness" }, { name: "hinder", value: 2 }],
});
/** "Response: after a card enters play, place 1 seen counter here", on any card. */
const WATCH = stubAbility("watcher.response", {
  trigger: { kind: "response", forced: true, on: { on: "cardEntersPlay" } },
  effects: [
    { kind: "addCounters", target: { kind: "self" }, counterType: "seen", amount: { kind: "const", value: 1 } },
  ],
});
const WATCHER = stubSupport({ id: "watcher", cost: 0, abilities: [WATCH.ref] });
const deps: EngineDeps = depsOf(WATCH);

const start = (): GameState =>
  gameAtFirstTurn({
    cards: [PISTOL, ALLY, WATCHER],
    deps,
    deck: [...copiesOf(PISTOL.id, 3), ...copiesOf(ALLY.id, 4), WATCHER.id],
  });

/** Plays a copy of `card`; `discard` answers the limit choice it must raise, or none may come up. */
function play(
  state: GameState,
  card: CardId,
  discard?: (played: InstanceId) => InstanceId,
): { state: GameState; id: InstanceId } {
  const given = giveCard(state, P1, card);
  const result = applyCommand(
    given.state,
    { type: "playCard", playerId: P1, cardInstanceId: given.id, payment: [], attachToInstanceId: null },
    deps,
  );
  if (!result.ok) throw new Error(result.error.message);
  if (discard === undefined) {
    expect(result.state.pendingChoice).toBeNull();
    return { state: result.state, id: given.id };
  }
  expect(result.state.pendingChoice?.prompt.kind).toMatch(/^discard(Restricted|OverAllyLimit)$/);
  return { state: resolvePending(result.state, [discard(given.id)], deps), id: given.id };
}

const itself = (played: InstanceId): InstanceId => played;
const discardPile = (state: GameState) => state.players[0]!.discard;

describe("a card discarded to a limit as it enters play", () => {
  it("a restricted card has no uses counters in the discard pile, and the printed number when played again", () => {
    const first = play(start(), PISTOL.id);
    const second = play(first.state, PISTOL.id);
    const third = play(second.state, PISTOL.id, itself);
    expect(discardPile(third.state)).toContain(third.id);
    expect(third.state.instances[third.id]!.counters).toEqual({});

    const again = play(third.state, PISTOL.id, () => first.id);
    expect(again.id).toBe(third.id);
    expect(again.state.instances[third.id]!.counters).toEqual({ charge: 3 });
  });

  it("the card that stays keeps its counters when an older one is discarded", () => {
    const first = play(start(), PISTOL.id);
    const second = play(first.state, PISTOL.id);
    const third = play(second.state, PISTOL.id, () => first.id);
    expect(third.state.instances[third.id]!.counters).toEqual({ charge: 3 });
    expect(third.state.instances[first.id]!.counters).toEqual({});
  });

  it("an ally over the ally limit has no counters, tough status card or hinder threat in the discard pile", () => {
    let state = start();
    for (let i = 0; i < 3; i++) state = play(state, ALLY.id).state;
    const fourth = play(state, ALLY.id, itself);
    expect(discardPile(fourth.state)).toContain(fourth.id);
    const { counters, statuses, threat } = fourth.state.instances[fourth.id]!;
    expect({ counters, statuses, threat }).toEqual({ counters: {}, statuses: NO_STATUSES, threat: 0 });
  });

  it("still entered play for what responds to it", () => {
    const watcher = play(start(), WATCHER.id);
    const before = watcher.state.instances[watcher.id]!.counters.seen ?? 0;
    const seen = (state: GameState) => (state.instances[watcher.id]!.counters.seen ?? 0) - before;
    const second = play(play(watcher.state, PISTOL.id).state, PISTOL.id);
    const third = play(second.state, PISTOL.id, itself);
    expect([seen(second.state), seen(third.state)]).toEqual([2, 3]);
  });
});
