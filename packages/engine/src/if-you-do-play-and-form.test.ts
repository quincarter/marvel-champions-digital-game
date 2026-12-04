/**
 * "If you do" after an effect plays a card or changes form (issue #1173): the `bind` results of `EffectSpec
 * playFromHand` (`<bind>.count`, the slot `<bind>`) and `EffectSpec changeForm` (`<bind>.changed`, `<bind>.heroForm`).
 * Synthetic supports shaped like Matter Manipulation ("Play a card from your hand, reducing its cost by 1. If you do,
 * …", community pack `powerhouse-dh`) and Spectral Shift ("Change your form. Then, if you changed to [Invisible] …",
 * community pack `invisible-woman-dh`).
 *
 * Sources: RRG 1.8 "Play, Put Into Play" (p. 32), "Form, Change Form" (p. 21), "Interrupt" (p. 25), "Cancel" (p. 12).
 */
import { describe, expect, it } from "vitest";
import type { AbilityDefinition } from "./abilities.js";
import type { Command } from "./commands.js";
import { replay, startSession } from "./engine.js";
import type { InstanceId } from "./ids.js";
import { mustInstance, mustPlayer } from "./query.js";
import type { EffectSpec } from "./spec.js";
import type { Form, GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { driveSession } from "./testing/drive.js";
import { stubAlly, stubSupport } from "./testing/fixtures.js";
import { defaultPick, RESOURCE } from "./testing/scenario.js";
import { gameAtFirstTurn, P1, playerCardIntoPlay } from "./testing/wave3.js";

const you = { kind: "controller" } as const;
const def = (definition: AbilityDefinition) => definition;
const drawOne: EffectSpec = { kind: "draw", player: you, amount: { kind: "const", value: 1 } };

const SPARK = stubAlly({ id: "spark", cost: 2, atk: 1, thw: 1, hp: 3 });

/** "Exhaust → play a card from your hand, reducing its cost by 1. If you do, draw 1 card and deal 1 damage to it." */
const MATTER_ACTION = stubAbility(
  "matter.action",
  def({
    trigger: { kind: "action" },
    cost: { exhaustSelf: true },
    effects: [
      { kind: "playFromHand", player: you, costReduction: { kind: "const", value: 1 }, optional: true, bind: "p" },
      {
        kind: "if",
        condition: { kind: "varAtLeast", name: "p.count", amount: 1 },
        then: [
          drawOne,
          { kind: "dealDamage", target: { kind: "slot", slot: "p" }, amount: { kind: "const", value: 1 } },
        ],
      },
    ],
  }),
);
const MATTER = stubSupport({ id: "matter", cost: 0, abilities: [MATTER_ACTION.ref] });

/** "Action: Change your form. Then, if you changed, draw 1 card; if you changed to a hero face, draw 1 more." */
const SHIFT_ACTION = stubAbility(
  "shift.action",
  def({
    trigger: { kind: "action" },
    effects: [
      { kind: "changeForm", player: you, bind: "c" },
      { kind: "if", condition: { kind: "varAtLeast", name: "c.changed", amount: 1 }, then: [drawOne] },
      { kind: "if", condition: { kind: "varAtLeast", name: "c.heroForm", amount: 1 }, then: [drawOne] },
    ],
  }),
);
const SHIFT = stubSupport({ id: "shift", cost: 0, abilities: [SHIFT_ACTION.ref] });

/** "You cannot change form." */
const LOCK_CONSTANT = stubAbility("lock.constant", {
  trigger: { kind: "constant", rules: [{ kind: "cannotChangeForm", player: you }] },
  effects: [],
});
const LOCK = stubSupport({ id: "lock", cost: 0, abilities: [LOCK_CONSTANT.ref] });

/** "Interrupt: When you would change to hero form, deal 1 damage to the villain." */
const HERALD_INTERRUPT = stubAbility(
  "herald.interrupt",
  def({
    trigger: {
      kind: "interrupt",
      forced: false,
      form: "alterEgo",
      on: { on: "formChanging", playerIs: "controller", eventIs: { to: "hero" } },
    },
    effects: [{ kind: "dealDamage", target: { kind: "villain" }, amount: { kind: "const", value: 1 } }],
  }),
);
const HERALD = stubSupport({ id: "herald", cost: 0, abilities: [HERALD_INTERRUPT.ref] });

/** "Interrupt: When you would change to hero form, cancel that change." */
const STOP_INTERRUPT = stubAbility(
  "stop.interrupt",
  def({
    trigger: {
      kind: "interrupt",
      forced: false,
      form: "alterEgo",
      on: { on: "formChanging", playerIs: "controller", eventIs: { to: "hero" } },
    },
    effects: [{ kind: "cancelTriggeringEvent" }],
  }),
);
const STOP = stubSupport({ id: "stop", cost: 0, abilities: [STOP_INTERRUPT.ref] });

const CARDS = [SPARK, MATTER, SHIFT, LOCK, HERALD, STOP];
const deps = depsOf(MATTER_ACTION, SHIFT_ACTION, LOCK_CONSTANT, HERALD_INTERRUPT, STOP_INTERRUPT);

/** The first turn in `form`, with these supports in play and P1's hand exactly `hand` (card ids, from the deck). */
function table(form: Form, supports: readonly (typeof CARDS)[number][], hand: readonly string[] = []) {
  let state = gameAtFirstTurn({ cards: CARDS, deps, deck: [SPARK.id, RESOURCE.id, ...CARDS.map((card) => card.id)] });
  state = {
    ...state,
    players: state.players.map((p) => ({
      ...p,
      identity: { ...p.identity, form, heroFormIndex: form === "hero" ? 0 : null },
    })),
  };
  const ids: Record<string, InstanceId> = {};
  for (const card of supports) {
    const placed = playerCardIntoPlay(state, card.id);
    state = placed.state;
    ids[card.id] = placed.id;
  }
  const seat = mustPlayer(state, P1);
  const pool = [...seat.hand, ...seat.deck];
  const picked: InstanceId[] = [];
  for (const cardId of hand) {
    const id = pool.find((x) => state.instances[x]?.cardId === cardId && !picked.includes(x));
    if (!id) throw new Error(`no ${cardId}`);
    picked.push(id);
  }
  state = {
    ...state,
    players: state.players.map((p) =>
      p.playerId === P1 ? { ...p, hand: picked, deck: pool.filter((x) => !picked.includes(x)) } : p,
    ),
  };
  return { state, ids };
}

/** How the player answers: which card to play (none declines), whether to pay, whether to take interrupts. */
interface Answers {
  readonly play?: "spark" | "none";
  readonly pay?: boolean;
  readonly interrupts?: boolean;
}

function drive(state: GameState, commands: readonly Command[], answers: Answers = {}) {
  const pick = (current: GameState): readonly string[] => {
    const choice = current.pendingChoice;
    if (choice?.prompt.kind === "chooseTriggers")
      return answers.interrupts === false ? [] : choice.options.map((o) => o.optionId);
    if (choice?.prompt.kind === "chooseCards" && choice.prompt.slot === "playFromHand") {
      if (answers.play === "none") return [];
      return choice.options
        .filter((o) => current.instances[o.optionId as InstanceId]?.cardId === SPARK.id)
        .map((o) => o.optionId);
    }
    if (choice?.prompt.kind === "spendResources")
      return answers.pay === false ? [] : choice.options.map((o) => o.optionId);
    return defaultPick(current);
  };
  const { session } = driveSession(startSession(state), deps, commands, pick);
  const replayed = replay(session.log, deps);
  if (!replayed.ok) throw new Error(replayed.error.message);
  expect(replayed.state).toEqual(session.state);
  return session.state;
}

const use = (card: InstanceId, abilityId: string): Command => ({
  type: "useAbility",
  playerId: P1,
  cardInstanceId: card,
  abilityId: abilityId as Extract<Command, { type: "useAbility" }>["abilityId"],
  payment: [],
});
const handSize = (state: GameState): number => mustPlayer(state, P1).hand.length;
const sparkInPlay = (state: GameState): InstanceId | undefined =>
  Object.values(state.instances).find(
    (instance) => instance.cardId === SPARK.id && !mustPlayer(state, P1).hand.includes(instance.instanceId),
  )?.instanceId;
const formOf = (state: GameState): Form => mustPlayer(state, P1).identity.form;

describe("`playFromHand.bind`: 'If you do' after playing a card from hand", () => {
  it("played: the count is 1, the slot names the played card, and the 'if you do' part resolves", () => {
    const { state, ids } = table("hero", [MATTER], [SPARK.id, RESOURCE.id]);
    const after = drive(state, [use(ids.matter!, MATTER_ACTION.ref.id)]);
    // The spark (cost 2, reduced to 1) paid by the resource, then 1 card drawn and 1 damage dealt to the spark.
    expect(handSize(after)).toBe(1);
    const spark = sparkInPlay(after);
    expect(spark).toBeDefined();
    expect(mustInstance(after, spark!).damage).toBe(1);
  });

  it("declined: nothing is played and the 'if you do' part does not resolve", () => {
    const { state, ids } = table("hero", [MATTER], [SPARK.id, RESOURCE.id]);
    const after = drive(state, [use(ids.matter!, MATTER_ACTION.ref.id)], { play: "none" });
    expect(handSize(after)).toBe(2);
    expect(mustInstance(after, ids.matter!).exhausted).toBe(true);
  });

  it("the payment declined (paid short): nothing is played and the count is 0", () => {
    const { state, ids } = table("hero", [MATTER], [SPARK.id, RESOURCE.id]);
    const after = drive(state, [use(ids.matter!, MATTER_ACTION.ref.id)], { pay: false });
    expect(handSize(after)).toBe(2);
    expect(mustPlayer(after, P1).hand.map((id) => after.instances[id]?.cardId)).toContain(SPARK.id);
  });

  it("unpayable: with nothing to pay for the reduced cost, nothing is offered and the count is 0", () => {
    const { state, ids } = table("hero", [MATTER], [SPARK.id]);
    const after = drive(state, [use(ids.matter!, MATTER_ACTION.ref.id)]);
    expect(handSize(after)).toBe(1);
    expect(mustPlayer(after, P1).hand.map((id) => after.instances[id]?.cardId)).toEqual([SPARK.id]);
  });
});

describe("`changeForm.bind`: 'if you changed' after a change of form", () => {
  const shift = (ids: Record<string, InstanceId>) => use(ids.shift!, SHIFT_ACTION.ref.id);

  it("alter-ego to hero: changed is 1 and heroForm is the face changed to, from 1", () => {
    const { state, ids } = table("alterEgo", [SHIFT]);
    const after = drive(state, [shift(ids)]);
    expect(formOf(after)).toBe("hero");
    expect(handSize(after)).toBe(handSize(state) + 2);
  });

  it("hero to alter-ego: changed is 1, heroForm 0", () => {
    const { state, ids } = table("hero", [SHIFT]);
    const after = drive(state, [shift(ids)]);
    expect(formOf(after)).toBe("alterEgo");
    expect(handSize(after)).toBe(handSize(state) + 1);
  });

  it("blocked by a cannot-change-form rule: changed is 0", () => {
    const { state, ids } = table("alterEgo", [SHIFT, LOCK]);
    const after = drive(state, [shift(ids)]);
    expect(formOf(after)).toBe("alterEgo");
    expect(handSize(after)).toBe(handSize(state));
  });

  it("held by an interrupt window: the change reports once it is made, before the next effect", () => {
    const { state, ids } = table("alterEgo", [SHIFT, HERALD]);
    const after = drive(state, [shift(ids)]);
    expect(mustInstance(after, after.activeVillainId).damage).toBe(
      mustInstance(state, state.activeVillainId).damage + 1,
    );
    expect(formOf(after)).toBe("hero");
    expect(handSize(after)).toBe(handSize(state) + 2);
  });

  it("cancelled by an interrupt: changed is 0", () => {
    const { state, ids } = table("alterEgo", [SHIFT, STOP]);
    const after = drive(state, [shift(ids)]);
    expect(formOf(after)).toBe("alterEgo");
    expect(handSize(after)).toBe(handSize(state));
  });

  it("control: the interrupt declined, the change is made and reported", () => {
    const { state, ids } = table("alterEgo", [SHIFT, STOP]);
    const after = drive(state, [shift(ids)], { interrupts: false });
    expect(formOf(after)).toBe("hero");
    expect(handSize(after)).toBe(handSize(state) + 2);
  });
});
