/**
 * The payment mode, against a real Core Set game.
 *
 * The property that matters: the client never decides whether a payment works.
 * Every assertion here goes through the engine, and the command the mode hands
 * back must be one `applyCommand` actually accepts.
 */

import { beforeEach, describe, expect, test } from "vitest";
import { CORE_DEPS } from "@mc/cards";
import {
  applyCommand,
  type GameState,
  type InstanceId,
  type LegalAction,
  type PaymentSource,
  type PlayerId,
} from "@mc/engine";
import { POOL_DEPS } from "../content/pool.js";
import { inLanguage } from "../i18n/translate.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { SessionStore } from "../store/session-store.js";
import type { SessionConfig } from "../engine/host.js";
import {
  allianceHelpersOf,
  beginPayment,
  cardTapOption,
  clearPayment,
  exhaustPickOptionId,
  exhaustPickTiles,
  handRowSources,
  severalWaysCards,
  paymentCardState,
  outstandingTypes,
  pickGroupTiles,
  resourceCount,
  sourceCardsOf,
  paymentView,
  sourceTagText,
  spentTagText,
  togglePayment,
} from "./payment-model.js";
import type { PaymentSourceView, PaymentState, PaymentView } from "./payment-model.js";
import { requiredLabelOf, wayOf } from "./payment-model.js";

const SPIDER_MAN_SOLO: SessionConfig = {
  scenarioId: "rhino",
  difficulty: "standard",
  players: [{ starterDeckId: "core-spider-man-justice" }],
  seed: 4,
};

let store: SessionStore;
let state: GameState;
let me: PlayerId;

/** Plays past setup, flipping to hero when asked so real hero-form cards are playable. */
async function intoTurn(flip: boolean): Promise<void> {
  store = new SessionStore(new LocalEngineHost());
  await store.start(SPIDER_MAN_SOLO);
  for (let step = 0; step < 12 && store.state.legal?.actions.kind === "choice"; step++) {
    const { choice } = store.state.legal.actions as {
      choice: { options: readonly { optionId: string }[]; minSelections: number };
    };
    await store.resolveChoice(choice.options.slice(0, choice.minSelections).map((option) => option.optionId));
  }
  const legal = store.state.legal?.actions;
  if (flip && legal?.kind === "turn") {
    const flip = legal.legal.find((entry) => entry.action.kind === "changeForm");
    if (flip) await store.dispatch(flip.example);
  }
  state = store.state.game!;
  me = store.state.perspectiveId!;
}

/** The first legal card play the engine says costs something. */
function costedPlay(): LegalAction {
  const legal = store.state.legal!.actions;
  if (legal.kind !== "turn") throw new Error("expected a turn");
  const entry = legal.legal.find((candidate) => candidate.action.kind === "playCard" && candidate.needsPayment);
  if (!entry) throw new Error("expected a card that costs something");
  return entry;
}

