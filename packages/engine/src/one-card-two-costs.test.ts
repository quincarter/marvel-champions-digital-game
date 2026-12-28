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
import { flat, trait } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { AbilityCost, AbilityDefinition, EngineDeps } from "./abilities.js";
import { paysWithAnyOf } from "./actions.js";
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
/** On an event of cost 2: "Action: …". */
const CHEAP_ACTION = stubAbility("cheap.action", def({ trigger: { kind: "action" }, effects: [mark] }));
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

/** "Resource: Exhaust this card → generate a [wild] resource." */
const SELF_PAY_RESOURCE = stubAbility(
  "self-pay.resource",
  def({
    trigger: { kind: "resource" },
    cost: { exhaustSelf: true },
    generates: { kind: "amount", resource: "wild", amount: one },
    effects: [],
  }),
);
/** "Interrupt: When you play a card, discard a support named self-pay → reduce its cost by 1." */
const DISCOUNT_INTERRUPT = stubAbility(
  "discount.interrupt",
  def({
    trigger: { kind: "constant" },
    cost: {
      discardCards: {
        slot: "dropped",
        query: { categories: ["support"], controller: "you", name: "self-pay" },
        min: 1,
        max: 1,
      },
    },
    playCostReduction: { amount: 1 },
    effects: [],
  }),
);
const SELF_PAY = stubSupport({ id: "self-pay", cost: 0, abilities: [SELF_PAY_RESOURCE.ref] });
/** "Action: Exhaust 2 gems you control and spend [physical][physical] → …". */
const VAULT_ACTION = stubAbility(
  "vault.action",
  def({
    trigger: { kind: "action" },
    cost: {
      exhaustCards: { slot: "gems", query: { trait: trait("Gem"), controller: "you" }, min: 2, max: 2 },
      resources: { generic: 0, physical: 2, mental: 0, energy: 0 },
    },
    effects: [mark],
  }),
);
/** "Resource: Exhaust this card → generate a [physical] (or [mental]) resource." */
const gemResource = (resource: "physical" | "mental") =>
  stubAbility(
    `gem.${resource}`,
    def({
      trigger: { kind: "resource" },
      cost: { exhaustSelf: true },
      generates: { kind: "amount", resource, amount: one },
      effects: [],
    }),
  );
const RED = gemResource("physical");
const PALE = gemResource("mental");
const gemOf = (id: string, ability: typeof RED) =>
  stubSupport({ id, traits: [trait("Gem")], cost: 0, abilities: [ability.ref] });
