/**
 * One card in play cannot be exhausted for the action's own cost and again for a resource that pays for it, wherever a
 * payment is offered, listed or judged.
 *
 * Sources: RRG 1.8 "Cost" (p. 13): the parts of a cost, additional costs included, are paid simultaneously; "Exhausted"
 * (p. 19): "An exhausted card cannot be exhausted again until it" is readied.
 *
 * The table: one player in hero form with an empty hand. Their only resource is the Winch, "Resource: Exhaust an ally
 * you control → generate a [wild] resource", so a cost that exhausts one ally and asks for 1 resource needs two allies.
 */
import { flat } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { AbilityCost, AbilityDefinition, EngineDeps } from "./abilities.js";
import type { Command, Payment } from "./commands.js";
import { applyCommand } from "./engine.js";
import type { InstanceId } from "./ids.js";
import { type ActionRef, legalActions, paymentFor } from "./legal.js";
import { mustInstance, mustPlayer } from "./query.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { runCommandsPicking } from "./testing/drive.js";
import { stubAlly, stubEvent, stubSideScheme, stubSupport, stubTreachery, stubVillain } from "./testing/fixtures.js";
import { defaultPick, giveCard } from "./testing/scenario.js";
import { copiesOf, encounterCardInVillainArea, gameAtFirstTurn, P1, playerCardIntoPlay } from "./testing/wave3.js";

const def = (definition: AbilityDefinition) => definition;
const you = { kind: "controller" } as const;
const one = { kind: "const", value: 1 } as const;
const mark = {
  kind: "addCounters",
  target: { kind: "identityOf", player: you },
  counterType: "done",
  amount: one,
} as const;
const myAlly = { categories: ["ally"], controller: "you" } as const;
const exhaustAnAlly: AbilityCost = { exhaustCards: { slot: "helper", query: myAlly, min: 1, max: 1 } };

const WINCH_RESOURCE = stubAbility(
  "winch.resource",
  def({
    trigger: { kind: "resource" },
    cost: exhaustAnAlly,
    generates: { kind: "amount", resource: "wild", amount: one },
    effects: [],
  }),
);
/** Cloak's shape: "Action: Exhaust this ally and spend 1 resource → …". */
const LEAD_ACTION = stubAbility(
  "lead.action",
  def({ trigger: { kind: "action" }, cost: { exhaustSelf: true, resources: 1 }, effects: [mark] }),
);
/** "Response: After you thwart, exhaust this ally and spend 1 resource → …". */
const LEAD_RESPONSE = stubAbility(
  "lead.response",
  def({
    trigger: { kind: "response", forced: false, on: { on: "thwart", playerIs: "controller" } },
    cost: { exhaustSelf: true, resources: 1 },
    effects: [mark],
  }),
);
/** Mass Attack's shape, on an event of cost 1: "Action: Exhaust an ally you control → …". */
const RALLY_ACTION = stubAbility(
  "rally.action",
  def({ trigger: { kind: "action" }, cost: exhaustAnAlly, effects: [mark] }),
);
/** "Response: After you thwart, exhaust an ally you control → …", on an event of cost 1. */
const CHEER_RESPONSE = stubAbility(
  "cheer.response",
  def({
    trigger: { kind: "response", forced: false, on: { on: "thwart", playerIs: "controller" } },
    cost: exhaustAnAlly,
    effects: [mark],
  }),
);
/** "Action: You make a basic attack with a character you control." */
const ORDER_ACTION = stubAbility(
  "order.action",
  def({ trigger: { kind: "action" }, effects: [{ kind: "basicPowerBy", player: you, powers: ["attack"] }] }),
);
/** Divided Loyalties' shape: an ally's attack, thwart or defense costs 1 more resource. */
const TAX = stubAbility(
  "tax.constant",
  def({
    trigger: {
      kind: "constant",
      rules: [
        {
          kind: "additionalPowerCost",
          character: { categories: ["ally"] },
          powers: ["attack", "thwart", "defend"],
          resources: 1,
        },
      ],
    },
    effects: [],
  }),
);
/** "As an additional cost to thwart this scheme, spend 1 resource." */
const TOLL = stubAbility(
  "toll.constant",
  def({
    trigger: {
      kind: "constant",
      rules: [{ kind: "additionalThwartCost", scheme: { self: true }, resources: { generic: 1 } }],
    },
    effects: [],
  }),
);
/** On the first ally: "As an additional cost to change form, exhaust this ally and spend 1 resource." */
const LEASH = stubAbility(
  "leash.constant",
  def({
    trigger: {
      kind: "constant",
      rules: [{ kind: "formChangeCost", player: you, cost: { exhaustSelf: true, resources: 1 } }],
    },
    effects: [],
  }),
);

