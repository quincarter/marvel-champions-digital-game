import { describe, expect, it } from "vitest";
import type { PaymentSourceView } from "./payment-model.js";
import { fromHand, payerNote, payerOrder, payerRow, payersBesideWords, payersInRow, payersOf } from "./payer-row.js";

const source = (instanceId: string, kind: "handCard" | "resourceAbility") => ({ instanceId, kind });

const pool = { physical: 0, mental: 0, energy: 0, wild: 0 };
const view = (instanceId: string, more: object = {}) =>
  ({
    optionId: `hand:${instanceId}`,
    kind: "handCard",
    instanceId,
    label: instanceId,
    pool,
    spent: false,
    helperName: null,
    amountNote: null,
    ...more,
  }) as unknown as PaymentSourceView;
/** One option for each set of `cards` an ability on `id` may exhaust, as the engine lists them. */
const sets = (id: string, cards: readonly string[], more: object = {}) =>
  cards
    .reduce<string[][]>((all, card) => [...all, ...all.map((set) => [...set, card])], [[]])
    .map((set) => view(id, { optionId: `ability:${id}@exhaust=${set.join(",")}`, kind: "resourceAbility", ...more }));
const tile = (optionId: string, instanceId: string, exhaustFor: string) =>
  view(instanceId, { optionId, kind: "resourceAbility", exhaustFor, amountNote: "exhaust" });

describe("payersOf", () => {
  const ids = (payers: readonly PaymentSourceView[]) => payers.map((each) => each.optionId);

  it("has one card for each upgrade Enhanced Combat Sense may exhaust, not one for each set of them", () => {
    const tiles = ["u1", "u2", "u3"].map((card) => tile(`pick:${card}@ability:ecs`, card, "ecs"));
    const sources = [view("a"), ...sets("ecs", ["u1", "u2", "u3"])];
    expect(sources).toHaveLength(9);
    expect(ids(payersOf({ sources, tableSources: tiles }))).toEqual([...ids(tiles), "hand:a"]);
  });

  it("has Organizational Support once, spent with what its picked way gives, beside the cards it may exhaust", () => {
    const tiles = ["a", "b", "c", "d"].map((card) => tile(`exhaust:org:${card}`, card, "org"));
    const ways = sets("org", ["a", "b", "c", "d"], { spendsHandCard: true });
    ways[3] = { ...ways[3]!, spent: true, pool: { ...pool, mental: 3 } };
    const payers = payersOf({ sources: [view("org"), ...ways], tableSources: tiles });
    expect(ids(payers)).toEqual([...ids(tiles), "hand:org"]);
    expect(payers.at(-1)).toMatchObject({ kind: "handCard", spent: true, pool: { mental: 3 } });
  });

  it("keeps a resource that cannot pay for this card, which is no source at all", () => {
    const barred = view("finesse", { optionId: "notFor:finesse", kind: "resourceAbility", notFor: true });
    expect(ids(payersOf({ sources: [view("a")], tableSources: [barred] }))).toEqual(["notFor:finesse", "hand:a"]);
  });

  it("has a helper's card once, and not as a card of the hand", () => {
    const theirs = view("theirs", { helperName: "Nick Fury" });
    const payers = payersOf({ sources: [view("a"), theirs], tableSources: [theirs] });
    expect(ids(payers)).toEqual(["hand:theirs", "hand:a"]);
    expect(payers.map(fromHand)).toEqual([false, true]);
    expect(fromHand(view("tucked", { tuckedUnder: "host" })), "nor one under its host").toBe(false);
  });
});

describe("payerNote", () => {
  it("says whose card it is, or the amount it takes, and nothing on a plain one", () => {
    expect(payerNote(view("theirs", { helperName: "Nick Fury" }))).toBe("Nick Fury");
    const amounts = [1, 2].map((n) => payerNote(view("siphon", { amountNote: `take ${n} damage` })));
    expect(amounts).toEqual(["take 1 damage", "take 2 damage"]);
    expect(payerNote(view("a"))).toBeNull();
  });
});

describe("payerOrder", () => {
  it("puts the identity first, then cards in play, then the hand, each in the engine's order", () => {
    const sources = [
      source("a", "handCard"),
      source("aunt", "resourceAbility"),
      source("peter", "resourceAbility"),
      source("b", "handCard"),
    ];
    const order = payerOrder(sources, (each) => each.instanceId === "peter").map((each) => each.instanceId);
    expect(order).toEqual(["peter", "aunt", "a", "b"]);
  });
});

describe("payerRow", () => {
  it.each([
    [396, 1],
    [396, 7],
    [376, 12],
    [200, 9],
  ])("keeps %i px of %i cards inside the width, none under a finger's width or over another", (width, count) => {
    const { slots, height } = payerRow(width, count);
    expect(slots).toHaveLength(count);
    for (const [index, slot] of slots.entries()) {
      expect(slot.width).toBeGreaterThanOrEqual(44);
      expect(slot.x + slot.width).toBeLessThanOrEqual(width);
      expect(slot.y + slot.height).toBeLessThanOrEqual(height);
      for (const other of slots.slice(index + 1))
        expect(other.y >= slot.y + slot.height || other.x >= slot.x + slot.width).toBe(true);
    }
  });

  it("takes no room with nothing to pay with", () => {
    expect(payerRow(396, 0)).toEqual({ height: 0, slots: [] });
  });
});

describe("the cards beside a low box's words", () => {
  it("always leaves room for one, the identity, and for more only in a wider box", () => {
    expect(payersBesideWords(140)).toBe(1);
    expect(payersBesideWords(240)).toBe(2);
  });
});

describe("payersInRow", () => {
  const sources = [
    source("peter", "resourceAbility"),
    ...["a", "b", "c", "d", "e"].map((id) => source(id, "handCard")),
  ];

  it("shows everything that fits on one line", () => {
    expect(payersInRow(320, sources)).toEqual(sources);
  });

  it("leaves the hand's cards out rather than take a second line", () => {
    expect(payersInRow(260, sources).map((each) => each.instanceId)).toEqual(["peter"]);
  });

  it("keeps to one line however many lie in play", () => {
    const many = Array.from({ length: 9 }, (_, index) => source(`u${index}`, "resourceAbility"));
    const shown = payersInRow(260, many);
    expect(shown).toEqual(many.slice(0, 5));
    expect(payerRow(260, shown.length).height).toBe(payerRow(260, 1).height);
  });

  it("keeps a helper's card when the hand's own are left out", () => {
    const theirs = { ...source("theirs", "handCard"), helperName: "Nick Fury" };
    expect(payersInRow(260, [...sources, theirs]).map((each) => each.instanceId)).toEqual(["peter", "theirs"]);
  });
});
