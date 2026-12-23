import { describe, expect, test } from "vitest";
import { CAMPAIGN_ACCEPT, type CampaignPendingChoice } from "@mc/engine";
import type { RoomDeck } from "@mc/sync-worker/room-protocol";
import { betweenKeyOf, type BetweenPendingEntry } from "./campaign-between.js";
import {
  validateBetweenAnswer,
  validateBetweenEdit,
  validateBetweenMark,
  type BetweenDeckJudge,
  type BetweenValidateContext,
} from "./campaign-between-validate.js";
import { choiceOf, recordOf } from "./campaign-between.fixtures.js";

const roomDeck = (hero: string): RoomDeck => ({
  name: "d",
  hero,
  heroName: hero,
  aspects: ["justice"],
  cards: [{ cardId: "c1", quantity: 2 }],
  mods: [],
});

const legal: BetweenDeckJudge = { deck: () => null, switched: () => null };

const ctxOf = (
  extra: Partial<BetweenValidateContext> = {},
  pending: BetweenPendingEntry[] = [],
): BetweenValidateContext => ({
  runId: "run1",
  record: recordOf([1, 2]),
  pending,
  lockedProposals: [],
  holders: [
    { seatNumber: 1, holder: "host", away: false },
    { seatNumber: 2, holder: "guest", away: false },
  ],
  hostId: "host",
  judge: legal,
  ...extra,
});

const base = (seat: string, extra: Record<string, unknown> = {}) => ({ runId: "run1", rev: 7, ref: 1, seat, ...extra });
const key = (choice: CampaignPendingChoice): string => betweenKeyOf(choice);