/** "Resource: Exhaust a crane you control → …": it can take the Crane alone (the Winch's limited twin). */
const HOIST_RESOURCE = stubAbility(
  "hoist.resource",
  def({
    trigger: { kind: "resource" },
    cost: { exhaustCards: { slot: "crane", query: { ...myAlly, name: "crane" }, min: 1, max: 1 } },
    generates: { kind: "amount", resource: "wild", amount: one },
    effects: [],
  }),
);
/** Grim Resolve's shape: "Resource: Exhaust this card and take 1 damage → generate a [wild] resource." */
const GRIM_RESOURCE = stubAbility(
  "grim.resource",
  def({
    trigger: { kind: "resource" },
    cost: { exhaustSelf: true, damageSelf: 1 },
    generates: { kind: "amount", resource: "wild", amount: one },
    effects: [],
  }),
);
/** "Forced Interrupt: When your identity would take damage, prevent all of it." */
const WALL_INTERRUPT = stubAbility(
  "wall.interrupt",
  def({
    trigger: {
      kind: "interrupt",
      forced: true,
      on: { on: "dealDamage", targetIs: { categories: ["identity"], controller: "you" } },
    },
    effects: [{ kind: "preventDamage" }],
  }),
);

const HOIST = stubSupport({ id: "hoist", cost: 0, abilities: [HOIST_RESOURCE.ref] });
const GRIM = stubSupport({ id: "grim", cost: 0, abilities: [GRIM_RESOURCE.ref] });
const WALL = stubSupport({ id: "wall", cost: 0, abilities: [WALL_INTERRUPT.ref] });
const WINCH = stubSupport({ id: "winch", cost: 0, abilities: [WINCH_RESOURCE.ref] });
const RADIO = stubSupport({ id: "radio", cost: 0, abilities: [ORDER_ACTION.ref] });
const LEAD = stubAlly({ id: "lead", cost: 0, atk: 1, thw: 1, hp: 5, abilities: [LEAD_ACTION.ref] });
const LISTENER = stubAlly({ id: "listener", cost: 0, atk: 1, thw: 1, hp: 5, abilities: [LEAD_RESPONSE.ref] });
const LEASHED = stubAlly({ id: "leashed", cost: 0, atk: 1, thw: 1, hp: 5, abilities: [LEASH.ref] });
const CRANE = stubAlly({ id: "crane", cost: 0, atk: 1, thw: 1, hp: 5 });
const HELPER = stubAlly({ id: "helper", cost: 0, atk: 1, thw: 1, hp: 5 });
const RALLY = stubEvent({ id: "rally", cost: 1, abilities: [RALLY_ACTION.ref] });
const CHEER = stubEvent({ id: "cheer", cost: 1, abilities: [CHEER_RESPONSE.ref] });
const TAX_SCHEME = stubSideScheme({ id: "tax-scheme", startingThreat: 5, boostIcons: 0, abilities: [TAX.ref] });
const TOLL_SCHEME = stubSideScheme({ id: "toll-scheme", startingThreat: 5, boostIcons: 0, abilities: [TOLL.ref] });
const BLANK = stubTreachery({ id: "blank", boostIcons: 0 });
const BOSS = stubVillain({ id: "boss", stages: [{ hp: flat(50), atk: 1, sch: 0 }] });

const deps: EngineDeps = depsOf(
  WINCH_RESOURCE,
  HOIST_RESOURCE,
  GRIM_RESOURCE,
  WALL_INTERRUPT,
  LEAD_ACTION,
  LEAD_RESPONSE,
  RALLY_ACTION,
  CHEER_RESPONSE,
  ORDER_ACTION,
  TAX,
  TOLL,
  LEASH,
);
const ALLIES = [LEAD, LISTENER, LEASHED, CRANE, HELPER];
const SUPPORTS = [WINCH, HOIST, GRIM, WALL, RADIO];
const HAND = [RALLY, CHEER];

