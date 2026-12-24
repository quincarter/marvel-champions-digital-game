/**
 * `CardMoveWhy takenByEffect` (issue #1655): a card an ability takes out of the game, or puts in a scenario area, says on
 * its own move whose ability did it. A client reads that to tell a loss from the player's own doing.
 */
import { describe, expect, it } from "vitest";
import type { CardDestination, EffectSpec } from "./spec.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { stubEvent } from "./testing/fixtures.js";
import { gameAtFirstTurn, P1, playFree } from "./testing/wave3.js";

const taking = (id: string, to: CardDestination) => {
  const effects: readonly EffectSpec[] = [
    { kind: "createScenarioArea", name: "Vault" },
    {
      kind: "moveCards",
      cards: { kind: "zone", player: { kind: "controller" }, zone: "deck", top: { kind: "const", value: 1 } },
      to,
    },
  ];
  const ability = stubAbility(`${id}.action`, { trigger: { kind: "action" }, effects });
  return { card: stubEvent({ id, cost: 0, abilities: [ability.ref] }), ability };
};
const REMOVE = taking("remove", "removedFromGame");
const STORE = taking("store", { scenarioArea: "Vault" });
const DISCARD = taking("discard", "discard");
const deps = depsOf(REMOVE.ability, STORE.ability, DISCARD.ability);

const topCardsMove = ({ card }: ReturnType<typeof taking>) => {
  const state = gameAtFirstTurn({ cards: [card], deps, deck: [card.id] });
  const top = state.players.find((player) => player.playerId === P1)!.deck[0]!;
  const run = playFree(state, deps, card.id);
  const move = run.events.find((event) => event.type === "cardMoved" && event.instanceId === top);
  if (move?.type !== "cardMoved") throw new Error("the top card did not move");
  const played = run.events.find((event) => event.type === "cardPlayed");
  return { why: move.why, source: played?.type === "cardPlayed" ? played.instanceId : null };
};

describe("a card taken by an ability", () => {
  it.each([
    ["removed from the game", REMOVE],
    ["put in a scenario area", STORE],
  ])("%s names the card whose ability it was", (_, taker) => {
    const { why, source } = topCardsMove(taker);
    expect(source).not.toBeNull();
    expect(why).toEqual({ kind: "takenByEffect", sourceInstanceId: source });
  });

  it("a discard says nothing of the kind", () => {
    expect(topCardsMove(DISCARD).why).toBeUndefined();
  });
});