describe("validateBetweenAnswer", () => {
  const mine = choiceOf({ seatNumber: 2 });
  const ctx = ctxOf({}, [{ choice: mine }]);

  test("the holder's legal pick is accepted and returned as the engine's answer", () => {
    expect(validateBetweenAnswer(ctx, "guest", { ...base("h2"), key: key(mine), picked: ["a"] })).toMatchObject({
      ok: true,
      answer: { instructionId: "i1", slot: "s1", seatNumber: 2, picked: ["a"] },
    });
  });

  test("an old run id or revision is stale", () => {
    const msg = { key: key(mine), picked: ["a"] };
    expect(validateBetweenAnswer(ctx, "guest", { ...base("h2"), runId: "other", ...msg })).toMatchObject({
      refused: "stale",
    });
    expect(validateBetweenAnswer(ctx, "guest", { ...base("h2"), rev: 6, ...msg })).toMatchObject({ refused: "stale" });
  });

  test("another player's seat, or a seat that is not in the run, is not yours", () => {
    const msg = { key: key(mine), picked: ["a"] };
    expect(validateBetweenAnswer(ctx, "guest", { ...base("h1"), ...msg })).toMatchObject({ refused: "not-yours" });
    expect(validateBetweenAnswer(ctx, "intruder", { ...base("h2"), ...msg })).toMatchObject({ refused: "not-yours" });
    expect(validateBetweenAnswer(ctx, "guest", { ...base("h9"), ...msg })).toMatchObject({ refused: "not-yours" });
  });

  test("answering for a seat whose question is another seat's is not yours", () => {
    const theirs = choiceOf({ seatNumber: 1 });
    const both = ctxOf({}, [{ choice: theirs }]);
    expect(validateBetweenAnswer(both, "guest", { ...base("h2"), key: key(theirs), picked: ["a"] })).toMatchObject({
      refused: "not-yours",
    });
  });

  test("an unknown question is not offered; an answered one is stale", () => {
    expect(validateBetweenAnswer(ctx, "guest", { ...base("h2"), key: "nope", picked: [] })).toMatchObject({
      refused: "not-offered",
    });
    const done = ctxOf({}, [{ choice: mine, picked: ["a"] }]);
    expect(validateBetweenAnswer(done, "guest", { ...base("h2"), key: key(mine), picked: ["b"] })).toMatchObject({
      refused: "stale",
    });
  });

  test("an exclusive question waits for the earlier seats", () => {
    const first = choiceOf({ seatNumber: 1, exclusive: true });
    const second = choiceOf({ seatNumber: 2, exclusive: true });
    const waiting = ctxOf({}, [{ choice: first }, { choice: second }]);
    expect(validateBetweenAnswer(waiting, "guest", { ...base("h2"), key: key(second), picked: ["a"] })).toMatchObject({
      refused: "not-offered",
    });
  });

  test("a pick that is not offered, repeated, too many or too few is illegal", () => {
    const pick = (picked: string[]) => validateBetweenAnswer(ctx, "guest", { ...base("h2"), key: key(mine), picked });
    expect(pick(["zzz"])).toMatchObject({ refused: "illegal" });
    expect(pick(["a", "b"])).toMatchObject({ refused: "illegal" });
    expect(pick([])).toMatchObject({ refused: "illegal" });
    const two = choiceOf({ seatNumber: 2, count: 2, minSelections: 2, maxSelections: 2, options: ["a", "b", "c"] });
    const dup = validateBetweenAnswer(ctxOf({}, [{ choice: two }]), "guest", {
      ...base("h2"),
      key: key(two),
      picked: ["a", "a"],
    });
    expect(dup).toMatchObject({ refused: "illegal" });
  });

  test("an optional question may be declined; a random one accepts the token", () => {
    const optional = choiceOf({ seatNumber: 2, optional: true, minSelections: 0 });
    expect(
      validateBetweenAnswer(ctxOf({}, [{ choice: optional }]), "guest", {
        ...base("h2"),
        key: key(optional),
        picked: [],
      }),
    ).toMatchObject({ ok: true });
    const random = choiceOf({
      seatNumber: 2,
      optional: true,
      minSelections: 0,
      random: true,
      options: [CAMPAIGN_ACCEPT],
    });
    expect(
      validateBetweenAnswer(ctxOf({}, [{ choice: random }]), "guest", {
        ...base("h2"),
        key: key(random),
        picked: [CAMPAIGN_ACCEPT],
      }),
    ).toMatchObject({ ok: true });
  });

  test("a group question is the host's: a guest cannot answer it", () => {
    const group = choiceOf({ chooser: "group", seatNumber: null });
    expect(
      validateBetweenAnswer(ctxOf({}, [{ choice: group }]), "guest", { ...base("h2"), key: key(group), picked: ["a"] }),
    ).toMatchObject({ refused: "not-yours" });
  });

  test("a first-player question is answered by the first player's holder until it locks", () => {
    const first = choiceOf({ chooser: "firstPlayer", seatNumber: null });
    const open = ctxOf({ firstPlayerSeat: 2 }, [{ choice: first }]);
    const msg = (seat: string) => ({ ...base(seat), key: key(first), picked: ["a"] });
    expect(validateBetweenAnswer(open, "guest", msg("h2"))).toMatchObject({ ok: true });
    expect(validateBetweenAnswer(open, "host", msg("h1"))).toMatchObject({ refused: "not-yours" });
    const locked = ctxOf({ firstPlayerSeat: 2, lockedProposals: [key(first)] }, [{ choice: first }]);
    expect(validateBetweenAnswer(locked, "guest", msg("h2"))).toMatchObject({ refused: "stale" });
  });

  test("the host answers for an away seat but not for a present one", () => {
    const away = ctxOf(
      {
        holders: [
          { seatNumber: 1, holder: "host", away: false },
          { seatNumber: 2, holder: "guest", away: true },
        ],
      },
      [{ choice: mine }],
    );
    expect(validateBetweenAnswer(away, "host", { ...base("h2"), key: key(mine), picked: ["a"] })).toMatchObject({
      ok: true,
    });
    expect(validateBetweenAnswer(ctx, "host", { ...base("h2"), key: key(mine), picked: ["a"] })).toMatchObject({
      refused: "not-yours",
    });
  });
});

