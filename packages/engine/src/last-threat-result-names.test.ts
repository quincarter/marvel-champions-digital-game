/**
 * "If this removes the last threat": the removal reports it as `<bind>.removedLastThreat` and `<bind>.lastThreatRemoved`,
 * whether the ability is labeled "(thwart)" or not. A name one of the two never set would leave a script's bonus silently
 * dead (#1655). Synthetic cards.
 */
import type { CardId } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { AbilityDefinition } from "./abilities.js";
import { mustInstance } from "./query.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { runCommandsPicking } from "./testing/drive.js";
import { stubSupport } from "./testing/fixtures.js";
import { defaultPick } from "./testing/scenario.js";
import { copiesOf, gameAtFirstTurn, P1, playerCardIntoPlay } from "./testing/wave3.js";

const n = (value: number) => ({ kind: "const", value }) as const;
const NAMES = ["removedLastThreat", "lastThreatRemoved"] as const;

/** "Action [(thwart)]: Remove 3 threat from the main scheme. If this removes the last threat, place 1 counter here." */
const remover = (label: boolean) =>
  stubAbility(label ? "labeled.action" : "plain.action", {
    trigger: { kind: "action" },
    ...(label ? { label: ["thwart"] as const } : {}),
    effects: [
      { kind: "removeThreat", target: { kind: "mainScheme" }, amount: n(3), bind: "taken" },
      ...NAMES.map(
        (name) =>
          ({
            kind: "if",
            condition: { kind: "varAtLeast", name: `taken.${name}`, amount: 1 },
            then: [{ kind: "addCounters", target: { kind: "self" }, counterType: name, amount: n(1) }],
          }) as const,
      ),
    ],
  } satisfies AbilityDefinition);

describe.each([
  ["a (thwart)-labeled removal", true],
  ["a plain removal", false],
])("%s", (_, label) => {
  const ability = remover(label);
  const card = stubSupport({ id: "remover", cost: 0, abilities: [ability.ref] });
  const deps = depsOf(ability);

  it.each([
    [3, 1],
    [4, 0],
  ])("from %i threat, sets each name %i time(s)", (threat, times) => {
    const base = gameAtFirstTurn({ deck: copiesOf(card.id as CardId, 20), cards: [card], deps });
    const placed = playerCardIntoPlay(base, card.id);
    const main = placed.state.mainScheme.instanceId;
    const at = {
      ...placed.state,
      instances: { ...placed.state.instances, [main]: { ...mustInstance(placed.state, main), threat } },
    };
    const command = {
      type: "useAbility",
      playerId: P1,
      cardInstanceId: placed.id,
      abilityId: ability.ref.id,
      payment: [],
    } as const;
    const after = runCommandsPicking(at, deps, defaultPick, command).state;
    expect(NAMES.map((name) => mustInstance(after, placed.id).counters[name] ?? 0)).toEqual([times, times]);
  });
});