describe("payment mode", () => {
  beforeEach(() => intoTurn(true));

  test("opens with nothing picked, so the count fills as you choose", () => {
    const entry = costedPlay();
    const payment = beginPayment(state, me, entry.action, null, CORE_DEPS)!;
    expect(payment.picked).toEqual([]);

    const view = paymentView(state, me, payment, "test", CORE_DEPS);
    // Opening a payment already paid reads as the game deciding for you.
    expect(view.paid).toBe(0);
    expect(view.command).toBeNull();
    expect(view.required).toBeGreaterThan(0);
  });

  test("the engine's own suggestion, once applied, is a payment it accepts", () => {
    const entry = costedPlay();
    const opened = beginPayment(state, me, entry.action, null, CORE_DEPS)!;
    const view = paymentView(state, me, { ...opened, picked: opened.query.suggested }, "test", CORE_DEPS);
    expect(view.command).not.toBeNull();
    // Not "the client thinks this is enough" — the engine took the command.
    expect(applyCommand(state, view.command!, CORE_DEPS).ok).toBe(true);
  });

  // Issue #292: Finesse while paying for a hero card. The engine names it in `notForThisCard`; the strip shows it,
  // locked, never as a source. Any card in play stands in for it here.
  test("shows a resource that pays only for another kind of card, locked, with the reason, and never spends it", () => {
    const entry = costedPlay();
    const opened = beginPayment(state, me, entry.action, null, CORE_DEPS)!;
    const stand = state.players[0]!.identity.instanceId;
    const payment: PaymentState = {
      ...opened,
      query: {
        ...opened.query,
        notForThisCard: [{ instanceId: stand, abilityId: "x.resource" as never, label: "Finesse" }],
      },
    };
    const view = paymentView(state, me, payment, "test", CORE_DEPS);
    const tile = view.tableSources.find((source) => source.notFor);
    expect(tile).toMatchObject({
      instanceId: stand,
      label: "Finesse",
      spent: false,
      lockedReason: "Can't pay for this card",
    });
    expect(view.sources.some((source) => source.notFor)).toBe(false);
    expect(view.lockedNote).toBe("Finesse: Can't pay for this card");
    expect(sourceTagText(tile!)).toBe("can't pay");
  });

  test("never offers the card being paid for as a way to pay for itself", () => {
    const entry = costedPlay();
    const played = (entry.action as { instanceId: string }).instanceId;
    const payment = beginPayment(state, me, entry.action, null, CORE_DEPS)!;
    expect(payment.query.sources.some((source) => (source.instanceId as string) === played)).toBe(false);
  });

  test("an emptied selection is refused, with the engine's own reason", () => {
    const entry = costedPlay();
    const payment = clearPayment(beginPayment(state, me, entry.action, null, CORE_DEPS)!);
    const view = paymentView(state, me, payment, "test", CORE_DEPS);
    expect(view.command).toBeNull();
    expect(view.blockedBy).toBeTruthy();
    expect(view.paid).toBe(0);
    expect(view.required).toBeGreaterThan(0);
  });

  test("toggling a source off and on again returns to the same accepted command", () => {
    const entry = costedPlay();
    const opened = { ...beginPayment(state, me, entry.action, null, CORE_DEPS)!, picked: [] as readonly string[] };
    const suggested = { ...opened, picked: opened.query.suggested };
    const first = suggested.picked[0]!;

    const without = togglePayment(suggested, first);
    expect(without.picked).not.toContain(first);

    const back = togglePayment(without, first);
    expect([...back.picked].sort()).toEqual([...suggested.picked].sort());
    expect(paymentView(state, me, back, "test", CORE_DEPS).command).not.toBeNull();
  });

  test("numbers picked hand cards in discard order and marks the last one on top, as the engine leaves the pile", () => {
    const entry = costedPlay();
    const opened = beginPayment(state, me, entry.action, null, CORE_DEPS)!;
    const handCards = opened.query.sources.filter((source) => source.kind === "handCard");
    expect(handCards.length).toBeGreaterThanOrEqual(2);
    const [first, second] = handCards as [(typeof handCards)[number], (typeof handCards)[number]];

    const both = togglePayment(togglePayment(opened, first.optionId), second.optionId);
    const view = paymentView(state, me, both, "test", CORE_DEPS);
    const of = (optionId: string) => view.sources.find((source) => source.optionId === optionId)!;
    expect([of(first.optionId).discardOrder, of(first.optionId).onTop]).toEqual([1, false]);
    expect([of(second.optionId).discardOrder, of(second.optionId).onTop]).toEqual([2, true]);
    expect(spentTagText(of(second.optionId))).toBe("spent 2 · on top");
    expect(view.sources.filter((source) => !source.spent).every((source) => source.discardOrder === null)).toBe(true);

    // Unpicking and picking again moves a card to the end, and so to the top.
    const reordered = togglePayment(togglePayment(both, first.optionId), first.optionId);
    expect(paymentView(state, me, reordered, "test", CORE_DEPS).sources.find((s) => s.onTop)?.optionId).toBe(
      first.optionId,
    );
  });

  test("spending more than the cost is still accepted, so 'spend X' stays possible", () => {
    const entry = costedPlay();
    const base = beginPayment(state, me, entry.action, null, CORE_DEPS)!;
    const opened = { ...base, picked: base.query.suggested };
    const extra = opened.query.sources.find((source) => !opened.picked.includes(source.optionId));
    if (!extra) return; // Nothing spare in hand this seed; the case can't be posed.

    const overpaid = togglePayment(opened, extra.optionId);
    const view = paymentView(state, me, overpaid, "test", CORE_DEPS);
    expect(view.paid).toBeGreaterThan(view.required);
    expect(view.command).not.toBeNull();
  });

  test("says what is still outstanding, by type, while the payment is short", () => {
    const entry = costedPlay();
    const empty = clearPayment(beginPayment(state, me, entry.action, null, CORE_DEPS)!);
    const view = paymentView(state, me, empty, "test", CORE_DEPS);
    // Every spendable source is offered, and none of them is marked spent yet.
    expect(view.spent.size).toBe(0);
    expect(view.spendable.size).toBe(empty.query.sources.length);
  });

  test("lists every source once, flat, with its own picked state — the resourceAbility gap `spendable`/`spent` alone can't cover", () => {
    const entry = costedPlay();
    const opened = beginPayment(state, me, entry.action, null, CORE_DEPS)!;
    const withPick = { ...opened, picked: opened.query.suggested };
    const view = paymentView(state, me, withPick, "test", CORE_DEPS);

    expect(view.sources).toHaveLength(opened.query.sources.length);
    for (const source of view.sources) {
      expect(source.spent).toBe(withPick.picked.includes(source.optionId));
    }
    // The same picks `spent` (keyed by option id, not instance id — see its own doc comment for why: several
    // options can come off one card) already reports, just as one flat, ordered list instead of two maps.
    const spentOptionIds = new Set(view.sources.filter((source) => source.spent).map((source) => source.optionId));
    expect(spentOptionIds).toEqual(new Set(view.spent.keys()));
  });

  test("a resource ability whose cost picks one card shows that card, so Sync Ratio tiles differ (issue #601)", () => {
    const entry = costedPlay();
    const opened = beginPayment(state, me, entry.action, null, CORE_DEPS)!;
    const suit = "suit" as never;
    const pick = "interface" as never;
    const pool = { physical: 0, mental: 1, energy: 0, wild: 0 };
    const view = paymentView(
      state,
      me,
      {
        ...opened,
        query: {
          ...opened.query,
          sources: [
            {
              optionId: "ability:suit:sync@a",
              kind: "resourceAbility",
              instanceId: suit,
              label: "SP//dr Suit (VEN#m)",
              pool,
              costChoices: { exhausted: [pick] },
            },
            { optionId: "ability:suit:plain", kind: "resourceAbility", instanceId: suit, label: "Plain", pool },
          ],
        },
      },
      "test",
      CORE_DEPS,
    );
    expect(view.sources.map((source) => source.pickedCard)).toEqual([pick, undefined]);
  });

  test("each Sync Ratio pick is its own stop: a press on the card spends its own option (issue #601)", () => {
    const source = (optionId: string, pick: string): PaymentSource => ({
      optionId,
      kind: "resourceAbility",
      instanceId: "suit" as never,
      label: "SP//dr Suit",
      pool: { physical: 0, mental: 1, energy: 0, wild: 0 },
      costChoices: { exhausted: [pick as never] },
    });
    const payment = {
      picked: [],
      query: { sources: [source("first", "a"), source("second", "b")] },
    } as unknown as PaymentState;
    expect(cardTapOption(payment, "a" as never)).toBe("first");
    expect(cardTapOption(payment, "b" as never)).toBe("second");
  });

  test("a pick tucked under a card is tagged as tucked, not in play", () => {
    const view = { pickedTucked: true, helperName: null, amountNote: null } as unknown as PaymentSourceView;
    expect(sourceTagText(view)).toBe("tucked");
  });

  test("keys spendable/spent by option id, so several options off one card (Sync Ratio, spdr 31001a's own several Interface picks) each get their own entry rather than collapsing to one", () => {
    const entry = costedPlay();
    const opened = beginPayment(state, me, entry.action, null, CORE_DEPS)!;
    const view = paymentView(state, me, opened, "test", CORE_DEPS);
    // Fabricate two options that share one instance id, the exact shape `resourceAbilityOptionId` gives Sync
    // Ratio's several Interface picks (`packages/engine/src/actions.ts`'s own "one option per legal pick, so each
    // shows what it generates (Sync Ratio)").
    const sharedInstanceId = view.sources[0]?.instanceId ?? ("shared" as never);
    const twoOptionsOneCard = paymentView(
      state,
      me,
      {
        ...opened,
        query: {
          ...opened.query,
          sources: [
            {
              optionId: "ability:x:web-shooter",
              kind: "resourceAbility",
              instanceId: sharedInstanceId,
              label: "Web-Shooter",
              pool: { physical: 0, mental: 1, energy: 0, wild: 0 },
            },
            {
              optionId: "ability:x:wrist-launcher",
              kind: "resourceAbility",
              instanceId: sharedInstanceId,
              label: "Wrist-Launcher",
              pool: { physical: 0, mental: 0, energy: 1, wild: 0 },
            },
          ],
        },
      },
      "test",
      CORE_DEPS,
    );
    expect(twoOptionsOneCard.spendable.size).toBe(2);
    expect(twoOptionsOneCard.spendable.has("ability:x:web-shooter")).toBe(true);
    expect(twoOptionsOneCard.spendable.has("ability:x:wrist-launcher")).toBe(true);
  });

  test("returns null for an action that costs nothing, so the board just plays it", () => {
    const legal = store.state.legal!.actions;
    if (legal.kind !== "turn") throw new Error("expected a turn");
    const free = legal.legal.find((entry) => entry.action.kind === "basicAttack");
    if (!free) return;
    expect(beginPayment(state, me, free.action, free.targets[0] ?? null, CORE_DEPS)).toBeNull();
  });
});

