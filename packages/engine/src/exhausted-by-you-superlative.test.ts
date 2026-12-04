/**
 * "After you exhaust X" (`on.exhausted` `byYou`, issue #1166) hears an encounter effect that exhausts a card you
 * control however it was picked: "exhaust the support you control with the lowest cost" is a superlative bound, then a
 * pick among the tied, and the player resolving it performs the exhaust (RRG 1.8 "You, Your", p. 49). The same effect
 * over "each support" names no player, so it is no player's exhaust.
 *
 * Synthetic cards only: a watcher that counts your exhausting a support, a cheaper widget, and the treacheries.
 */

import { describe, expect, it } from "vitest";
import type { AbilityDefinition, EngineDeps } from "./abilities.js";
import type { CardId } from "@mc/content";
import { mustInstance } from "./query.js";
import type { TargetQuery } from "./spec.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { stubEvent, stubSupport, stubTreachery } from "./testing/fixtures.js";
import { copiesOf, gameAtFirstTurn, onTopOfEncounterDeck, playerCardIntoPlay, playFree } from "./testing/wave3.js";

const def = (definition: AbilityDefinition) => definition;
const n = (value: number) => ({ kind: "const", value }) as const;

/** "Forced Response: After you exhaust a support, place a 'seen' counter on this card." */
const WATCH_RESPONSE = stubAbility(
  "watch.response",
  def({
    trigger: {
      kind: "response",
      forced: true,
      on: { on: "cardExhausted", targetIs: { categories: ["support"], controller: "you" }, playerIs: "controller" },
    },
    effects: [{ kind: "addCounters", target: { kind: "self" }, counterType: "seen", amount: n(1) }],
  }),
);
const WATCH = stubSupport({ id: "watch", cost: 3, abilities: [WATCH_RESPONSE.ref] });
const WIDGET = stubSupport({ id: "widget", cost: 0 });
const FILLER = stubTreachery({ id: "filler", boostIcons: 0 });

/** A treachery: "When Revealed: Exhaust the [`among`] with the lowest cost." */
function cheapest(id: string, among: TargetQuery) {
  const ability = stubAbility(
    `${id}.when-revealed`,
    def({
      trigger: { kind: "whenRevealed" },
      effects: [
        {
          kind: "bindTargets",
          slot: "cheap",
          target: {
            kind: "superlative",
            among: { kind: "each", query: among },
            order: "lowest",
            measure: { kind: "printedCost", of: { kind: "slot", slot: "candidate" } },
          },
        },
        { kind: "chooseTarget", slot: "pick", query: { inSlot: "cheap" }, chooser: { kind: "controller" } },
        { kind: "exhaust", target: { kind: "slot", slot: "pick" } },
      ],
    }),
  );
  return { ability, card: stubTreachery({ id, boostIcons: 0, abilities: [ability.ref] }) };
}
const YOURS = cheapest("cheap-yours", { categories: ["support"], controller: "you" });
const ANYONES = cheapest("cheap-any", { categories: ["support"] });
/** "Reveal the top card of the encounter deck." */
const REVEAL_ACTION = stubAbility(
  "reveal.action",
  def({ trigger: { kind: "action" }, effects: [{ kind: "revealEncounterCard", player: { kind: "controller" } }] }),
);
const REVEAL = stubEvent({ id: "reveal", cost: 0, abilities: [REVEAL_ACTION.ref] });

const deps: EngineDeps = depsOf(WATCH_RESPONSE, YOURS.ability, ANYONES.ability, REVEAL_ACTION);

function revealed(treachery: CardId) {
  const start = gameAtFirstTurn({
    cards: [WATCH, WIDGET, FILLER, REVEAL, YOURS.card, ANYONES.card],
    deps,
    deck: [WATCH.id, WIDGET.id, REVEAL.id],
    encounter: [YOURS.card.id, ANYONES.card.id, ...copiesOf(FILLER.id, 20)],
  });
  const watch = playerCardIntoPlay(start, WATCH.id);
  const widget = playerCardIntoPlay(watch.state, WIDGET.id);
  const { state } = playFree(onTopOfEncounterDeck(widget.state, treachery), deps, REVEAL.id);
  return { state, watch: watch.id, widget: widget.id };
}

describe("'after you exhaust' and an encounter effect's superlative pick", () => {
  it("exhausting the support you control with the lowest cost is you exhausting it", () => {
    const t = revealed(YOURS.card.id);
    expect(mustInstance(t.state, t.widget).exhausted).toBe(true);
    expect(mustInstance(t.state, t.watch).counters.seen ?? 0).toBe(1);
  });

  it("the same over each support, naming no player, is no player's exhaust", () => {
    const t = revealed(ANYONES.card.id);
    expect(mustInstance(t.state, t.widget).exhausted).toBe(true);
    expect(mustInstance(t.state, t.watch).counters.seen ?? 0).toBe(0);
  });
});