interface Table {
  readonly state: GameState;
  readonly lead: InstanceId;
  /** The second ally, when there is one. */
  readonly helper: InstanceId | null;
  readonly winch: InstanceId;
  readonly radio: InstanceId;
  readonly card: InstanceId | null;
  readonly scheme: InstanceId | null;
}
/** The Winch (or `resource` in its place), the Radio, `extra` supports, `lead` and (`two`) the Helper in play; `card` alone in hand; `scheme` in the villain's area. */
function table(
  lead: (typeof ALLIES)[number],
  two: boolean,
  {
    card,
    scheme,
    resource = WINCH,
    extra = [],
  }: {
    readonly card?: (typeof HAND)[number];
    readonly scheme?: typeof TAX_SCHEME;
    readonly resource?: (typeof SUPPORTS)[number];
    readonly extra?: readonly (typeof SUPPORTS)[number][];
  } = {},
): Table {
  let state = gameAtFirstTurn({
    cards: [...SUPPORTS, ...ALLIES, ...HAND, TAX_SCHEME, TOLL_SCHEME, BLANK],
    deps,
    villain: BOSS,
    encounter: [TAX_SCHEME.id, TOLL_SCHEME.id, ...copiesOf(BLANK.id, 30)],
    deck: [...SUPPORTS, ...ALLIES, ...HAND].map((c) => c.id),
  });
  state = {
    ...state,
    players: state.players.map((p) => ({
      ...p,
      hand: [],
      deck: [...p.hand, ...p.deck],
      identity: { ...p.identity, form: "hero" as const },
    })),
  };
  const put = (id: typeof WINCH.id): InstanceId => {
    const placed = playerCardIntoPlay(state, id);
    state = placed.state;
    return placed.id;
  };
  const winch = put(resource.id);
  for (const support of extra) put(support.id);
  const radio = put(RADIO.id);
  const leadId = put(lead.id);
  const helper = two ? put(HELPER.id) : null;
  let cardId: InstanceId | null = null;
  if (card) {
    const given = giveCard(state, P1, card.id);
    state = given.state;
    cardId = given.id;
  }
  let schemeId: InstanceId | null = null;
  if (scheme) {
    const placed = encounterCardInVillainArea(state, scheme.id, 5);
    state = placed.state;
    schemeId = placed.id;
  }
  return { state, lead: leadId, helper, winch, radio, card: cardId, scheme: schemeId };
}

const winching = (t: Table, helper?: InstanceId): Payment => ({
  ability: {
    instanceId: t.winch,
    abilityId: WINCH_RESOURCE.ref.id,
    ...(helper ? { costChoices: { helper: [helper] } } : {}),
  },
});
const refusal = (t: Table, command: Command): string => {
  const result = applyCommand(t.state, command, deps);
  return result.ok ? "" : result.error.message;
};
const legalFor = (t: Table, matches: (action: ActionRef) => boolean) => {
  const actions = legalActions(t.state, P1, deps);
  if (actions.kind !== "turn") throw new Error(`not the player's turn: ${actions.kind}`);
  return actions.legal.find((a) => matches(a.action));
};
const exhausted = (state: GameState, id: InstanceId | null): boolean => mustInstance(state, id!).exhausted;
const heroOf = (t: Table): InstanceId => mustPlayer(t.state, P1).identity.instanceId;
const done = (state: GameState): number =>
  mustInstance(state, mustPlayer(state, P1).identity.instanceId).counters.done ?? 0;