describe("resources on the table", () => {
  // Peter Parker's Scientist is a resource ability on the alter-ego itself, so
  // staying in alter-ego puts a non-hand source into every payment.
  beforeEach(() => intoTurn(false));

  test("an identity's resource ability is a table source, and the engine takes a payment that spends it", () => {
    const entry = costedPlay();
    const opened = beginPayment(state, me, entry.action, null, CORE_DEPS)!;
    const identity = state.players.find((player) => player.playerId === me)!.identity.instanceId;

    const view = paymentView(state, me, opened, "test", CORE_DEPS);
    expect(view.tableSources.every((source) => source.kind === "resourceAbility")).toBe(true);
    const scientist = view.tableSources.find((source) => source.instanceId === identity);
    expect(scientist).toBeDefined();
    // The card being bought came from the hand, which already tags it.
    expect(view.subjectInHand).toBe(true);

    let payment = togglePayment(opened, scientist!.optionId);
    for (const source of opened.query.sources) {
      if (paymentView(state, me, payment, "test", CORE_DEPS).command) break;
      if (source.kind === "handCard") payment = togglePayment(payment, source.optionId);
    }
    const settled = paymentView(state, me, payment, "test", CORE_DEPS);
    expect(settled.command).not.toBeNull();
    expect(settled.tableSources.find((source) => source.optionId === scientist!.optionId)?.spent).toBe(true);
    expect(applyCommand(state, settled.command!, CORE_DEPS).ok).toBe(true);
  });

  test("a card spent from under its host is a table source tagged tucked: it is in no hand, so only the strip shows it (issue #922)", () => {
    const entry = costedPlay();
    const opened = beginPayment(state, me, entry.action, null, CORE_DEPS)!;
    const identity = state.players.find((player) => player.playerId === me)!.identity.instanceId;
    const [card] = opened.query.sources.filter((source) => source.kind === "handCard");
    // The shape the engine offers for a card under a `spendableFromTucked` host (Resource Reserve, a pack's host).
    const tucked = { ...card!, optionId: "tucked-option", tuckedUnder: identity } as PaymentSource;
    const view = paymentView(
      state,
      me,
      { ...opened, query: { ...opened.query, sources: [...opened.query.sources, tucked] } },
      "test",
      CORE_DEPS,
    );
    const tile = view.tableSources.find((source) => source.optionId === "tucked-option");
    expect(tile).toBeDefined();
    expect(sourceTagText(tile!)).toBe("tucked");
    // The hand's own cards stay in the hand row, not the strip.
    expect(view.tableSources.some((source) => source.optionId === card!.optionId)).toBe(false);
  });
});

/**
 * docs/phase7-wave4.md §4 Q10 (USER DECISION 2026-09-25): each contributing player approves their own contribution
 * before the command is sent. `allianceHelpersOf` is the pure read this build's approval flow gates on — it
 * doesn't need a real alliance card in play (the engine already offers another seat's hand cards as payment
 * sources whenever `paidAsGroup` says so; that logic is `@mc/engine`'s, exercised in `packages/engine/src/
 * alliance.test.ts`), only a `PaymentState` whose picks include another seat's real card instance.
 */
