/**
 * Issue #1461: a card that is already ready is no valid target for a ready, judged once for every player ability
 * (`canBeReadied`). RRG 1.8 "Target" (pp. 42-43), "Initiating Abilities" (p. 24, step 2), "Cost" (p. 14), "Ready"
 * (p. 36); FFG ruling Mar 19, 2026 (5). Synthetic cards only; `ready-cost.test.ts` has the "cannot ready" side.
 */

import type { CardId } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { AbilityDefinition } from "./abilities.js";
import type { Command, Payment } from "./commands.js";
import { applyCommand } from "./engine.js";
import type { InstanceId } from "./ids.js";
import { legalActions } from "./legal.js";
import { mustInstance, mustPlayer } from "./query.js";
import type { EffectSpec, TargetRef } from "./spec.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { runCommandsPicking } from "./testing/drive.js";
import { stubAlly, stubSupport } from "./testing/fixtures.js";
import { defaultPick, giveCard } from "./testing/scenario.js";
import { gameAtFirstTurn, P1, playerCardIntoPlay } from "./testing/wave3.js";
import { choiceExclusions } from "./why-not.js";

const you = { kind: "controller" } as const;
const one = { kind: "const", value: 1 } as const;
const slot = (name: string): TargetRef => ({ kind: "slot", slot: name });
const ready = (target: TargetRef): EffectSpec => ({ kind: "ready", target });
const draw: EffectSpec = { kind: "draw", player: you, amount: one };
const anAlly: EffectSpec = { kind: "chooseTarget", slot: "ally", query: { categories: ["ally"] }, chooser: you };
const yourIdentity: TargetRef = { kind: "identityOf", player: you };

const abilities: ReturnType<typeof stubAbility>[] = [];
/** A support with "Action: Exhaust this card → [effects]." */
const support = (id: string, ...effects: readonly EffectSpec[]) => {
  const ability = stubAbility(`${id}.action`, { trigger: { kind: "action" }, cost: { exhaustSelf: true }, effects });
  abilities.push(ability);
  return { card: stubSupport({ id, cost: 1, abilities: [ability.ref] }), ability };
};
const HERO_ONLY = support("hero-only", ready(yourIdentity));
const HERO_AND_DRAW = support("hero-and-draw", ready(yourIdentity), draw);
const AN_ALLY = support("an-ally", anAlly, ready(slot("ally")));
const AN_ALLY_BOOSTED = support("an-ally-boosted", anAlly, ready(slot("ally")), {
  kind: "modifyStatUntil",
  stat: "atk",
  amount: one,
  target: slot("ally"),
  until: "endOfPhase",
});
const EACH_ALLY = support("each-ally", ready({ kind: "each", query: { categories: ["ally"] } }));
/** "Ready each support you control": using it exhausts one, after its targets are judged. */
const EACH_SUPPORT = support("each-support", ready({ kind: "each", query: { categories: ["support"] } }));
const UP_TO_TWO = support(
  "up-to-two",
  { kind: "chooseTarget", slot: "ally", query: { categories: ["ally"] }, chooser: you, count: 2, upTo: true },
  ready(slot("ally")),
);
const TWO_DIFFERENT = support(
  "two-different",
  anAlly,
  {
    kind: "chooseTarget",
    slot: "other",
    query: { categories: ["ally"], excludeSlots: ["ally"] },
    chooser: you,
  },
  ready(slot("ally")),
  ready(slot("other")),
);
/** "Ready your identity. Choose an upgrade; exhaust it." */
const READY_THEN_CHOOSE = support(
  "ready-then-choose",
  ready(yourIdentity),
  { kind: "chooseTarget", slot: "upgrade", query: { categories: ["upgrade"] }, chooser: you },
  { kind: "exhaust", target: slot("upgrade") },
);
const NAMES_NOTHING = support("names-nothing", ready({ kind: "each", query: { categories: ["upgrade"] } }));
const OPTIONS = support("options", {
  kind: "chooseOne",
  chooser: you,
  options: [
    { label: "Ready your identity", effects: [ready(yourIdentity)] },
    { label: "Draw 1 card", effects: [draw] },
  ],
});
/** "Choose one: Draw 1 card → ready your identity": the draw stands in for a cost written as an effect. */
const PAID_OPTION = support("paid-option", {
  kind: "chooseOne",
  chooser: you,
  options: [{ label: "Draw 1 card: ready your identity", effects: [draw, ready(yourIdentity)], costEffects: 1 }],
});
const SUPPORTS = [
  HERO_ONLY,
  HERO_AND_DRAW,
  AN_ALLY,
  AN_ALLY_BOOSTED,
  EACH_ALLY,
  EACH_SUPPORT,
  UP_TO_TWO,
  TWO_DIFFERENT,
  READY_THEN_CHOOSE,
  NAMES_NOTHING,
  OPTIONS,
  PAID_OPTION,
];
const FIRST = stubAlly({ id: "first", cost: 0, atk: 1, thw: 1, hp: 3 });
const SECOND = stubAlly({ id: "second", cost: 0, atk: 1, thw: 1, hp: 3 });
const deps = depsOf(...abilities);
type Support = (typeof SUPPORTS)[number];