const RUBY = gemOf("ruby", RED);
const GARNET = gemOf("garnet", RED);
const PEARL = gemOf("pearl", PALE);
const OPAL = gemOf("opal", PALE);
/** "Uses (1 fuel). Resource: Remove 1 fuel counter from this card → generate a [wild] resource." */
const FUEL_RESOURCE = stubAbility(
  "burner.resource",
  def({
    trigger: { kind: "resource" },
    cost: { spendCounters: { counterType: "fuel", amount: 1 } },
    generates: { kind: "amount", resource: "wild", amount: one },
    effects: [],
  }),
);
/** The Hard Call's shape, on an event of cost 1: "Action: Discard a burner you control → …". */
const SCRAP_ACTION = stubAbility(
  "scrap.action",
  def({
    trigger: { kind: "action" },
    cost: { discardCards: { slot: "burner", query: { controller: "you", name: "burner" }, min: 1, max: 1 } },
    effects: [mark],
  }),
);
const BURNER = stubSupport({
  id: "burner",
  cost: 0,
  keywords: [{ name: "uses", count: 2, counterType: "fuel" }],
  abilities: [FUEL_RESOURCE.ref],
});
/** Resourceful's shape: "Resource: Discard this card → generate a [wild] resource." Its name is the Scrap's pick. */
const FLARE_RESOURCE = stubAbility(
  "flare.resource",
  def({
    trigger: { kind: "resource" },
    cost: { discardSelf: true },
    generates: { kind: "amount", resource: "wild", amount: one },
    effects: [],
  }),
);
const FLARE = { ...stubSupport({ id: "flare", cost: 0, abilities: [FLARE_RESOURCE.ref] }), name: "burner" };
/** The Burner with its resource ability usable more than once in a payment (Spider-Ham's shape). */
const PUMP_RESOURCE = stubAbility(
  "pump.resource",
  def({
    trigger: { kind: "resource", repeatable: true },
    cost: { spendCounters: { counterType: "fuel", amount: 1 } },
    generates: { kind: "amount", resource: "wild", amount: one },
    effects: [],
  }),
);
const PUMP = {
  ...stubSupport({
    id: "pump",
    cost: 0,
    keywords: [{ name: "uses", count: 2, counterType: "fuel" }],
    abilities: [PUMP_RESOURCE.ref],
  }),
  name: "burner",
};
/** "Resource: Either remove 1 fuel counter or take 1 damage → generate a [wild] resource." */
const VALVE_RESOURCE = stubAbility(
  "valve.resource",
  def({
    trigger: { kind: "resource" },
    cost: { either: [{ spendCounters: { counterType: "fuel", amount: 1 } }, { damageSelf: 1 }] },
    generates: { kind: "amount", resource: "wild", amount: one },
    effects: [],
  }),
);
const VALVE = {
  ...stubSupport({
    id: "valve",
    cost: 0,
    keywords: [{ name: "uses", count: 2, counterType: "fuel" }],
    abilities: [VALVE_RESOURCE.ref],
  }),
  name: "burner",
};
/** "Action: Exhaust a burner you control and spend 1 resource → …". */
const KINDLE_ACTION = stubAbility(
  "kindle.action",
  def({
    trigger: { kind: "action" },
    cost: {
      exhaustCards: { slot: "burner", query: { controller: "you", name: "burner" }, min: 1, max: 1 },
      resources: 1,
    },
    effects: [mark],
  }),
);
const KINDLE = stubSupport({ id: "kindle", cost: 0, abilities: [KINDLE_ACTION.ref] });
/** "Discard a support named self-pay and spend 1 resource → …", as an Action and as a Response to a thwart. */
const salvageCost: AbilityCost = {
  discardCards: { slot: "scrapped", query: { controller: "you", name: "self-pay" }, min: 1, max: 1 },
  resources: 1,
};
const SALVAGE_ACTION = stubAbility(
  "salvage.action",
  def({ trigger: { kind: "action" }, cost: salvageCost, effects: [mark] }),
);
const SALVAGE = stubSupport({ id: "salvage", cost: 0, abilities: [SALVAGE_ACTION.ref] });
const RECLAIM_RESPONSE = stubAbility(
  "reclaim.response",
  def({
    trigger: { kind: "response", forced: false, on: { on: "thwart", playerIs: "controller" } },
    cost: salvageCost,
    effects: [mark],
  }),
);
const RECLAIM = stubSupport({ id: "reclaim", cost: 0, abilities: [RECLAIM_RESPONSE.ref] });
/** "Interrupt: When you play a card, exhaust this → reduce its cost by 1." */
const COUPON_INTERRUPT = stubAbility(
  "coupon.interrupt",
  def({
    trigger: { kind: "constant" },
    cost: { exhaustSelf: true },
    playCostReduction: { amount: 1 },
    effects: [],
  }),
);
const BURNT_COUPON = {
  ...stubSupport({ id: "burnt-coupon", cost: 0, abilities: [COUPON_INTERRUPT.ref] }),
  name: "burner",
};
const COUPON = stubSupport({ id: "coupon", cost: 0, abilities: [COUPON_INTERRUPT.ref] });
/** "Action: Either exhaust a gem you control or take 1 damage, and spend [physical] → …". */
const SWITCH_ACTION = stubAbility(
  "switch.action",
  def({
    trigger: { kind: "action" },
    cost: {
      either: [
        { exhaustCards: { slot: "gem", query: { trait: trait("Gem"), controller: "you" }, min: 1, max: 1 } },
        { damageSelf: 1 },
      ],
      resources: { generic: 0, physical: 1, mental: 0, energy: 0 },
    },
    effects: [mark],
  }),
);
const SWITCH = stubSupport({ id: "switch", cost: 0, abilities: [SWITCH_ACTION.ref] });
/** "As an additional cost to change form, exhaust your identity." */
const shackle = (id: string, cost: AbilityCost = { exhaustIdentity: true }) =>
  stubAbility(
    `${id}.constant`,
    def({
      trigger: {
        kind: "constant",
        rules: [{ kind: "formChangeCost", player: you, cost }],
      },
      effects: [],
    }),
  );