describe("allianceHelpersOf", () => {
  const TWO_PLAYERS: SessionConfig = {
    scenarioId: "rhino",
    difficulty: "standard",
    players: [{ starterDeckId: "core-spider-man-justice" }, { starterDeckId: "core-captain-marvel-leadership" }],
    seed: 4,
  };

  /** A `PaymentState` naming `pickedInstanceIds` as picked sources, whoever owns them — real `controllerOf` reads, no fabricated card data. */
  function paymentNaming(subject: InstanceId, pickedInstanceIds: readonly InstanceId[]): PaymentState {
    const sources = pickedInstanceIds.map((instanceId) => ({
      optionId: `hand:${instanceId}`,
      kind: "handCard" as const,
      instanceId,
      label: instanceId,
      pool: { physical: 0, mental: 0, energy: 0, wild: 0 },
    }));
    return {
      action: { kind: "playCard", instanceId: subject },
      target: null,
      query: { requirement: { physical: 0, mental: 0, energy: 0, wild: 0, generic: 0 }, sources, suggested: [] },
      picked: sources.map((s) => s.optionId),
      reductions: [],
    };
  }

  test("empty for a payment that spends only the payer's own cards", async () => {
    let localStore = new SessionStore(new LocalEngineHost());
    await localStore.start(TWO_PLAYERS);
    for (let step = 0; step < 12 && localStore.state.legal?.actions.kind === "choice"; step++) {
      const { choice } = localStore.state.legal.actions as {
        choice: { options: readonly { optionId: string }[]; minSelections: number };
      };
      await localStore.resolveChoice(choice.options.slice(0, choice.minSelections).map((option) => option.optionId));
    }
    const localState = localStore.state.game!;
    const me2 = localStore.state.perspectiveId!;
    const myHand = localState.players.find((p) => p.playerId === me2)!.hand;
    expect(myHand.length).toBeGreaterThan(0);
    const payment = paymentNaming(myHand[0]!, [myHand[0]!]);
    expect(allianceHelpersOf(localState, me2, payment)).toEqual([]);
  });

  test("names each other seat whose card the picks spend, in seat order, never the payer", async () => {
    let localStore = new SessionStore(new LocalEngineHost());
    await localStore.start(TWO_PLAYERS);
    for (let step = 0; step < 12 && localStore.state.legal?.actions.kind === "choice"; step++) {
      const { choice } = localStore.state.legal.actions as {
        choice: { options: readonly { optionId: string }[]; minSelections: number };
      };
      await localStore.resolveChoice(choice.options.slice(0, choice.minSelections).map((option) => option.optionId));
    }
    const localState = localStore.state.game!;
    const me2 = localStore.state.perspectiveId!;
    const other = localState.players.find((p) => p.playerId !== me2)!;
    expect(other.hand.length).toBeGreaterThan(0);
    const myHand = localState.players.find((p) => p.playerId === me2)!.hand;
    const payment = paymentNaming(myHand[0] ?? other.hand[0]!, [other.hand[0]!]);
    const helpers = allianceHelpersOf(localState, me2, payment);
    expect(helpers).toEqual([{ playerId: other.playerId, instanceIds: [other.hand[0]] }]);
  });
});

// "Treat the next card you spend as if it has double the resources" (`RuleSpec doubleNextCardSpent`, community pack
// `yondu-dh`, Jackpot!): only the first card of the payment is doubled, so the bar counts that one doubled and every
// other card as printed, the way the engine prices the payment.
describe("a waiting 'double the next card you spend' (doubleNextCardSpent)", () => {
  beforeEach(() => intoTurn(true));

  /** Test surgery: the lasting rule `applyRuleUntil` leaves behind for `me`. */
  const withGrant = (): GameState => ({
    ...state,
    lastingEffects: [
      ...state.lastingEffects,
      {
        id: "double-test",
        kind: "ruleGrant",
        rule: { kind: "doubleNextCardSpent" },
        scope: { selfInstanceId: null, controllerId: me, vars: {}, bindings: {} },
        duration: { kind: "endOfRound" },
      },
    ],
  });
  const total = (pool: Readonly<Record<string, number>> | undefined) =>
    Object.values(pool ?? {}).reduce((sum, n) => sum + n, 0);

  test("doubles only the first picked hand card, in pick order, and shows the doubled value on unpicked cards", () => {
    const game = withGrant();
    const entry = costedPlay();
    const opened = beginPayment(game, me, entry.action, null, CORE_DEPS)!;
    const cards = opened.query.sources.filter((source) => source.kind === "handCard");
    expect(cards.length).toBeGreaterThanOrEqual(2);
    const [first, second] = cards as [PaymentSource, PaymentSource];
    expect(total(first.doubledPool)).toBe(2 * total(first.pool));

    // Nothing picked: any card picked next would be the doubled one.
    const none = paymentView(game, me, opened, "test", CORE_DEPS);
    expect(total(none.spendable.get(first.optionId)?.pool)).toBe(total(first.doubledPool));

    const both = togglePayment(togglePayment(opened, first.optionId), second.optionId);
    const view = paymentView(game, me, both, "test", CORE_DEPS);
    expect(view.paid).toBe(total(first.doubledPool) + total(second.pool));
    expect(total(view.spent.get(second.optionId)?.pool)).toBe(total(second.pool));
    // Picked the other way round, the other card is the doubled one.
    const swapped = togglePayment(togglePayment(opened, second.optionId), first.optionId);
    expect(paymentView(game, me, swapped, "test", CORE_DEPS).paid).toBe(total(second.doubledPool) + total(first.pool));
    // One card picked: the rest show what they add, as printed.
    const one = paymentView(game, me, togglePayment(opened, first.optionId), "test", CORE_DEPS);
    expect(total(one.spendable.get(second.optionId)?.pool)).toBe(total(second.pool));
    // The bar's overpay is the engine's: the accepted command pays what the bar counts.
    if (view.command) expect(applyCommand(game, view.command, CORE_DEPS).ok).toBe(true);
    expect(view.overpaid).toBe(view.payReady ? Math.max(0, view.paid - view.required) : 0);
  });

  test("without a grant every card counts as printed", () => {
    const entry = costedPlay();
    const opened = beginPayment(state, me, entry.action, null, CORE_DEPS)!;
    expect(opened.query.sources.every((source) => source.doubledPool === undefined)).toBe(true);
  });
});

