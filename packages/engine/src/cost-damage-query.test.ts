/** `damageCostPaysFor` (issue #1655): whether an interrupt window's damage is a cost of taking damage, and for what. */
import { describe, expect, it } from "vitest";
import type { AbilityDefinition } from "./abilities.js";
import { couldLessenDamage, damageCostPaysFor } from "./cost-damage-query.js";
import { startSession } from "./engine.js";
import type { Command } from "./commands.js";
import { mustPlayer } from "./query.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { driveSession } from "./testing/drive.js";
import { stubEvent, stubSideScheme, stubSupport } from "./testing/fixtures.js";
import { defaultPick, giveCard } from "./testing/scenario.js";
import { encounterCardInVillainArea, gameAtFirstTurn, P1, playerCardIntoPlay } from "./testing/wave3.js";

const n = (value: number) => ({ kind: "const", value }) as const;
const you = { kind: "identityOf", player: { kind: "controller" } } as const;
const robot = (id: string, definition: Partial<AbilityDefinition>) =>
  stubAbility(id, { trigger: { kind: "action" }, effects: [], ...definition } as AbilityDefinition);

/** "Interrupt: When you would take damage, prevent 1 of it." */
const WALL = robot("wall.interrupt", {
  trigger: {
    kind: "interrupt",
    forced: false,
    on: { on: "dealDamage", targetIs: { categories: ["identity"] } },
  } as never,
  effects: [{ kind: "preventDamage", amount: n(1) }],
});
const CAT = robot("cat.constant", {
  trigger: { kind: "constant", rules: [{ kind: "additionalThwartCost", scheme: { self: true }, indirectDamage: 2 }] },
});
/** The same with a resource to spend first, so the damage is taken inside a branch. */
const TOLL = robot("toll.constant", {
  trigger: {
    kind: "constant",
    rules: [{ kind: "additionalThwartCost", scheme: { self: true }, resources: { generic: 1 }, indirectDamage: 2 }],
  },
});
/** "As an additional cost to change form, take 1 damage." */
const STING = robot("sting.constant", {
  trigger: {
    kind: "constant",
    rules: [{ kind: "formChangeCost", player: { kind: "controller" }, cost: { damageSelf: 1 } }],
  } as never,
});
const PAYS = robot("pays.action", { cost: { damageSelf: 2 } as never });
const HURTS = robot("hurts.action", { effects: [{ kind: "dealDamage", amount: n(2), target: you }] as never });
const THWARTS = robot("thwarts.action", {
  effects: [
    {
      kind: "thwart",
      amount: n(2),
      target: { kind: "each", query: { categories: ["sideScheme"] } },
    },
  ] as never,
});
/** "Deal 1 damage to your identity and take 2 damage →": the first cost stays paid whatever is prevented. */
const BOTH = robot("both.action", {
  cost: {
    damageCards: { slot: "hit", query: { categories: ["identity"] }, min: 1, max: 1, amount: 1 },
    damageSelf: 2,
  } as never,
});
const deps = depsOf(WALL, CAT, PAYS, HURTS, THWARTS, BOTH, TOLL, STING);
const wall = stubSupport({ id: "wall", cost: 0, abilities: [WALL.ref] });
const CAT_CARD = stubSideScheme({ id: "cat", startingThreat: 6, abilities: [CAT.ref] });
const TOLL_CARD = stubSideScheme({ id: "toll", startingThreat: 6, abilities: [TOLL.ref] });

/** Whether the 2 damage cost of `PAYS` was settled as paid, with `stop` used on it. */
function settledWith(stop: typeof WALL): readonly boolean[] {
  const using = depsOf(stop, PAYS);
  const source = stubSupport({ id: "source", cost: 0, abilities: [PAYS.ref] });
  const start = gameAtFirstTurn({ cards: [wall, source], deps: using, deck: [wall.id, source.id] });
  const placed = playerCardIntoPlay(playerCardIntoPlay(start, wall.id as never).state, source.id as never);
  const command = {
    type: "useAbility",
    playerId: P1,
    cardInstanceId: placed.id,
    abilityId: PAYS.ref.id,
    payment: [],
  } as unknown as Command;
  const { events } = driveSession(startSession(placed.state), using, [command], (s) =>
    s.pendingChoice?.prompt.kind === "chooseTriggers" ? [s.pendingChoice.options[0]!.optionId] : defaultPick(s),
  );
  return events.flatMap((e) => (e.type === "costDamageSettled" ? [e.paid] : []));
}

/** What `damageCostPaysFor` says of each window on damage, with every interrupt declined, resolving `command`. */
function paysForDuring(state: GameState, command: Command) {
  const seen: (string | null)[] = [];
  driveSession(startSession(state), deps, [command], (s: GameState) => {
    const { pendingChoice: choice } = s;
    if (choice?.prompt.kind === "spendResources") return [choice.options[0]!.optionId];
    if (choice?.prompt.kind !== "chooseTriggers") return defaultPick(s);
    const window = s.stack.find((frame) => frame.frameId === choice.frameId);
    if (window?.kind === "window") seen.push(damageCostPaysFor(s, window.eventFrameId));
    return [];
  });
  return seen;
}