/** Runs `command`, taking every trigger and paying every payment prompt with its first option; the prompts seen. */
function run(t: Table, command: Command, prefer: readonly (InstanceId | null)[] = []) {
  const payments: (readonly string[])[] = [];
  const kinds: string[] = [];
  const { state } = runCommandsPicking(
    t.state,
    deps,
    (s) => {
      const choice = s.pendingChoice!;
      const ids = choice.options.map((o) => o.optionId);
      kinds.push(choice.prompt.kind);
      if (["payForAbility", "payForCard", "spendResources"].includes(choice.prompt.kind)) {
        payments.push(ids);
        return ids.slice(0, 1);
      }
      if (choice.prompt.kind === "chooseTriggers") return ids;
      const wanted = ids.filter((id) => prefer.some((p) => p !== null && id.startsWith(p)));
      return wanted.length > 0 ? wanted.slice(0, 1) : defaultPick(s);
    },
    command,
  );
  return { state, payments, kinds };
}
/** What a payment prompt offers when only the Helper is left to exhaust: named, since the cost had a choice. */
const onlyHelper = (t: Table): readonly string[] => [`ability:${t.winch}:${WINCH_RESOURCE.ref.id}@helper=${t.helper}`];

describe("an action ability that exhausts its own card and asks for a resource", () => {
  const action = (t: Table, payment: readonly Payment[]): Command => ({
    type: "useAbility",
    playerId: P1,
    cardInstanceId: t.lead,
    abilityId: LEAD_ACTION.ref.id,
    payment,
  });
  const isLead = (t: Table) => (a: ActionRef) => a.kind === "useAbility" && a.instanceId === t.lead;

  it("alone, its card cannot be exhausted again to pay: refused, and not listed", () => {
    const t = table(LEAD, false);
    expect(refusal(t, action(t, [winching(t)]))).toMatch(/two costs/);
    expect(legalFor(t, isLead(t))).toBeUndefined();
  });

  it("with another ally, that one pays: listed with a payment the engine takes, the only source of the pay step", () => {
    const t = table(LEAD, true);
    expect(refusal(t, action(t, [winching(t, t.lead)]))).toMatch(/two costs/);
    expect(legalFor(t, isLead(t))?.example).toEqual(action(t, [winching(t, t.helper!)]));
    const query = paymentFor(
      t.state,
      P1,
      { kind: "useAbility", instanceId: t.lead, abilityId: LEAD_ACTION.ref.id },
      {},
      deps,
    );
    expect(query?.sources.map((s) => s.optionId)).toEqual(onlyHelper(t));
    expect(query?.suggested).toEqual(onlyHelper(t));
    const { state } = run(t, action(t, [winching(t, t.helper!)]));
    expect([exhausted(state, t.lead), exhausted(state, t.helper), done(state)]).toEqual([true, true, 1]);
  });
});

describe("an event that exhausts an ally of the player's choice", () => {
  const isRally = (t: Table) => (a: ActionRef) => a.kind === "playCard" && a.instanceId === t.card;
  const rally = (t: Table, helper: InstanceId, payment: readonly Payment[]): Command => ({
    type: "playCard",
    playerId: P1,
    cardInstanceId: t.card!,
    payment,
    attachToInstanceId: null,
    costChoices: { helper: [helper] },
  });

  it("is not listed with one ally, which cannot pay both costs", () => {
    const t = table(LEAD, false, { card: RALLY });
    expect(legalFor(t, isRally(t))).toBeUndefined();
  });

  it("whichever ally it exhausts, the pay step offers the other", () => {
    const t = table(LEAD, true, { card: RALLY });
    expect(legalFor(t, isRally(t))).toBeDefined();
    for (const [picked, other] of [
      [t.lead, t.helper!],
      [t.helper!, t.lead],
    ] as const) {
      expect(refusal(t, rally(t, picked, [winching(t, picked)]))).toMatch(/two costs/);
      expect(refusal(t, rally(t, picked, [winching(t, other)]))).toBe("");
      const query = paymentFor(
        t.state,
        P1,
        { kind: "playCard", instanceId: t.card! },
        { costChoices: { helper: [picked] } },
        deps,
      );
      expect(query?.sources.map((s) => s.costChoices)).toEqual([{ helper: [other] }]);
      expect(query?.suggested).toHaveLength(1);
    }
  });
});