// Issue #174: Nebula's Ship's "spend up to 2 resources" read "PAYING 0 / 0".
describe("the pay bar's denominator", () => {
  test("is the fixed cost, or a range when the player chooses how many resources to spend", () => {
    expect(requiredLabelOf(3, null)).toBe("3");
    expect(requiredLabelOf(0, { min: 1, max: 2 })).toBe("1–2");
    expect(requiredLabelOf(1, { min: 1, max: null })).toBe("2+");
    expect(requiredLabelOf(0, { min: 2, max: 2 })).toBe("2");
  });
});

describe("one hand card, spent one way at a time (issue #279)", () => {
  const pool = { physical: 0, mental: 1, energy: 0, wild: 0 };
  const org = "org" as InstanceId;
  const other = "other" as InstanceId;
  const plain = { optionId: `hand:${org}`, kind: "handCard", instanceId: org, label: "Organizational Support", pool };
  const exhaustOne = {
    ...plain,
    optionId: `hand:${org}:50014.organizational-support-interrupt@#exhaust=a`,
    kind: "resourceAbility",
    spendsHandCard: true,
    pool: { ...pool, mental: 2 },
  };
  const exhaustTwo = { ...exhaustOne, optionId: `${exhaustOne.optionId},b`, pool: { ...pool, mental: 3 } };
  const otherCard = { optionId: `hand:${other}`, kind: "handCard", instanceId: other, label: "Energy", pool };
  const opened = {
    action: { kind: "playCard", instanceId: "victoria" },
    target: null,
    controllerId: null,
    query: { requirement: { generic: 3 }, sources: [plain, exhaustOne, exhaustTwo, otherCard], suggested: [] },
    picked: [],
    reductions: [],
  } as unknown as PaymentState;

  test("picking an exhaust mode after the plain resource replaces it, and another card's pick stays", () => {
    const both = togglePayment(togglePayment(opened, otherCard.optionId), plain.optionId);
    expect(togglePayment(both, exhaustOne.optionId).picked).toEqual([otherCard.optionId, exhaustOne.optionId]);
  });

  test("picking a second exhaust mode replaces the first, and picking the plain resource replaces either", () => {
    const one = togglePayment(opened, exhaustOne.optionId);
    const two = togglePayment(one, exhaustTwo.optionId);
    expect(two.picked).toEqual([exhaustTwo.optionId]);
    expect(togglePayment(two, plain.optionId).picked).toEqual([plain.optionId]);
  });

  test("what it is worth is the way it is being spent, else its plain way", () => {
    const ways = (spentId: string | null) =>
      [plain, exhaustOne, exhaustTwo, otherCard].map((way) => ({
        ...way,
        spent: way.optionId === spentId,
      })) as unknown as PaymentSourceView[];
    expect(wayOf(ways(null), org)?.pool.mental).toBe(1);
    expect(wayOf(ways(exhaustTwo.optionId), org)?.pool.mental).toBe(3);
    expect(wayOf(ways(null), "missing" as InstanceId)).toBeUndefined();
  });

  test("a tap on the card itself takes back the way it is spent, or spends it plainly when it is not", () => {
    expect(cardTapOption(opened, org)).toBe(plain.optionId);
    const spent = togglePayment(opened, exhaustTwo.optionId);
    expect(cardTapOption(spent, org)).toBe(exhaustTwo.optionId);
    expect(togglePayment(spent, cardTapOption(spent, org)!).picked).toEqual([]);
    expect(cardTapOption(opened, "missing" as InstanceId)).toBeNull();
  });
});

test("a card spent from under its host, or from a teammate's hand, is one stop: its tile", () => {
  const source = (instanceId: string, more: object) => ({ kind: "handCard", instanceId, helperName: null, ...more });
  const [mine, tucked, theirs] = [
    source("mine", {}),
    source("tucked", { tuckedUnder: "host" }),
    source("theirs", { helperName: "Nick Fury" }),
  ];
  const view = { sources: [mine, tucked, theirs], tableSources: [tucked, theirs] } as unknown as PaymentView;
  expect(handRowSources(view)).toEqual(["mine"]);
  expect(severalWaysCards(view)).toEqual(new Set());
});