describe("validateBetweenEdit: a guest's deck builder lifts (issue #1443 §1)", () => {
  const lifts = { on: { "x.pack.card": ["teamUp"] }, off: { "01010": ["identityTrait"] } };
  const seen: unknown[] = [];
  const judge: BetweenDeckJudge = {
    deck: (_seat, _deck, given) => (seen.push(given), null),
    switched: () => null,
    // A pack could grant the lift on its own card only.
    clampLifts: (claimed) => (claimed?.on ? { on: claimed.on } : undefined),
  };

  test("the host judges the deck under the accepted lifts and records them with the edit", () => {
    seen.length = 0;
    const verdict = validateBetweenEdit(ctxOf({ judge }), "guest", {
      ...base("h2"),
      edit: "deck",
      payload: { ...roomDeck("hero2"), deckLifts: lifts } as never,
    });
    expect(verdict).toMatchObject({ ok: true, apply: { kind: "deck", deckLifts: { on: lifts.on } } });
    expect(seen).toEqual([{ on: lifts.on }]);
  });

  test("an older client sends none: the deck is judged without lifts and the seat records {}", () => {
    seen.length = 0;
    const verdict = validateBetweenEdit(ctxOf({ judge }), "guest", {
      ...base("h2"),
      edit: "deck",
      payload: roomDeck("hero2"),
    });
    expect(verdict).toMatchObject({ ok: true, apply: { deckLifts: {} } });
    expect(seen).toEqual([undefined]);
  });

  test("the deck the guest took it from goes with the edit, and none when it names no id (issue #1655)", () => {
    const ask = (payload: unknown) =>
      validateBetweenEdit(ctxOf({ judge }), "guest", { ...base("h2"), edit: "deck", payload: payload as never });
    const sent = ask({ ...roomDeck("hero2"), deckId: "deck-9" });
    expect(sent.ok && "source" in sent.apply && sent.apply.source).toEqual({ deckId: "deck-9", deckName: "d" });
    const covered = validateBetweenEdit(
      ctxOf({ judge, holders: [{ seatNumber: 2, holder: "guest", away: true }] }),
      "host",
      { ...base("h2"), edit: "deck", payload: { ...roomDeck("hero2"), deckId: "deck-9" } as never },
    );
    expect(covered).toMatchObject({ apply: { source: { deckId: "deck-9", fromHost: true } } });
    expect(ask(roomDeck("hero2"))).toMatchObject({ apply: { source: null } });
    expect(ask({ ...roomDeck("hero2"), deckId: 7 })).toMatchObject({ apply: { source: null } });
  });

  test("malformed lifts refuse the edit", () => {
    const verdict = validateBetweenEdit(ctxOf({ judge }), "guest", {
      ...base("h2"),
      edit: "deck",
      payload: { ...roomDeck("hero2"), deckLifts: { on: { c: ["bogus"] } } } as never,
    });
    expect(verdict).toMatchObject({ ok: false, refused: "illegal" });
  });
});