describe("a pick that takes the one card the payment needs", () => {
  it("is not the only one tried: the event is listed with the other ally exhausted for it", () => {
    // The Crane is first in play, so the default pick exhausts it, and nothing else pays for the Hoist.
    const t = table(CRANE, true, { card: RALLY, resource: HOIST });
    const rally = legalFor(t, (a) => a.kind === "playCard" && a.instanceId === t.card);
    expect(rally?.example).toMatchObject({ costChoices: { helper: [t.helper] } });
    expect(refusal(t, rally!.example)).toBe("");
    const { state } = run(t, rally!.example);
    expect([exhausted(state, t.lead), exhausted(state, t.helper), done(state)]).toEqual([true, true, 1]);
  });

  it("with no other ally the event is not listed", () => {
    const t = table(CRANE, false, { card: RALLY, resource: HOIST });
    expect(legalFor(t, (a) => a.kind === "playCard" && a.instanceId === t.card)).toBeUndefined();
  });
});

describe("in a response window", () => {
  const thwart = (t: Table): Command => ({
    type: "basicThwart",
    playerId: P1,
    thwarterInstanceId: heroOf(t),
    schemeInstanceId: t.state.mainScheme.instanceId,
  });
  const withThreat = (t: Table): Table => {
    const id = t.state.mainScheme.instanceId;
    const instances = { ...t.state.instances, [id]: { ...mustInstance(t.state, id), threat: 5 } };
    return { ...t, state: { ...t.state, instances } };
  };

  it("an ability that exhausts its card is not offered when only that card could pay", () => {
    const t = withThreat(table(LISTENER, false));
    const { kinds, state } = run(t, thwart(t));
    expect(kinds).toEqual([]);
    expect(done(state)).toBe(0);
  });

  it("with another ally, the payment offers that one alone", () => {
    const t = withThreat(table(LISTENER, true));
    const { payments, state } = run(t, thwart(t));
    expect(payments).toEqual([onlyHelper(t)]);
    expect([exhausted(state, t.lead), exhausted(state, t.helper), done(state)]).toEqual([true, true, 1]);
  });

  it("an event that exhausts a chosen ally offers the other one to pay for it", () => {
    const t = withThreat(table(LEAD, true, { card: CHEER }));
    const { payments, state } = run(t, thwart(t), [t.lead]);
    expect(payments).toEqual([onlyHelper(t)]);
    expect(done(state)).toBe(1);
  });
});