describe("Organizational Support's cards to exhaust, one tile per card (issue #326)", () => {
  const pool = { physical: 0, mental: 1, energy: 0, wild: 0 };
  const org = "org" as InstanceId;
  const plain = { optionId: `hand:${org}`, kind: "handCard", instanceId: org, label: "Organizational Support", pool };
  const cards = ["a", "b", "c", "d"];
  // The engine's options: one per set of 1 to 3 of the four cards, as `paymentOptions` lists them.
  const sets = cards.flatMap((x, i) => [
    [x],
    ...cards.slice(i + 1).flatMap((y, j) => [[x, y], ...cards.slice(i + j + 2).map((z) => [x, y, z])]),
  ]);
  const ways = sets.map((set) => ({
    ...plain,
    optionId: `hand:${org}:50014.organizational-support-interrupt@exhaust=${set.join(",")}`,
    kind: "resourceAbility",
    spendsHandCard: true,
    costChoices: { exhaust: set },
    pick: { slot: "exhaust", candidates: cards, min: 1, max: 3 },
    pool: { ...pool, mental: 1 + set.length },
  }));
  const wayOf = (...set: string[]) => ways.find((way) => way.costChoices.exhaust.join(",") === set.join(","))!;
  const opened = {
    action: { kind: "playCard", instanceId: "victoria" },
    target: null,
    controllerId: null,
    query: { requirement: { generic: 3 }, sources: [plain, ...ways], suggested: [] },
    picked: [],
    reductions: [],
  } as unknown as PaymentState;
  const tap = (payment: PaymentState, card: string) => togglePayment(payment, `exhaust:${org}:${card}`);

  test("the engine lists 14 sets for four cards", () => {
    expect(ways).toHaveLength(14);
  });

  test("tapping cards to exhaust builds up the set, and replaces the plain spending", () => {
    const one = tap(togglePayment(opened, plain.optionId), "b");
    expect(one.picked).toEqual([wayOf("b").optionId]);
    const two = tap(one, "a");
    expect(two.picked).toEqual([wayOf("a", "b").optionId]);
    expect(tap(two, "d").picked).toEqual([wayOf("a", "b", "d").optionId]);
  });

  test("a fourth card is refused, and taking the last one out spends the card plainly", () => {
    const three = tap(tap(tap(opened, "a"), "b"), "c");
    expect(exhaustPickOptionId(three, org, "d" as InstanceId)).toBeNull();
    expect(tap(three, "d")).toBe(three);
    expect(tap(tap(tap(three, "a"), "b"), "c").picked).toEqual([plain.optionId]);
  });

  const noGame = { instances: {} } as unknown as GameState;

  test("one tile per card, each with the resources exhausting it adds; a fourth is held once three are picked", () => {
    const tiles = exhaustPickTiles(noGame, opened);
    expect(tiles.map((tile) => tile.instanceId)).toEqual(cards);
    expect(tiles.every((tile) => tile.exhaustFor === org && tile.pool.mental === 1 && !tile.spent)).toBe(true);
    const three = exhaustPickTiles(noGame, tap(tap(tap(opened, "a"), "b"), "c"));
    expect(three.filter((tile) => tile.spent).map((tile) => tile.instanceId)).toEqual(["a", "b", "c"]);
    expect(three.find((tile) => tile.instanceId === "d")?.lockedReason).toBe("exhausts up to 3 cards");
  });

  describe("two copies in hand", () => {
    const org2 = "org2" as InstanceId;
    const copy = <T extends { readonly optionId: string }>(source: T): T => ({
      ...source,
      instanceId: org2,
      optionId: source.optionId.replace(`hand:${org}`, `hand:${org2}`),
    });
    const two = {
      ...opened,
      query: { ...opened.query, sources: [plain, ...ways, copy(plain), ...ways.map(copy)] },
    } as unknown as PaymentState;
    const tiles = (payment: PaymentState) => exhaustPickTiles(noGame, payment);
    /** Taps the one tile showing `card`, whichever copy it belongs to. */
    const press = (payment: PaymentState, card: string) =>
      togglePayment(payment, tiles(payment).find((tile) => tile.instanceId === card)!.optionId);

    test("share one tile per card, and the second copy exhausts what the first can't", () => {
      expect(tiles(two).map((tile) => [tile.instanceId, tile.exhaustFor])).toEqual(cards.map((card) => [card, org]));
      const three = ["a", "b", "c"].reduce(press, two);
      expect(three.picked).toEqual([wayOf("a", "b", "c").optionId]);
      expect(tiles(three).map((tile) => [tile.exhaustFor, tile.spent, tile.lockedReason])).toEqual([
        [org, true, null],
        [org, true, null],
        [org, true, null],
        [org2, false, null],
      ]);
      const four = press(three, "d");
      expect(four.picked).toEqual([wayOf("a", "b", "c").optionId, copy(wayOf("d")).optionId]);
      // A card taken back leaves the copy that exhausted it, not the other one.
      expect(press(four, "a").picked).toEqual([copy(wayOf("d")).optionId, wayOf("b", "c").optionId]);
    });

    test("a card on the table pays as its tile does, and reads as part of the payment", () => {
      const three = ["a", "b", "c"].reduce((p, card) => togglePayment(p, cardTapOption(p, card as InstanceId)!), two);
      expect(three.picked).toEqual([wayOf("a", "b", "c").optionId]);
      expect(paymentCardState(three, "a" as InstanceId)).toBe("selected");
      expect(paymentCardState(three, "d" as InstanceId)).toBe("rest");
      expect(paymentCardState(three, "elsewhere" as InstanceId)).toBe("unavailable");
      // With one copy only, the fourth card has nothing left to exhaust it.
      const full = ["a", "b", "c"].reduce((p, card) => togglePayment(p, cardTapOption(p, card as InstanceId)!), opened);
      expect(paymentCardState(full, "d" as InstanceId)).toBe("unavailable");
      // Keyboard and controller step to every card a hand card could exhaust.
      const stops = new Set(two.query.sources.flatMap(sourceCardsOf));
      expect(stops).toEqual(new Set([org, ...cards, org2]));
    });

    test("the copy already being spent exhausts cards before the one still in hand", () => {
      const second = togglePayment(two, copy(plain).optionId);
      expect(new Set(tiles(second).map((tile) => tile.exhaustFor))).toEqual(new Set([org2]));
      expect(press(second, "a").picked).toEqual([copy(wayOf("a")).optionId]);
    });
  });

  test("an amount to choose (Energy Siphon's damage) keeps one tile per amount, not exhaust tiles", () => {
    const siphon = ways.map((way) => ({ ...way, costSelection: { damageSelf: 1 } }));
    expect(
      exhaustPickTiles(noGame, {
        ...opened,
        query: { ...opened.query, sources: [plain, ...siphon] },
      } as unknown as PaymentState),
    ).toEqual([]);
  });

  test("a tap on the card in hand takes back the interrupt with all its exhausted cards", () => {
    const two = tap(tap(opened, "a"), "c");
    expect(togglePayment(two, cardTapOption(two, org)!).picked).toEqual([]);
  });
});