const exhaust = (state: GameState, id: InstanceId): GameState => ({
  ...state,
  instances: { ...state.instances, [id]: { ...mustInstance(state, id), exhausted: true } },
});
const identityOf = (state: GameState): InstanceId => mustPlayer(state, P1).identity.instanceId;

/** `used` in play beside two ready allies, with the command that uses it. */
function table(used: Support) {
  const cards = [...SUPPORTS.map((s) => s.card), FIRST, SECOND];
  const start = gameAtFirstTurn({ cards, deps, deck: cards.map((card): CardId => card.id) });
  const first = playerCardIntoPlay(start, FIRST.id);
  const second = playerCardIntoPlay(first.state, SECOND.id);
  const placed = playerCardIntoPlay(second.state, used.card.id);
  const payment: readonly Payment[] = [];
  const use: Command = {
    type: "useAbility",
    playerId: P1,
    cardInstanceId: placed.id,
    abilityId: used.ability.ref.id,
    payment,
  };
  return { state: placed.state, id: placed.id, use, first: first.id, second: second.id };
}
/** Whether `legalActions` offers the support, checked against what using it answers. */
function usable(state: GameState, id: InstanceId, use: Command): boolean {
  const actions = legalActions(state, P1, deps);
  if (actions.kind !== "turn") throw new Error(`expected the player's turn, got ${actions.kind}`);
  const offered = actions.legal.some((a) => a.action.kind === "useAbility" && a.action.instanceId === id);
  const result = applyCommand(state, use, deps);
  expect(result.ok ? null : result.error.code).toBe(offered ? null : "no_valid_target");
  return offered;
}
const run = (state: GameState, use: Command) => {
  const options: string[][] = [];
  const result = runCommandsPicking(
    state,
    deps,
    (current) => {
      if (current.pendingChoice?.prompt.kind === "chooseOption")
        options.push(current.pendingChoice.options.map((o) => o.label));
      return defaultPick(current);
    },
    use,
  );
  return { ...result, options };
};