describe("a basic power whose additional cost is a resource", () => {
  const attack = (t: Table, payment: readonly Payment[]): Command => ({
    type: "basicAttack",
    playerId: P1,
    attackerInstanceId: t.lead,
    targetInstanceId: t.state.activeVillainId!,
    payment,
  });
  const isAttack = (t: Table) => (a: ActionRef) => a.kind === "basicAttack" && a.instanceId === t.lead;

  it("an ally cannot be exhausted to attack and to pay for it", () => {
    const alone = table(LEAD, false, { scheme: TAX_SCHEME });
    expect(refusal(alone, attack(alone, [winching(alone)]))).toMatch(/two costs/);
    expect(legalFor(alone, isAttack(alone))).toBeUndefined();
    const t = table(LEAD, true, { scheme: TAX_SCHEME });
    expect(refusal(t, attack(t, [winching(t, t.lead)]))).toMatch(/two costs/);
    expect(legalFor(t, isAttack(t))?.example).toEqual(attack(t, [winching(t, t.helper!)]));
  });

  it("nor when a card has the player attack with it", () => {
    const order = (t: Table): Command => ({
      type: "useAbility",
      playerId: P1,
      cardInstanceId: t.radio,
      abilityId: ORDER_ACTION.ref.id,
      payment: [],
    });
    const heroSpent = (t: Table): Table => {
      const id = heroOf(t);
      const instances = { ...t.state.instances, [id]: { ...mustInstance(t.state, id), exhausted: true } };
      return { ...t, state: { ...t.state, instances } };
    };
    const alone = heroSpent(table(LEAD, false, { scheme: TAX_SCHEME }));
    expect(run(alone, order(alone)).payments).toEqual([]);
    const t = heroSpent(table(LEAD, true, { scheme: TAX_SCHEME }));
    const { payments, state } = run(t, order(t), [t.lead]);
    expect(payments).toEqual([onlyHelper(t)]);
    expect(mustInstance(state, t.state.activeVillainId!).damage).toBe(1);
  });

  it("nor to defend: with no other ally it is not offered as a defender", () => {
    const endTurn: Command = { type: "endTurn", playerId: P1 };
    const defenders: (readonly string[])[] = [];
    const paid: (readonly string[])[] = [];
    // No deck to draw from, so ending the turn leaves the hand empty.
    const undrawn = (t: Table): GameState => ({
      ...t.state,
      players: t.state.players.map((p) => ({ ...p, deck: [] })),
    });
    const defendWith = (t: Table) =>
      runCommandsPicking(
        undrawn(t),
        deps,
        (s) => {
          const choice = s.pendingChoice!;
          const ids = choice.options.map((o) => o.optionId);
          if (choice.prompt.kind === "declareDefender") {
            defenders.push(ids);
            return ids.includes(t.lead) ? [t.lead] : ["decline"];
          }
          if (choice.prompt.kind === "spendResources") {
            paid.push(ids);
            return ids.slice(0, 1);
          }
          return defaultPick(s);
        },
        endTurn,
      ).state;
    const alone = table(LEAD, false, { scheme: TAX_SCHEME });
    defendWith(alone);
    expect(defenders[0]).not.toContain(alone.lead);
    defenders.length = 0;
    const t = table(LEAD, true, { scheme: TAX_SCHEME });
    const state = defendWith(t);
    expect(defenders[0]).toContain(t.lead);
    expect(paid[0]).toEqual(onlyHelper(t));
    expect(mustInstance(state, t.lead).damage).toBe(1);
  });

  it("nor to thwart a scheme that asks for a resource", () => {
    const thwart = (t: Table): Command => ({
      type: "basicThwart",
      playerId: P1,
      thwarterInstanceId: t.lead,
      schemeInstanceId: t.scheme!,
    });
    const alone = table(LEAD, false, { scheme: TOLL_SCHEME });
    expect(refusal(alone, thwart(alone))).toMatch(/additional cost to thwart/);
    const t = table(LEAD, true, { scheme: TOLL_SCHEME });
    const { payments, state } = run(t, thwart(t));
    expect(payments).toEqual([onlyHelper(t)]);
    expect(mustInstance(state, t.scheme!).threat).toBe(4);
  });

  it("nor to cover that thwart's payment when it ends up short", () => {
    // Grim Resolve pays first; the Wall prevents its damage, so its resource is lost and a cover is asked for.
    const thwartWith = (two: boolean) => {
      const t = table(LEAD, two, { scheme: TOLL_SCHEME, extra: [GRIM, WALL] });
      const command: Command = {
        type: "basicThwart",
        playerId: P1,
        thwarterInstanceId: t.lead,
        schemeInstanceId: t.scheme!,
      };
      const asked: (readonly string[])[] = [];
      const { state } = runCommandsPicking(
        t.state,
        deps,
        (s) => {
          const choice = s.pendingChoice!;
          if (choice.prompt.kind !== "spendResources") return defaultPick(s);
          const ids = choice.options.map((o) => o.optionId);
          asked.push(ids);
          return [ids.find((id) => id.includes(GRIM_RESOURCE.ref.id)) ?? ids[0]!];
        },
        command,
      );
      return { t, asked, state };
    };
    const covered = thwartWith(true);
    expect(covered.asked).toHaveLength(2);
    expect(covered.asked[1]).toEqual(onlyHelper(covered.t));
    expect(mustInstance(covered.state, covered.t.scheme!).threat).toBe(4);
    // With no other ally nothing covers it: no second prompt.
    expect(thwartWith(false).asked).toHaveLength(1);
  });
});

describe("a change of form that exhausts an ally and asks for a resource", () => {
  const change = (payment: readonly Payment[]): Command => ({ type: "changeForm", playerId: P1, payment });
  const isChange = (a: ActionRef) => a.kind === "changeForm";

  it("needs another ally to pay", () => {
    const alone = table(LEASHED, false);
    expect(refusal(alone, change([winching(alone)]))).toMatch(/two costs/);
    expect(legalFor(alone, isChange)).toBeUndefined();
    const t = table(LEASHED, true);
    expect(refusal(t, change([winching(t, t.lead)]))).toMatch(/two costs/);
    expect(legalFor(t, isChange)?.example).toEqual(change([winching(t, t.helper!)]));
  });
});