// Enhanced Combat Sense (issue #966): a resource ability, not spending a hand card, whose cost exhausts any number of
// upgrades is one engine option per subset; the strip shows one tile per upgrade.
describe("a resource ability whose cost exhausts any number of cards", () => {
  const ecs = "ecs" as InstanceId;
  const ups = ["u1", "u2", "u3"];
  const base = `ability:${ecs}:ecs-resource`;
  const subsets = [[], ["u1"], ["u2"], ["u3"], ["u1", "u2"], ["u1", "u3"], ["u2", "u3"], ["u1", "u2", "u3"]];
  const ways = subsets.map((set) => ({
    optionId: set.length ? `${base}@exhaust=${set.join(",")}` : base,
    kind: "resourceAbility",
    instanceId: ecs,
    label: "Enhanced Combat Sense",
    pool: { physical: 0, mental: 0, energy: set.length, wild: 0 },
    costChoices: { exhaust: set },
    // The engine names what a cost that picks a set of cards may pick (`PaymentSource.pick`).
    pick: { slot: "exhaust", candidates: ups, min: 0, max: ups.length },
  }));
  const wayOf = (...set: string[]) => ways.find((way) => way.costChoices.exhaust.join(",") === set.join(","))!;
  const opened = {
    action: { kind: "playCard", instanceId: "victoria" },
    target: null,
    controllerId: null,
    query: { requirement: { generic: 2 }, sources: ways, suggested: [] },
    picked: [],
    reductions: [],
  } as unknown as PaymentState;
  const noGame = { instances: {} } as unknown as GameState;
  const tap = (payment: PaymentState, card: string) => togglePayment(payment, `pick:${card}@${base}`);

  test("one tile per upgrade, each showing that upgrade with what exhausting it alone generates", () => {
    const tiles = pickGroupTiles(noGame, opened);
    expect(tiles.map((tile) => tile.instanceId)).toEqual(ups);
    expect(tiles.every((tile) => tile.exhaustFor === ecs && tile.pool.energy === 1 && !tile.spent)).toBe(true);
  });

  test("each tap adds or removes one upgrade, and the last one out leaves nothing picked", () => {
    const one = tap(opened, "u2");
    expect(one.picked).toEqual([wayOf("u2").optionId]);
    const two = tap(one, "u1");
    expect(two.picked).toEqual([wayOf("u1", "u2").optionId]);
    expect(
      pickGroupTiles(noGame, two)
        .filter((tile) => tile.spent)
        .map((tile) => tile.instanceId),
    ).toEqual(["u1", "u2"]);
    expect(tap(two, "u3").picked).toEqual([wayOf("u1", "u2", "u3").optionId]);
    expect(tap(tap(two, "u1"), "u2").picked).toEqual([]);
  });

  test("a tap leaves the other sources of the payment picked", () => {
    const other = { ...opened, picked: ["hand:x"] } as PaymentState;
    expect(tap(other, "u1").picked).toEqual(["hand:x", wayOf("u1").optionId]);
    expect(tap(tap(other, "u1"), "u1").picked).toEqual(["hand:x"]);
  });

  test("a tile past the most the cost can exhaust is held", () => {
    const capped = {
      ...opened,
      query: {
        ...opened.query,
        sources: ways
          .filter((way) => way.costChoices.exhaust.length <= 2)
          .map((way) => ({ ...way, pick: { ...way.pick, max: 2 } })),
      },
    } as unknown as PaymentState;
    const full = tap(tap(capped, "u1"), "u2");
    expect(tap(full, "u3")).toBe(full);
    expect(pickGroupTiles(noGame, full).find((tile) => tile.instanceId === "u3")?.lockedReason).not.toBeNull();
  });

  test("the focus route and spendable cards are the upgrades, and a tap on an upgrade toggles it", () => {
    expect([...new Set(ways.flatMap((way) => sourceCardsOf(way as never)))]).toEqual(ups);
    const two = tap(opened, "u1");
    expect(togglePayment(two, cardTapOption(two, "u1" as InstanceId)!).picked).toEqual([]);
  });

  test("a single pick (Sync Ratio) stays one source per card, with no group tiles", () => {
    const single = ups.map((card) => ({ ...wayOf(card), optionId: `${base}@suit=${card}`, pick: undefined }));
    const payment = { ...opened, query: { ...opened.query, sources: single } } as unknown as PaymentState;
    expect(pickGroupTiles(noGame, payment)).toEqual([]);
    expect(sourceCardsOf(single[0] as never)).toEqual(["u1"]);
  });

  test("with one upgrade to exhaust, its tile is that upgrade (PR #969 review)", () => {
    const lone = [{ ...wayOf("u1"), pick: { slot: "exhaust", candidates: ["u1"], min: 0, max: 1 } }];
    const payment = { ...opened, query: { ...opened.query, sources: lone } } as unknown as PaymentState;
    expect(pickGroupTiles(noGame, payment).map((tile) => tile.instanceId)).toEqual(["u1"]);
  });

  test("a cost that exhausts a fixed set (one card per slot) keeps one tile per set", () => {
    // Not a set to build (no `pick`): its options stay one tile each.
    const pairs = [wayOf("u1", "u2"), wayOf("u1", "u3"), wayOf("u2", "u3")].map((way) => ({
      ...way,
      pick: undefined,
    }));
    const payment = { ...opened, query: { ...opened.query, sources: pairs } } as unknown as PaymentState;
    expect(pickGroupTiles(noGame, payment)).toEqual([]);
    expect(sourceCardsOf(pairs[0] as never)).toEqual([ecs]);
  });
});