describe("a card that is already ready is no target for a ready (#1461)", () => {
  it("'Exhaust → ready your identity' needs an exhausted identity", () => {
    const { state, id, use } = table(HERO_ONLY);
    expect(usable(state, id, use)).toBe(false);
    const tired = exhaust(state, identityOf(state));
    expect(usable(tired, id, use)).toBe(true);
    expect(mustInstance(run(tired, use).state, identityOf(state)).exhausted).toBe(false);
  });

  it("a card drawn beside the ready keeps it usable", () => {
    const { state, id, use } = table(HERO_AND_DRAW);
    expect(usable(state, id, use)).toBe(true);
    expect(mustPlayer(run(state, use).state, P1).hand).toHaveLength(mustPlayer(state, P1).hand.length + 1);
  });

  it("a chosen ally: only an exhausted one is offered, and the other is explained as ready", () => {
    const { state, id, use, first, second } = table(AN_ALLY);
    expect(usable(state, id, use)).toBe(false);
    const tired = exhaust(state, second);
    expect(usable(tired, id, use)).toBe(true);
    const asked = applyCommand(tired, use, deps);
    if (!asked.ok) throw new Error(asked.error.message);
    expect(asked.state.pendingChoice!.options.map((o) => o.optionId)).toEqual([second]);
    expect(choiceExclusions(asked.state, deps)).toContainEqual({ instanceId: first, reason: "ready" });
  });

  it("'Ready an ally. That ally gets +1 ATK' may name a ready one (RRG 1.8 p. 43, multiple effects)", () => {
    const { state, id, use, first, second } = table(AN_ALLY_BOOSTED);
    expect(usable(state, id, use)).toBe(true);
    const asked = applyCommand(state, use, deps);
    if (!asked.ok) throw new Error(asked.error.message);
    expect(asked.state.pendingChoice!.options.map((o) => o.optionId)).toEqual([first, second]);
  });

  it("'ready each ally': one exhausted ally is enough", () => {
    const { state, id, use, second } = table(EACH_ALLY);
    expect(usable(state, id, use)).toBe(false);
    expect(usable(exhaust(state, second), id, use)).toBe(true);
  });

  it("'ready up to 2 allies' and 'choose 2 different allies, ready each' need an exhausted ally", () => {
    for (const ability of [UP_TO_TWO, TWO_DIFFERENT]) {
      const { state, id, use, first, second } = table(ability);
      expect(usable(state, id, use)).toBe(false);
      for (const ally of [first, second]) expect(usable(exhaust(state, ally), id, use)).toBe(true);
    }
  });

  it("a choice after a ready with nothing to ready is judged as an opening one", () => {
    const { state, id, use } = table(READY_THEN_CHOOSE);
    expect(usable(state, id, use)).toBe(false);
    expect(usable(exhaust(state, identityOf(state)), id, use)).toBe(true);
  });

  it("'ready each upgrade' with no upgrade in play has no target", () => {
    const { state, id, use } = table(NAMES_NOTHING);
    expect(usable(state, id, use)).toBe(false);
  });

  it("the card its own cost exhausts is no target yet (RRG 1.8 p. 24, step 2; ruling Dec 8, 2023, #128)", () => {
    const { state, id, use } = table(EACH_SUPPORT);
    expect(usable(state, id, use)).toBe(false);
    const other = playerCardIntoPlay(state, HERO_ONLY.card.id);
    expect(usable(other.state, id, use)).toBe(false);
    expect(usable(exhaust(other.state, other.id), id, use)).toBe(true);
  });

  it("an option that only readies a ready card is not offered (RRG 1.8 'Choose (Option)', p. 12)", () => {
    const { state, use } = table(OPTIONS);
    // One option left: it resolves without asking.
    const drawn = run(state, use);
    expect(drawn.options).toEqual([]);
    expect(mustPlayer(drawn.state, P1).hand).toHaveLength(mustPlayer(state, P1).hand.length + 1);
    expect(run(exhaust(state, identityOf(state)), use).options).toEqual([["Ready your identity", "Draw 1 card"]]);
  });

  it("an option's printed cost does not keep it on offer (RRG 1.8 'Cost', p. 14; `costEffects`)", () => {
    const { state, id, use } = table(PAID_OPTION);
    expect(usable(state, id, use)).toBe(false);
    const tired = exhaust(state, identityOf(state));
    expect(usable(tired, id, use)).toBe(true);
    expect(mustInstance(run(tired, use).state, identityOf(state)).exhausted).toBe(false);
  });
});