/** What each window on damage said, playing `command` with every interrupt declined. */
function windowsOf(ability: typeof PAYS | null, cat = CAT_CARD) {
  const source = stubSupport({ id: "source", cost: 0, abilities: ability ? [ability.ref] : [] });
  const start = gameAtFirstTurn({
    cards: [wall, source, cat],
    deps,
    deck: [wall.id, source.id],
    encounter: [cat.id],
  });
  const hero = {
    ...start,
    players: start.players.map((p) => ({ ...p, identity: { ...p.identity, form: "hero" as const } })),
  };
  const walled = playerCardIntoPlay(hero, wall.id as never).state;
  const placed = playerCardIntoPlay(walled, source.id as never);
  const { state, id: scheme } = encounterCardInVillainArea(placed.state, cat.id, 6);
  const command = (
    ability
      ? { type: "useAbility", playerId: P1, cardInstanceId: placed.id, abilityId: ability.ref.id, payment: [] }
      : {
          type: "basicThwart",
          playerId: P1,
          thwarterInstanceId: mustPlayer(state, P1).identity.instanceId,
          schemeInstanceId: scheme,
        }
  ) as Command;
  return paysForDuring(state, command);
}

describe("damageCostPaysFor", () => {
  it("says an ability's 'take 2 damage' cost pays for the ability", () => {
    expect(windowsOf(PAYS)).toEqual(["ability"]);
  });

  it("says a played card's 'take 2 damage' cost pays for the card, which is lost with it", () => {
    const blast = stubEvent({ id: "blast", cost: 0, abilities: [PAYS.ref] });
    const start = gameAtFirstTurn({ cards: [wall, blast], deps, deck: [wall.id, blast.id] });
    const given = giveCard(playerCardIntoPlay(start, wall.id as never).state, P1, blast.id);
    const play = { type: "playCard", playerId: P1, cardInstanceId: given.id, payment: [], attachToInstanceId: null };
    expect(paysForDuring(given.state, play as Command)).toEqual(["card"]);
  });

  it("says a form change's 'take 1 damage' cost pays for an action", () => {
    const sting = stubSupport({ id: "sting", cost: 0, abilities: [STING.ref] });
    const start = gameAtFirstTurn({ cards: [wall, sting], deps, deck: [wall.id, sting.id] });
    const { state } = playerCardIntoPlay(playerCardIntoPlay(start, wall.id as never).state, sting.id as never);
    expect(paysForDuring(state, { type: "changeForm", playerId: P1 } as Command)).toEqual(["action"]);
  });

  it("says a scheme's damage cost pays for the thwart, basic or by a card's effect", () => {
    expect(windowsOf(null)).toEqual(["thwart"]);
    expect(windowsOf(THWARTS)).toEqual(["thwart"]);
    expect(windowsOf(null, TOLL_CARD)).toEqual(["thwart"]);
    expect(windowsOf(THWARTS, TOLL_CARD)).toEqual(["thwart"]);
  });

  it("is null for damage dealt as a cost, though damage taken as one still waits under it", () => {
    expect([...windowsOf(BOTH)].sort()).toEqual(["ability", null]);
  });

  it("is null for damage that is an effect", () => {
    expect(windowsOf(HURTS)).toEqual([null]);
  });
});

describe("couldLessenDamage", () => {
  it("is true of what prevents, reduces or replaces the damage, however deep, and false of the rest", () => {
    const effects = (...list: unknown[]) =>
      ({ trigger: { kind: "action" }, effects: list }) as unknown as AbilityDefinition;
    expect(couldLessenDamage(WALL.definition)).toBe(true);
    expect(couldLessenDamage(effects({ kind: "reduceDamage", amount: n(1) }))).toBe(true);
    expect(couldLessenDamage(effects({ kind: "if", then: [{ kind: "replaceTriggeringEvent", with: [] }] }))).toBe(true);
    expect(couldLessenDamage(effects({ kind: "giveStatus", status: "tough", target: you }))).toBe(true);
    // Your hero's tough status card does nothing for an ally that takes the damage.
    const heroTough = effects({ kind: "giveStatus", status: "tough", target: you });
    expect(couldLessenDamage(heroTough, { toIdentity: false })).toBe(false);
    const another = { kind: "each", query: { categories: ["ally"] } };
    expect(couldLessenDamage(effects({ kind: "giveStatus", status: "tough", target: another }))).toBe(false);
    // Unpreventable damage passes a prevention, but can still be moved.
    expect(couldLessenDamage(WALL.definition, { unpreventable: true })).toBe(false);
    expect(couldLessenDamage(effects({ kind: "replaceTriggeringEvent", with: [] }), { unpreventable: true })).toBe(
      true,
    );
    expect(couldLessenDamage(HURTS.definition)).toBe(false);
    expect(couldLessenDamage(undefined)).toBe(false);
  });

  it("a cost whose damage is replaced, even by the same damage to another, is unpaid like a prevented one", () => {
    for (const effect of [
      { kind: "preventDamage", amount: n(1) },
      { kind: "replaceTriggeringEvent", with: [] },
      // Scarlet Spider's "takes that damage instead" (52013), here on the villain.
      {
        kind: "replaceTriggeringEvent",
        with: [
          {
            kind: "dealDamage",
            target: { kind: "each", query: { categories: ["villain"] } },
            amount: { kind: "eventAmount" },
            sourceFromEvent: true,
          },
        ],
      },
    ]) {
      const stop = robot("wall.interrupt", { trigger: WALL.definition.trigger, effects: [effect] as never });
      expect(couldLessenDamage(stop.definition)).toBe(true);
      expect(settledWith(stop)).toEqual([false]);
    }
  });
});