const CUFFED = shackle("cuffs");
const CHAINED = shackle("chains");
/** "As an additional cost to change form, exhaust and discard this card." */
const ROPED = shackle("rope", { exhaustSelf: true, discardSelf: true });
const ROPE = stubSupport({ id: "rope", cost: 0, abilities: [ROPED.ref] });
const CUFFS = stubSupport({ id: "cuffs", cost: 0, abilities: [CUFFED.ref] });
const CHAINS = stubSupport({ id: "chains", cost: 0, abilities: [CHAINED.ref] });
const VAULT = stubSupport({ id: "vault", cost: 0, abilities: [VAULT_ACTION.ref] });
const DISCOUNT = stubSupport({ id: "discount", cost: 0, abilities: [DISCOUNT_INTERRUPT.ref] });
const HOIST = stubSupport({ id: "hoist", cost: 0, abilities: [HOIST_RESOURCE.ref] });
const GRIM = stubSupport({ id: "grim", cost: 0, abilities: [GRIM_RESOURCE.ref] });
const WALL = stubSupport({ id: "wall", cost: 0, abilities: [WALL_INTERRUPT.ref] });
const WINCH = stubSupport({ id: "winch", cost: 0, abilities: [WINCH_RESOURCE.ref] });
const RADIO = stubSupport({ id: "radio", cost: 0, abilities: [ORDER_ACTION.ref] });
const LEAD = stubAlly({ id: "lead", cost: 0, atk: 1, thw: 1, hp: 5, abilities: [LEAD_ACTION.ref] });
/** "Response: After you thwart, exhaust this ally and up to 1 other ally you control and spend 1 resource → …". */
const GATHER_RESPONSE = stubAbility(
  "gather.response",
  def({
    trigger: { kind: "response", forced: false, on: { on: "thwart", playerIs: "controller" } },
    cost: { exhaustCards: { slot: "team", query: myAlly, min: 1, max: 2, includesSelf: true }, resources: 1 },
    effects: [mark],
  }),
);
/** "Resource: Exhaust this ally → generate a [wild] resource." */
const GATHER_RESOURCE = stubAbility(
  "gather.resource",
  def({ trigger: { kind: "resource" }, cost: { exhaustSelf: true }, generates: { wild: 1 }, effects: [] }),
);
const GATHERER = stubAlly({
  id: "gatherer",
  cost: 0,
  atk: 1,
  thw: 1,
  hp: 5,
  abilities: [GATHER_RESPONSE.ref, GATHER_RESOURCE.ref],
});
const LISTENER = stubAlly({ id: "listener", cost: 0, atk: 1, thw: 1, hp: 5, abilities: [LEAD_RESPONSE.ref] });
const LEASHED = stubAlly({ id: "leashed", cost: 0, atk: 1, thw: 1, hp: 5, abilities: [LEASH.ref] });
const CRANE = stubAlly({ id: "crane", cost: 0, atk: 1, thw: 1, hp: 5 });
const HELPER = stubAlly({ id: "helper", cost: 0, atk: 1, thw: 1, hp: 5 });
const RALLY = stubEvent({ id: "rally", cost: 1, abilities: [RALLY_ACTION.ref] });
const CHEER = stubEvent({ id: "cheer", cost: 1, abilities: [CHEER_RESPONSE.ref] });
const SCRAP = stubEvent({ id: "scrap", cost: 1, abilities: [SCRAP_ACTION.ref] });
const CHEAP = stubEvent({ id: "cheap", cost: 2, resources: 1, abilities: [CHEAP_ACTION.ref] });
const TAX_SCHEME = stubSideScheme({ id: "tax-scheme", startingThreat: 5, boostIcons: 0, abilities: [TAX.ref] });
const TOLL_SCHEME = stubSideScheme({ id: "toll-scheme", startingThreat: 5, boostIcons: 0, abilities: [TOLL.ref] });
const BLANK = stubTreachery({ id: "blank", boostIcons: 0 });
const BOSS = stubVillain({ id: "boss", stages: [{ hp: flat(50), atk: 1, sch: 0 }] });