describe("a response with nothing to ready waits for the rest of its window (RRG 1.8 p. 24, step 2; p. 20 'Forced')", () => {
  const answering = (id: string, forced: boolean, rest: Partial<AbilityDefinition>) => {
    const ability = stubAbility(`${id}.response`, {
      trigger: { kind: "response", forced, on: { on: "cardEntersPlay", targetIs: { categories: ["ally"] } } },
      effects: [],
      ...rest,
    });
    return { card: stubSupport({ id, cost: 1, abilities: [ability.ref] }), ability };
  };
  /** "Forced Response: After an ally enters play, exhaust it." */
  const TIRES = answering("tires", true, { effects: [{ kind: "exhaust", target: { kind: "eventTarget" } }] });
  /** "Response: After an ally enters play, ready an ally." */
  const READIES = answering("readies", false, { effects: [anAlly, ready(slot("ally"))] });
  /** "Response: After an ally enters play, exhaust this card → draw 1 card." */
  const DRAWS = answering("draws", false, { cost: { exhaustSelf: true }, effects: [draw] });
  /** "Response: After an ally enters play, ready each support." */
  const READIES_SUPPORTS = answering("readies-supports", false, {
    effects: [ready({ kind: "each", query: { categories: ["support"] } })],
  });
  /** "Response: After an ally enters play, exhaust this card → ready an ally." Two of them. */
  const paidReady = { cost: { exhaustSelf: true }, effects: [anAlly, ready(slot("ally"))] } as const;
  const PAID_READY = answering("paid-ready", false, paidReady);
  const PAID_READY_TOO = answering("paid-ready-too", false, paidReady);
  /** "Response: After an ally enters play, exhaust it." */
  const TIRES_AGAIN = answering("tires-again", false, {
    effects: [{ kind: "exhaust", target: { kind: "eventTarget" } }],
  });
  const all = [TIRES, READIES, DRAWS, READIES_SUPPORTS, PAID_READY, PAID_READY_TOO, TIRES_AGAIN];
  const responses = depsOf(...all.map((s) => s.ability));

  /** Plays the first ally beside `supports`, all ready, taking every response offered: the rounds asked, by card. */
  function enters(
    supports: readonly (typeof all)[number][],
    take: (cardId: string, round: number) => boolean = () => true,
  ) {
    const cards = [...all.map((s) => s.card), FIRST];
    let state = gameAtFirstTurn({ cards, deps: responses, deck: cards.map((card): CardId => card.id) });
    for (const used of supports) state = playerCardIntoPlay(state, used.card.id).state;
    const given = giveCard(state, P1, FIRST.id);
    const rounds: string[][] = [];
    const result = runCommandsPicking(
      given.state,
      responses,
      (current) => {
        const choice = current.pendingChoice;
        if (choice?.prompt.kind !== "chooseTriggers") return defaultPick(current);
        const cardOfOption = (optionId: string) =>
          String(mustInstance(current, optionId.split(":")[0] as InstanceId).cardId);
        // Answered in the order `supports` names them.
        const place = (optionId: string) => supports.findIndex((s) => String(s.card.id) === cardOfOption(optionId));
        const ids = choice.options.map((o) => String(o.optionId)).sort((a, b) => place(a) - place(b));
        rounds.push(ids.map(cardOfOption));
        return ids.filter((id) => take(cardOfOption(id), rounds.length));
      },
      { type: "playCard", playerId: P1, cardInstanceId: given.id, payment: [], attachToInstanceId: null },
    );
    return { state: result.state, rounds, ally: given.id };
  }

  it("a forced response that exhausts the card first lets it be readied, whatever else is exhausted", () => {
    const both = enters([TIRES, READIES]);
    expect(both.rounds).toEqual([["readies"]]);
    expect(mustInstance(both.state, both.ally).exhausted).toBe(false);
    const declined = enters([TIRES, READIES], () => false);
    expect(declined.rounds).toEqual([["readies"]]);
    expect(mustInstance(declined.state, declined.ally).exhausted).toBe(true);
  });

  it("with nothing exhausted in the window, it is not offered", () => {
    expect(enters([READIES]).rounds).toEqual([]);
    expect(enters([READIES, DRAWS]).rounds).toEqual([["draws"]]);
  });

  it("another response that exhausts a card as its cost lets it be readied, once", () => {
    const used = enters([DRAWS, READIES_SUPPORTS]);
    expect(used.rounds).toEqual([["draws"], ["readies-supports"]]);
    expect(Object.values(used.state.instances).filter((i) => i.exhausted)).toEqual([]);
    expect(enters([DRAWS, READIES_SUPPORTS], () => false).rounds).toEqual([["draws"]]);
  });

  it("of two picked together for one exhausted card, the second is not initiated and pays nothing", () => {
    const used = enters([TIRES, PAID_READY, PAID_READY_TOO]);
    expect(used.rounds).toEqual([["paid-ready", "paid-ready-too"]]);
    expect(mustInstance(used.state, used.ally).exhausted).toBe(false);
    const tired = Object.values(used.state.instances).filter((i) => i.exhausted);
    expect(tired.map((i) => String(i.cardId))).toEqual(["paid-ready"]);
  });

  it("one passed over is offered again once its target is exhausted again", () => {
    const used = enters([TIRES, PAID_READY, PAID_READY_TOO, TIRES_AGAIN]);
    expect(used.rounds).toEqual([["paid-ready", "paid-ready-too", "tires-again"], ["paid-ready-too"]]);
    expect(mustInstance(used.state, used.ally).exhausted).toBe(false);
  });

  it("also when the round after it was passed over exhausts the card again", () => {
    const used = enters(
      [TIRES, PAID_READY, PAID_READY_TOO, TIRES_AGAIN],
      (card, round) => card !== "tires-again" || round === 2,
    );
    expect(used.rounds).toEqual([["paid-ready", "paid-ready-too", "tires-again"], ["tires-again"], ["paid-ready-too"]]);
    expect(mustInstance(used.state, used.ally).exhausted).toBe(false);
  });
});