describe("validateBetweenEdit", () => {
  const withOffer = () => {
    const record = recordOf([1, 2]);
    const seats = record.seats as unknown as Record<string, unknown>[];
    seats[1]!.heroSwitchOffers = [{ identityCardId: "namor" }];
    seats[1]!.grants = [
      { cardId: "r1", permanence: "campaign", optional: true },
      { cardId: "r2", permanence: "campaign" },
    ];
    return record;
  };

  test("a legal deck of the seat's own hero applies", () => {
    const verdict = validateBetweenEdit(ctxOf(), "guest", { ...base("h2"), edit: "deck", payload: roomDeck("hero2") });
    expect(verdict).toMatchObject({ ok: true, apply: { kind: "deck", seatNumber: 2 } });
    if (verdict.ok && verdict.apply.kind === "deck") {
      expect(verdict.apply.deck.cards).toEqual([{ cardId: "c1", quantity: 2 }]);
    }
  });

  test("a deck of another hero is illegal, and the campaign's own judge can refuse a deck", () => {
    expect(
      validateBetweenEdit(ctxOf(), "guest", { ...base("h2"), edit: "deck", payload: roomDeck("hero1") }),
    ).toMatchObject({
      refused: "illegal",
    });
    const strict = ctxOf({ judge: { deck: () => "Too few cards.", switched: () => null } });
    expect(validateBetweenEdit(strict, "guest", { ...base("h2"), edit: "deck", payload: roomDeck("hero2") })).toEqual({
      ok: false,
      refused: "illegal",
      reason: "Too few cards.",
    });
  });

  test("nothing is edited while an issue is composed", () => {
    const composed = ctxOf({ record: recordOf([1, 2], { attempt: { nodeId: "n" } }) });
    expect(
      validateBetweenEdit(composed, "guest", { ...base("h2"), edit: "deck", payload: roomDeck("hero2") }),
    ).toMatchObject({
      refused: "illegal",
    });
  });

  test("edits are the holder's: another seat is not yours, a stale revision is stale", () => {
    expect(
      validateBetweenEdit(ctxOf(), "guest", { ...base("h1"), edit: "deck", payload: roomDeck("hero1") }),
    ).toMatchObject({
      refused: "not-yours",
    });
    expect(
      validateBetweenEdit(ctxOf(), "guest", { ...base("h2", { rev: 1 }), edit: "deck", payload: roomDeck("hero2") }),
    ).toMatchObject({ refused: "stale" });
  });

  test("a reward toggle needs an optional grant of the seat", () => {
    const ctx = ctxOf({ record: withOffer() });
    const toggle = (cardId: string) =>
      validateBetweenEdit(ctx, "guest", { ...base("h2"), edit: "reward", payload: { cardId, included: false } });
    expect(toggle("r1")).toMatchObject({ ok: true, apply: { kind: "reward", cardId: "r1", included: false } });
    expect(toggle("r2")).toMatchObject({ refused: "not-offered" });
    expect(toggle("zz")).toMatchObject({ refused: "not-offered" });
  });

  test("a hero switch needs an open offer for that hero and a legal deck", () => {
    const ctx = ctxOf({ record: withOffer() });
    const ask = (hero: string, c = ctx) =>
      validateBetweenEdit(c, "guest", { ...base("h2"), edit: "switch", payload: roomDeck(hero) });
    expect(ask("namor")).toMatchObject({ ok: true, apply: { kind: "switch", seatNumber: 2 } });
    expect(ask("hulk")).toMatchObject({ refused: "not-offered" });
    // Seat 1 has no offers at all.
    expect(
      validateBetweenEdit(ctx, "host", { ...base("h1"), edit: "switch", payload: roomDeck("namor") }),
    ).toMatchObject({ refused: "not-offered" });
    const strict = ctxOf({ record: withOffer(), judge: { deck: () => null, switched: () => "Not a legal deck." } });
    expect(ask("namor", strict)).toMatchObject({ refused: "illegal", reason: "Not a legal deck." });
  });

  test("a freeze opt-in only where the box offers it", () => {
    expect(validateBetweenEdit(ctxOf(), "guest", { ...base("h2"), edit: "freeze" })).toMatchObject({
      refused: "not-offered",
    });
    const sm = ctxOf({ record: recordOf([1, 2], { campaignId: "sm" }) });
    expect(validateBetweenEdit(sm, "guest", { ...base("h2"), edit: "freeze" })).toMatchObject({
      ok: true,
      apply: { kind: "freeze", seatNumber: 2 },
    });
  });
});

describe("validateBetweenMark", () => {
  const group = choiceOf({ chooser: "group", seatNumber: null });
  const ctx = ctxOf({}, [{ choice: group }, { choice: choiceOf({ seatNumber: 2, slot: "own" }) }]);
  const mark = (c: BetweenValidateContext, proposalKey: string, seat = "h2", m: "fine" | "wait" = "wait") =>
    validateBetweenMark(c, "guest", { ...base(seat), proposalKey, mark: m });

  test("a holder marks an open proposal for its own seat", () => {
    expect(mark(ctx, key(group))).toEqual({ ok: true, seatNumber: 2 });
  });

  test("a locked proposal is stale, a non-proposal is not offered, another seat is not yours", () => {
    expect(mark(ctxOf({ lockedProposals: [key(group)] }, [{ choice: group }]), key(group))).toMatchObject({
      refused: "stale",
    });
    expect(mark(ctx, "nope")).toMatchObject({ refused: "not-offered" });
    expect(mark(ctx, betweenKeyOf(choiceOf({ seatNumber: 2, slot: "own" })))).toMatchObject({ refused: "not-offered" });
    expect(mark(ctx, key(group), "h1")).toMatchObject({ refused: "not-yours" });
  });

  test("a mark other than fine or wait is illegal", () => {
    expect(mark(ctx, key(group), "h2", "maybe" as never)).toMatchObject({ refused: "illegal" });
  });
});

