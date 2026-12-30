/**
 * Review of #1172, the client side of two costs (boards from the engine's `testing/counted-pick-cost.ts`, loaded with
 * `import.meta.glob` as `either-additional-play-cost.test.ts` loads its builder):
 *
 * - Radiate's "Remove all flame counters from X enemies →" on an event printed with cost X: the in-play picker asks
 *   for any number an X could give, and the pay step holds X to the number picked (the engine refuses any other X).
 * - Energy Surge's "Remove a counter from a [[Tech]] upgrade →" on a Uses upgrade holding its last charge counter and
 *   an all-purpose one: the command waits on which counter goes (`counterTypesPromptFor`), and both answers play.
 */

import { afterEach, beforeAll, describe, expect, test } from "vitest";
import {
  applyCommand,
  legalActions,
  tryPayment,
  type Command,
  type EngineDeps,
  type GameState,
  type InstanceId,
  type LegalAction,
} from "@mc/engine";
import { useEnglish, useSpanish } from "../i18n/test-language.js";
import { costChoiceTitle, counterTypesPromptFor, withCounterTypes } from "./cost-choice-model.js";
import { beginInPlayCostChoice, costChoicesOf, toggleInPlayPick } from "./in-play-cost-choice.js";
import { beginPayment } from "./payment-model.js";

const BUILDER = import.meta.glob("../../../engine/src/testing/counted-pick-cost.ts");
interface CountedPickTesting {
  readonly radiateGame: () => {
    readonly state: GameState;
    readonly deps: EngineDeps;
    readonly radiate: InstanceId;
    readonly energy: readonly [InstanceId, InstanceId];
    readonly goon: InstanceId;
    readonly brute: InstanceId;
    readonly hero: InstanceId;
  };
  readonly energySurgeGame: () => {
    readonly state: GameState;
    readonly deps: EngineDeps;
    readonly surge: InstanceId;
    readonly armor: InstanceId;
  };
  readonly ENERGY_SURGE_ABILITY: string;
}

let testing: CountedPickTesting;
beforeAll(async () => {
  const loader = Object.values(BUILDER)[0];
  if (!loader) throw new Error("no counted-pick-cost builder");
  testing = (await loader()) as CountedPickTesting;
});

const P1 = "p1" as const;

describe("Radiate: the enemies picked name X", () => {
  test("the picker offers 1 or 2 enemies, and the pay step starts and stays at the X picked", () => {
    const t = testing.radiateGame();
    const legal = legalActions(t.state, P1 as never, t.deps);
    if (legal.kind !== "turn") throw new Error("not a turn");
    const entry = legal.legal.find((e) => e.action.kind === "playCard" && e.action.instanceId === t.radiate);
    expect(entry).toBeDefined();
    const choice = beginInPlayCostChoice(t.state, t.deps, entry as LegalAction)!;
    expect(choice.slots.map(({ min, max, uncapped }) => ({ min, max, uncapped }))).toEqual([
      { min: 1, max: 2, uncapped: false },
    ]);
    const picked = toggleInPlayPick(toggleInPlayPick(choice, t.goon), t.brute);
    const costChoices = costChoicesOf(picked);
    const payment = beginPayment(
      t.state,
      P1 as never,
      { kind: "playCard", instanceId: t.radiate },
      null,
      t.deps,
      null,
      undefined,
      costChoices,
    )!;
    expect(payment).not.toBeNull();
    expect({ x: payment.x, range: payment.xRange }).toEqual({ x: 2, range: { min: 2, max: 2 } });
    const attempt = tryPayment(
      t.state,
      P1 as never,
      { kind: "playCard", instanceId: t.radiate },
      t.energy.map((id) => `hand:${id}`),
      { costChoices, x: 2 },
      t.deps,
    );
    if (!attempt.ok) throw new Error(attempt.message);
    const result = applyCommand(t.state, attempt.command, t.deps);
    if (!result.ok) throw new Error(result.error.message);
    // 7 flame counters removed, the heal capped at 5.
    expect(result.state.instances[t.hero]!.damage).toBe(3);
  });

  test("one enemy picked: X is 1", () => {
    const t = testing.radiateGame();
    const payment = beginPayment(
      t.state,
      P1 as never,
      { kind: "playCard", instanceId: t.radiate },
      null,
      t.deps,
      null,
      undefined,
      { flamed: [t.brute] },
    )!;
    expect({ x: payment.x, range: payment.xRange }).toEqual({ x: 1, range: { min: 1, max: 1 } });
  });
});

describe("Energy Surge: which counter comes off a Uses upgrade holding two types", () => {
  const surge = (t: ReturnType<CountedPickTesting["energySurgeGame"]>): Command => ({
    type: "useAbility",
    playerId: P1 as never,
    cardInstanceId: t.surge,
    abilityId: testing.ENERGY_SURGE_ABILITY as never,
    payment: [],
    costChoices: { tech: [t.armor] },
  });

  test("the command waits on the choice: one option per counter type", () => {
    const t = testing.energySurgeGame();
    const prompt = counterTypesPromptFor(t.state, t.deps, surge(t));
    expect(prompt).toEqual({
      kind: "counterTypes",
      options: [
        { counterTypes: { charge: 1 }, label: "1 charge" },
        { counterTypes: { allPurpose: 1 }, label: "1 all-purpose" },
      ],
    });
    // Answered, it is not asked again.
    expect(counterTypesPromptFor(t.state, t.deps, withCounterTypes(surge(t), { charge: 1 }))).toBeNull();
  });

  afterEach(useEnglish);

  test("in Spanish: the question, the log's 'carga' and the guide's 'genérico' for an all-purpose counter", () => {
    useSpanish();
    const t = testing.energySurgeGame();
    const prompt = counterTypesPromptFor(t.state, t.deps, surge(t))!;
    expect(costChoiceTitle(prompt)).toBe("¿Qué contadores quitas?");
    expect(prompt.kind === "counterTypes" && prompt.options.map((o) => o.label)).toEqual(["1 carga", "1 genérico"]);
  });

  test.each([
    [{ allPurpose: 1 }, true],
    [{ charge: 1 }, false],
  ])("answering %o plays; Armor stays in play: %s", (counterTypes, stays) => {
    const t = testing.energySurgeGame();
    const result = applyCommand(t.state, withCounterTypes(surge(t), counterTypes), t.deps);
    if (!result.ok) throw new Error(result.error.message);
    expect(result.state.players[0]!.playArea.includes(t.armor)).toBe(stays);
  });
});