const deps: EngineDeps = depsOf(
  WINCH_RESOURCE,
  HOIST_RESOURCE,
  SELF_PAY_RESOURCE,
  DISCOUNT_INTERRUPT,
  VAULT_ACTION,
  SWITCH_ACTION,
  CUFFED,
  CHAINED,
  ROPED,
  FUEL_RESOURCE,
  SCRAP_ACTION,
  FLARE_RESOURCE,
  PUMP_RESOURCE,
  VALVE_RESOURCE,
  KINDLE_ACTION,
  SALVAGE_ACTION,
  RECLAIM_RESPONSE,
  COUPON_INTERRUPT,
  RED,
  PALE,
  CHEAP_ACTION,
  GRIM_RESOURCE,
  WALL_INTERRUPT,
  LEAD_ACTION,
  LEAD_RESPONSE,
  GATHER_RESPONSE,
  GATHER_RESOURCE,
  RALLY_ACTION,
  CHEER_RESPONSE,
  ORDER_ACTION,
  TAX,
  TOLL,
  LEASH,
);
const ALLIES = [LEAD, LISTENER, GATHERER, LEASHED, CRANE, HELPER];
const SUPPORTS = [
  SELF_PAY,
  DISCOUNT,
  BURNER,
  FLARE,
  PUMP,
  VALVE,
  KINDLE,
  SALVAGE,
  RECLAIM,
  COUPON,
  BURNT_COUPON,
  SWITCH,
  CUFFS,
  CHAINS,
  ROPE,
  VAULT,
  RUBY,
  GARNET,
  PEARL,
  OPAL,
  WINCH,
  HOIST,
  GRIM,
  WALL,
  RADIO,
];
const HAND = [RALLY, CHEER, CHEAP, SCRAP];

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
    alsoScheme,
    resource = WINCH,
    extra = [],
  }: {
    readonly card?: (typeof HAND)[number] | undefined;
    readonly scheme?: typeof TAX_SCHEME;
    readonly alsoScheme?: typeof TAX_SCHEME;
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
  if (alsoScheme) state = encounterCardInVillainArea(state, alsoScheme.id, 5).state;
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

describe("an event that discards the card whose counter pays for it", () => {
  // An engine reading: a counter and the card it is on are different things paid (by extension of the FFG ruling of
  // April 8, 2025, that a character is damaged and discarded in the same step). No printed cards pair up like this.
  it.each([1, 2])("is played with both, from %i counters", (fuel) => {
    const t = table(LEAD, false, { card: SCRAP, resource: BURNER });
    const burner = { ...mustInstance(t.state, t.winch), counters: { fuel } };
    const fueled = { ...t, state: { ...t.state, instances: { ...t.state.instances, [t.winch]: burner } } };
    const { state } = run(fueled, {
      type: "playCard",
      playerId: P1,
      cardInstanceId: t.card!,
      payment: [{ ability: { instanceId: t.winch, abilityId: FUEL_RESOURCE.ref.id } }],
      attachToInstanceId: null,
    });
    expect(done(state)).toBe(1);
    expect(mustPlayer(state, P1).discard).toEqual(expect.arrayContaining([t.winch, t.card]));
  });
});

describe("an event that discards the card whose own discard pays for it", () => {
  it("is refused and not listed: it leaves play once", () => {
    const t = table(LEAD, false, { card: SCRAP, resource: FLARE });
    const pay: Payment = { ability: { instanceId: t.winch, abilityId: FLARE_RESOURCE.ref.id } };
    const play: Command = {
      type: "playCard",
      playerId: P1,
      cardInstanceId: t.card!,
      payment: [pay],
      attachToInstanceId: null,
    };
    expect(refusal(t, play)).toMatch(/two costs/);
    expect(legalFor(t, (a) => a.kind === "playCard" && a.instanceId === t.card)).toBeUndefined();
  });
});

describe("a card exhausted for a resource and discarded for the cost it pays", () => {
  const inPlay = (t: Table, id: string): InstanceId =>
    Object.values(t.state.instances).find((i) => i.cardId === id && i.controllerId === P1)!.instanceId;
  const timesDiscarded = (state: GameState, id: InstanceId): number =>
    mustPlayer(state, P1).discard.filter((card) => card === id).length;

  it("pays for an Action, which is listed with it", () => {
    const t = table(LEAD, false, { resource: SELF_PAY, extra: [SALVAGE] });
    const salvage = legalFor(t, (a) => a.kind === "useAbility" && a.instanceId === inPlay(t, SALVAGE.id));
    const { state } = run(t, salvage!.example);
    expect([done(state), timesDiscarded(state, t.winch)]).toEqual([1, 1]);
  });

  it("pays for a Response, whose payment offers it", () => {
    const t = table(LEAD, false, { resource: SELF_PAY, extra: [RECLAIM] });
    const scheme = t.state.mainScheme.instanceId;
    const instances = { ...t.state.instances, [scheme]: { ...mustInstance(t.state, scheme), threat: 5 } };
    const { payments, state } = run(
      { ...t, state: { ...t.state, instances } },
      { type: "basicThwart", playerId: P1, thwarterInstanceId: heroOf(t), schemeInstanceId: scheme },
    );
    expect(payments).toEqual([[`ability:${t.winch}:${SELF_PAY_RESOURCE.ref.id}`]]);
    expect([done(state), timesDiscarded(state, t.winch)]).toEqual([1, 1]);
  });

  it.each([1, 2])("is discarded once with a cost reduction beside it, from %i counters", (fuel) => {
    const t = table(LEAD, false, { card: SCRAP, resource: BURNER, extra: [COUPON] });
    const burner = { ...mustInstance(t.state, t.winch), counters: { fuel } };
    const fueled = { ...t, state: { ...t.state, instances: { ...t.state.instances, [t.winch]: burner } } };
    const { state } = run(fueled, {
      type: "playCard",
      playerId: P1,
      cardInstanceId: t.card!,
      payment: [{ ability: { instanceId: t.winch, abilityId: FUEL_RESOURCE.ref.id } }],
      attachToInstanceId: null,
      costReductionAbilities: [{ instanceId: inPlay(t, COUPON.id), abilityId: COUPON_INTERRUPT.ref.id as never }],
    });
    expect([done(state), timesDiscarded(state, t.winch)]).toEqual([1, 1]);
  });

  // Its last fuel counter discards the Pump, which is then not there to exhaust; with a counter left it is.
  it.each([
    [1, 1, false],
    [2, 1, true],
    [2, 2, false],
  ])("from %i counters, %i spent on the cost that exhausts it: allowed %s", (fuel, spent, allowed) => {
    const t = table(LEAD, false, { resource: PUMP, extra: [KINDLE] });
    const burner = { ...mustInstance(t.state, t.winch), counters: { fuel } };
    const fueled = { ...t, state: { ...t.state, instances: { ...t.state.instances, [t.winch]: burner } } };
    const kindle = inPlay(t, KINDLE.id);
    const pay: Payment = { ability: { instanceId: t.winch, abilityId: PUMP_RESOURCE.ref.id } };
    const command: Command = {
      type: "useAbility",
      playerId: P1,
      cardInstanceId: kindle,
      abilityId: KINDLE_ACTION.ref.id,
      payment: Array.from({ length: spent }, () => pay),
    };
    expect(refusal(fueled, command)).toMatch(allowed ? /^$/ : /two costs/);
    if (spent === 1) {
      const listed = legalFor(fueled, (a) => a.kind === "useAbility" && a.instanceId === kindle);
      expect(listed !== undefined).toBe(allowed);
    }
  });

  it("cannot be exhausted when its last counter pays through one branch of an either/or cost", () => {
    const t = table(LEAD, false, { resource: VALVE, extra: [KINDLE] });
    const valve = { ...mustInstance(t.state, t.winch), counters: { fuel: 1 } };
    const fueled = { ...t, state: { ...t.state, instances: { ...t.state.instances, [t.winch]: valve } } };
    const command: Command = {
      type: "useAbility",
      playerId: P1,
      cardInstanceId: inPlay(t, KINDLE.id),
      abilityId: KINDLE_ACTION.ref.id,
      payment: [{ ability: { instanceId: t.winch, abilityId: VALVE_RESOURCE.ref.id } }],
    };
    expect(refusal(fueled, command)).toMatch(/two costs/);
  });

  it("is exhausted for a cost reduction and discarded for the play's own cost", () => {
    const t = table(LEAD, false, { card: SCRAP, resource: BURNT_COUPON });
    const { state } = run(t, {
      type: "playCard",
      playerId: P1,
      cardInstanceId: t.card!,
      payment: [],
      attachToInstanceId: null,
      costReductionAbilities: [{ instanceId: t.winch, abilityId: COUPON_INTERRUPT.ref.id as never }],
    });
    expect([done(state), timesDiscarded(state, t.winch)]).toEqual([1, 1]);
  });

  it("cannot be discarded for the resource when the cost exhausts it", () => {
    const t = table(LEAD, false, { resource: FLARE, extra: [KINDLE] });
    const kindle = inPlay(t, KINDLE.id);
    const command: Command = {
      type: "useAbility",
      playerId: P1,
      cardInstanceId: kindle,
      abilityId: KINDLE_ACTION.ref.id,
      payment: [{ ability: { instanceId: t.winch, abilityId: FLARE_RESOURCE.ref.id } }],
    };
    expect(refusal(t, command)).toMatch(/two costs/);
    expect(legalFor(t, (a) => a.kind === "useAbility" && a.instanceId === kindle)).toBeUndefined();
  });
});

describe("an either/or cost whose command names no branch", () => {
  it("takes the branch that leaves the card paying for it alone", () => {
    const t = table(LEAD, false, { resource: SWITCH, extra: [RUBY] });
    const ruby = Object.values(t.state.instances).find((i) => i.cardId === RUBY.id && i.controllerId === P1)!;
    const use = (branch?: number): Command => ({
      type: "useAbility",
      playerId: P1,
      cardInstanceId: t.winch,
      abilityId: SWITCH_ACTION.ref.id,
      payment: [{ ability: { instanceId: ruby.instanceId, abilityId: RED.ref.id } }],
      ...(branch === undefined ? {} : { costSelection: { branch } }),
    });
    expect(refusal(t, use(0))).toMatch(/two costs/);
    expect(done(run(t, use()).state)).toBe(1);
    // A gem picked for the cost is the player's own answer: the damage is not taken in its place.
    expect(refusal(t, { ...use(), costChoices: { gem: [ruby.instanceId] } } as Command)).toMatch(/two costs/);
  });
});

describe("a play cost reduction that discards a card", () => {
  // Exhausted for the resource and discarded for the reduction (`paysTwice`; the owner's reading, 2026-12-28).
  it("may discard the support that exhausts to pay for the play", () => {
    const t = table(LEAD, true, { card: CHEAP, resource: SELF_PAY, extra: [DISCOUNT] });
    const discount = Object.values(t.state.instances).find((i) => i.cardId === DISCOUNT.id && i.controllerId === P1)!;
    const play = (payment: readonly Payment[], reduced: boolean): Command => ({
      type: "playCard",
      playerId: P1,
      cardInstanceId: t.card!,
      payment,
      attachToInstanceId: null,
      ...(reduced
        ? {
            costReductionAbilities: [
              { instanceId: discount.instanceId, abilityId: DISCOUNT_INTERRUPT.ref.id as never },
            ],
          }
        : {}),
    });
    const selfPay: Payment = { ability: { instanceId: t.winch, abilityId: SELF_PAY_RESOURCE.ref.id } };
    const { state } = run(t, play([selfPay], true));
    expect(done(state)).toBe(1);
    expect(mustPlayer(state, P1).discard).toEqual(expect.arrayContaining([t.winch, t.card]));
    expect(refusal(t, play([selfPay], false))).toMatch(/Needs 2/);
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

  it("spares exactly the two cards that pay, out of four a payment could take", () => {
    // The Vault exhausts two gems; the first two in play make what it costs, the last two do not.
    const t = table(LEAD, false, { resource: VAULT, extra: [RUBY, GARNET, PEARL, OPAL] });
    const gem = (id: string) => Object.values(t.state.instances).find((i) => i.cardId === id && i.controllerId === P1)!;
    const vault = legalFor(t, (a) => a.kind === "useAbility" && a.instanceId === t.winch);
    expect(vault?.example).toMatchObject({
      costChoices: { gems: [gem(PEARL.id).instanceId, gem(OPAL.id).instanceId] },
    });
    expect(refusal(t, vault!.example)).toBe("");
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

  it("nor one that exhausts its card and may exhaust another, when only its own card could pay", () => {
    const t = withThreat(table(GATHERER, true, { resource: SALVAGE }));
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

  it("nor is what pays the ally's own tax offered again for the scheme's cost", () => {
    // Both at once: the tax is in the command's payment, then the scheme's resource is asked for.
    const t = table(LEAD, true, { scheme: TOLL_SCHEME, alsoScheme: TAX_SCHEME, card: CHEAP, extra: [GRIM] });
    const grim = Object.values(t.state.instances).find((i) => i.cardId === GRIM.id && i.controllerId === P1)!;
    const byGrim = `ability:${grim.instanceId}:${GRIM_RESOURCE.ref.id}`;
    const inHand: Payment = { fromHand: t.card! };
    for (const [payment, offered] of [
      [winching(t, t.helper!), [`hand:${t.card}`, byGrim]],
      [inHand, [...onlyHelper(t), byGrim]],
    ] as const) {
      const { payments, state } = run(t, {
        type: "basicThwart",
        playerId: P1,
        thwarterInstanceId: t.lead,
        schemeInstanceId: t.scheme!,
        payment: [payment],
      });
      expect([...payments[0]!].sort()).toEqual([...offered].sort());
      expect(mustInstance(state, t.scheme!).threat).toBe(4);
    }
  });

  it.each([
    [1, false],
    [2, true],
  ])("nor is a counter the ally's own tax needs offered: with %i, %s", (fuel, offered) => {
    const t = table(LEAD, false, { scheme: TOLL_SCHEME, alsoScheme: TAX_SCHEME, card: CHEAP, resource: BURNER });
    const burner = { ...mustInstance(t.state, t.winch), counters: { fuel } };
    const fueled = { ...t, state: { ...t.state, instances: { ...t.state.instances, [t.winch]: burner } } };
    const byBurner = `ability:${t.winch}:${FUEL_RESOURCE.ref.id}`;
    const { payments, state } = run(fueled, {
      type: "basicThwart",
      playerId: P1,
      thwarterInstanceId: t.lead,
      schemeInstanceId: t.scheme!,
      payment: [{ ability: { instanceId: t.winch, abilityId: FUEL_RESOURCE.ref.id } }],
    });
    expect(payments).toHaveLength(1);
    expect(payments[0]).toContain(`hand:${t.card}`);
    expect(payments[0]!.includes(byBurner)).toBe(offered);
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
    // Nor does the last counter, which pays the ally's own tax: nothing is spent and the counter stays.
    const lastFuel = (card?: typeof CHEAP) => {
      const extra = [GRIM, WALL];
      const t = table(LEAD, false, { scheme: TOLL_SCHEME, alsoScheme: TAX_SCHEME, resource: BURNER, extra, card });
      const burner = { ...mustInstance(t.state, t.winch), counters: { fuel: 1 } };
      const asked: (readonly string[])[] = [];
      const { state } = runCommandsPicking(
        { ...t.state, instances: { ...t.state.instances, [t.winch]: burner } },
        deps,
        (s) => {
          if (s.pendingChoice!.prompt.kind !== "spendResources") return defaultPick(s);
          const ids = s.pendingChoice!.options.map((o) => o.optionId);
          asked.push(ids);
          return [ids.find((id) => id.includes(GRIM_RESOURCE.ref.id)) ?? ids[0]!];
        },
        {
          type: "basicThwart",
          playerId: P1,
          thwarterInstanceId: t.lead,
          schemeInstanceId: t.scheme!,
          payment: [{ ability: { instanceId: t.winch, abilityId: FUEL_RESOURCE.ref.id } }],
        },
      );
      return { t, asked, state };
    };
    const alone = lastFuel();
    expect(alone.asked).toHaveLength(1);
    expect(mustInstance(alone.state, alone.t.winch).counters).toEqual({ fuel: 1 });
    // A card in hand still covers it, and the thwart goes ahead.
    const withCard = lastFuel(CHEAP);
    expect(withCard.asked[1]).toEqual([`hand:${withCard.t.card}`]);
    expect(mustInstance(withCard.state, withCard.t.scheme!).threat).toBe(4);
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

  it("may exhaust and discard the same card for one cost", () => {
    const t = table(LEAD, false, { extra: [ROPE] });
    expect(refusal(t, change([]))).toBe("");
  });

  it("cannot pay two such costs with one exhaust of the hero", () => {
    const one = table(LEAD, false, { extra: [CUFFS] });
    expect(refusal(one, change([]))).toBe("");
    const both = table(LEAD, false, { extra: [CUFFS, CHAINS] });
    expect(refusal(both, change([]))).toMatch(/two costs/);
    expect(legalFor(both, isChange)).toBeUndefined();
  });
});

describe("a repeatable resource ability with uses left", () => {
  it("is barred at the use the thwart's own payment took, not at the ones before it", () => {
    const pay: Payment = { ability: { instanceId: "pump" as InstanceId, abilityId: PUMP_RESOURCE.ref.id } };
    const second = [`ability:pump:${PUMP_RESOURCE.ref.id}:2`];
    expect([paysWithAnyOf(second, [pay]), paysWithAnyOf(second, [pay, pay])]).toEqual([false, true]);
  });
});
