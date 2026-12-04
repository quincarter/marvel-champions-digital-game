/**
 * A lasting stat bonus over a group ("Each character that player controls gets +1 THW and +1 ATK until the end of the
 * phase", Lead from the Front 01070) targets none of the characters it affects: it raises no `targetChosen` for them,
 * only the choice of the player.
 *
 * Synthetic cards only: an event with that shape and an ally it affects.
 */

import { describe, expect, it } from "vitest";
import type { EngineDeps } from "./abilities.js";
import type { GameEvent } from "./events.js";
import type { InstanceId } from "./ids.js";
import { characterStat, mustPlayer } from "./query.js";
import type { TargetQuery } from "./spec.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { stubAlly, stubEvent } from "./testing/fixtures.js";
import { gameAtFirstTurn, P1, playerCardIntoPlay, playFree } from "./testing/wave3.js";

const THAT_PLAYERS_CHARACTERS: TargetQuery = {
  categories: ["character"],
  controlledBy: { kind: "slot", slot: "player" },
};
const LEAD = stubAbility("lead.action", {
  trigger: { kind: "action" },
  effects: [
    { kind: "choosePlayer", slot: "player", chooser: { kind: "controller" } },
    {
      kind: "modifyStatUntil",
      stat: "thw",
      amount: { kind: "const", value: 1 },
      affects: THAT_PLAYERS_CHARACTERS,
      until: "endOfPhase",
    },
    {
      kind: "modifyStatUntil",
      stat: "atk",
      amount: { kind: "const", value: 1 },
      affects: THAT_PLAYERS_CHARACTERS,
      until: "endOfPhase",
    },
  ],
});
const LEAD_CARD = stubEvent({ id: "lead", cost: 0, abilities: [LEAD.ref] });
const BUDDY = stubAlly({ id: "buddy", cost: 0, atk: 1, thw: 1, hp: 3 });

const deps: EngineDeps = depsOf(LEAD);

const chosenInstances = (events: readonly GameEvent[]): readonly InstanceId[] =>
  events.flatMap((e) => (e.type === "targetChosen" ? [...e.instanceIds] : []));

describe("a lasting stat bonus over each character a player controls", () => {
  it("raises no targetChosen for the characters it affects, and still gives them the bonus", () => {
    // Lead from the Front: only the chosen player is targeted; the +1 THW/+1 ATK is a lasting effect over "each
    // character that player controls" (RRG v1.8 Lasting Effects p.26: later entrants are affected too), not targeted at
    // those characters (FFG ruling June 2, 2026, Jubilee: "only targeting the chosen enemy"; June 15, 2023 #26).
    const start = gameAtFirstTurn({ cards: [LEAD_CARD, BUDDY], deps, deck: [LEAD_CARD.id, BUDDY.id] });
    const buddy = playerCardIntoPlay(start, BUDDY.id);
    const identity = mustPlayer(buddy.state, P1).identity.instanceId;

    const { state, events } = playFree(buddy.state, deps, LEAD_CARD.id);

    const chosen = chosenInstances(events);
    expect(chosen).not.toContain(buddy.id);
    expect(chosen).not.toContain(identity);
    expect(characterStat(state, buddy.id, "atk", deps)).toBe(2);
    expect(characterStat(state, buddy.id, "thw", deps)).toBe(2);
  });
});