describe("exclusive picks", () => {
  const first = choiceOf({ seatNumber: 1, exclusive: true });
  const second = choiceOf({ seatNumber: 2, exclusive: true });
  test("a pick another seat already holds is illegal", () => {
    const ctx = ctxOf({}, [{ choice: first, picked: ["a"] }, { choice: second }]);
    expect(validateBetweenAnswer(ctx, "guest", { ...base("h2"), key: key(second), picked: ["a"] })).toMatchObject({
      refused: "illegal",
    });
    expect(validateBetweenAnswer(ctx, "guest", { ...base("h2"), key: key(second), picked: ["b"] })).toMatchObject({
      ok: true,
    });
  });
});

describe("malformed guest JSON", () => {
  const mine = choiceOf({ seatNumber: 2 });
  const ctx = ctxOf({ record: recordOf([1, 2], { campaignId: "sm" }) }, [{ choice: mine }]);
  const send = (extra: Record<string, unknown>) => ({ ...base("h2"), ...extra }) as never;

  test("answers with the wrong shapes are illegal and never throw", () => {
    for (const picked of [5, "ab", null, [1], { 0: "a" }]) {
      expect(validateBetweenAnswer(ctx, "guest", send({ key: key(mine), picked }))).toMatchObject({
        refused: "illegal",
      });
    }
    expect(validateBetweenAnswer(ctx, "guest", send({ key: 3, picked: [] }))).toMatchObject({ refused: "illegal" });
    expect(validateBetweenAnswer(ctx, "guest", null as never)).toMatchObject({ refused: "illegal" });
  });

  test("decks, switches and rewards with the wrong shapes are illegal", () => {
    const bad = [
      { hero: "hero2" },
      null,
      "x",
      { hero: "hero2", aspects: [], cards: [{ cardId: 1, quantity: 1 }] },
      {
        hero: "hero2",
        aspects: "justice",
        cards: [],
      },
    ];
    for (const payload of bad) {
      expect(validateBetweenEdit(ctx, "guest", send({ edit: "deck", payload }))).toMatchObject({ refused: "illegal" });
      expect(validateBetweenEdit(ctx, "guest", send({ edit: "switch", payload }))).toMatchObject({
        refused: "illegal",
      });
    }
    for (const payload of [null, {}, { cardId: "r1" }, { cardId: 1, included: true }, "r1"]) {
      expect(validateBetweenEdit(ctx, "guest", send({ edit: "reward", payload }))).toMatchObject({
        refused: "illegal",
      });
    }
    expect(validateBetweenEdit(ctx, "guest", send({ edit: "nonsense" }))).toMatchObject({ refused: "illegal" });
  });

  test("a mark with a non-string key is illegal", () => {
    expect(validateBetweenMark(ctx, "guest", send({ proposalKey: 4, mark: "fine" }))).toMatchObject({
      refused: "illegal",
    });
  });
});

describe("deck freeze eligibility", () => {
  test("an opted-in seat is stale; a seat the offline rule would not freeze is not offered", () => {
    const record = recordOf([1, 2], { campaignId: "sm", deckFreezeOptIns: [2] });
    const msg = { ...base("h2"), edit: "freeze" } as never;
    expect(validateBetweenEdit(ctxOf({ record }), "guest", msg)).toMatchObject({ refused: "stale" });
    const fresh = ctxOf({ record: recordOf([1, 2], { campaignId: "sm" }), freezeEligible: () => false });
    expect(validateBetweenEdit(fresh, "guest", msg)).toMatchObject({ refused: "not-offered" });
    const eligible = ctxOf({ record: recordOf([1, 2], { campaignId: "sm" }), freezeEligible: () => true });
    expect(validateBetweenEdit(eligible, "guest", msg)).toMatchObject({ ok: true });
  });
});