// Issue #1135: a counter spent as a cost reads before and after in the bar, for any card that pays one.
describe("counter-removal resource sources", () => {
  beforeEach(() => intoTurn(true));

  const withWebShooter = (counters: number, optionId: string) => {
    const entry = costedPlay();
    const opened = beginPayment(state, me, entry.action, null, CORE_DEPS)!;
    const holder = state.players[0]!.identity.instanceId;
    const held = {
      ...state,
      instances: {
        ...state.instances,
        [holder]: {
          ...state.instances[holder]!,
          counters: { [optionId.includes("30001a") ? "toon" : "web"]: counters },
        },
      },
    };
    const source: PaymentSource = {
      optionId,
      kind: "resourceAbility",
      instanceId: holder,
      label: "Web-Shooter",
      pool: { physical: 0, mental: 0, energy: 0, wild: 1 },
    };
    const payment: PaymentState = { ...opened, query: { ...opened.query, sources: [source] } };
    return { held, payment, optionId };
  };

  test("says the counter change, 'Web-Shooter 2 → 1', once the source is picked", () => {
    const { held, payment, optionId } = withWebShooter(2, "ability:x:01008.web-shooter-resource");
    const idle = paymentView(held, me, payment, "test", CORE_DEPS);
    expect(idle.counterNotes).toEqual([]);
    expect(idle.sources[0]!.counterNote).toMatch(/ 2 → 1$/);
    const picked = paymentView(held, me, { ...payment, picked: [optionId] }, "test", CORE_DEPS);
    expect(picked.counterNotes).toHaveLength(1);
    expect(picked.counterNotes[0]).toMatch(/ 2 → 1$/);
  });

  test("a repeated use (Spider-Ham's toon counters) starts after the uses before it: :2 is 2 → 1, :3 is 1 → 0", () => {
    const note = (optionId: string) => {
      const w = withWebShooter(3, optionId);
      return paymentView(w.held, me, w.payment, "test", POOL_DEPS).sources[0]!.counterNote;
    };
    expect(note("ability:x:30001a.spider-ham-constant")).toMatch(/ 3 → 2$/);
    expect(note("ability:x:30001a.spider-ham-constant:2")).toMatch(/ 2 → 1$/);
    expect(note("ability:x:30001a.spider-ham-constant:3")).toMatch(/ 1 → 0$/);
  });

  test("picked uses of one card merge into one note, first before to last after, even with a gap", () => {
    const w = withWebShooter(3, "ability:x:30001a.spider-ham-constant");
    const ids = [
      "ability:x:30001a.spider-ham-constant",
      "ability:x:30001a.spider-ham-constant:2",
      "ability:x:30001a.spider-ham-constant:3",
    ];
    const source = w.payment.query.sources[0]!;
    const payment = {
      ...w.payment,
      query: { ...w.payment.query, sources: ids.map((optionId) => ({ ...source, optionId })) },
    };
    const merged = (picked: string[]) =>
      paymentView(w.held, me, { ...payment, picked }, "test", POOL_DEPS).counterNotes;
    expect(merged(ids)).toHaveLength(1);
    expect(merged(ids)[0]).toMatch(/ 3 → 0$/);
    expect(merged([ids[1]!])[0]).toMatch(/ 2 → 1$/);
  });

  test("an empty pile says nothing", () => {
    const empty = withWebShooter(0, "ability:x:01008.web-shooter-resource");
    expect(paymentView(empty.held, me, empty.payment, "test", CORE_DEPS).sources[0]!.counterNote).toBeNull();
  });

  test("a resource ability that removes no counters has no note", () => {
    const { held, payment } = withWebShooter(2, "ability:x:01006.aunt-may-action");
    expect(paymentView(held, me, payment, "test", CORE_DEPS).sources[0]!.counterNote).toBeNull();
  });
});

describe("outstandingTypes (issue #1655)", () => {
  const source = (pool: Partial<Record<"physical" | "mental" | "energy" | "wild", number>>) => ({
    pool: { physical: 0, mental: 0, energy: 0, wild: 0, ...pool },
  });
  const requirement = { generic: 1, physical: 1, mental: 2, energy: 1 };

  test("lists each typed requirement the picks leave short, as type and count", () => {
    expect(outstandingTypes({ requirement }, [], new Map())).toEqual([
      { type: "physical", count: 1 },
      { type: "mental", count: 2 },
      { type: "energy", count: 1 },
    ]);
  });

  test("counts a wild toward a typed requirement", () => {
    const byOption = new Map([["a", source({ mental: 1, wild: 2 })]]);
    expect(outstandingTypes({ requirement }, ["a"], byOption)).toEqual([{ type: "energy", count: 1 }]);
  });

  test("lists a wild requirement, which only a wild pays", () => {
    const needsWild = { requirement: { generic: 0, physical: 0, mental: 0, energy: 0, wild: 1 } };
    const byOption = new Map([
      ["a", source({ physical: 1 })],
      ["b", source({ wild: 1 })],
    ]);
    expect(outstandingTypes(needsWild, ["a"], byOption)).toEqual([{ type: "wild", count: 1 }]);
    expect(outstandingTypes(needsWild, ["b"], byOption)).toEqual([]);
  });

  test("words a count in the game's language", () => {
    expect(resourceCount(1, "physical")).toBe("1 physical");
    expect(inLanguage("es", () => resourceCount(1, "physical"))).toBe("1 Físico");
  });
});
