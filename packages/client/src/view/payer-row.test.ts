import { describe, expect, it } from "vitest";
import type { PaymentSourceView } from "./payment-model.js";
import { fromHand, payerNote, payerOrder, payerRow, payerPage, payersBesideWords, payersOf } from "./payer-row.js";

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

describe("payerPage", () => {
  const hand = ["a", "b", "c", "d", "e"].map((id) => source(id, "handCard"));
  const sources = [source("peter", "resourceAbility"), source("aunt", "resourceAbility"), ...hand];
  const isPeter = (each: { instanceId: string }) => each.instanceId === "peter";
  const page = (columns: number, turn = 0, all = sources) => {
    const { shown, more } = payerPage(columns, all, isPeter, turn);
    return { ids: shown.map((each) => each.instanceId), more };
  };

  it("shows everything that fits, with no tile for more", () => {
    expect(page(7)).toEqual({ ids: ["peter", "aunt", "a", "b", "c", "d", "e"], more: 0 });
  });

  it("keeps the last place of a cut row for the count of the others, the hand's cards coming last", () => {
    expect(page(5)).toEqual({ ids: ["peter", "aunt", "a", "b"], more: 3 });
  });

  it("draws a cut row's every place on a short last page, so the tile for more stays where it is", () => {
    const last = payerPage(5, [...sources, source("f", "handCard")], isPeter, 2);
    expect(last.shown.map((each) => each.instanceId)).toEqual(["peter", "f"]);
    expect(last.places).toBe(5);
    expect(payerPage(5, sources.slice(0, 3), isPeter).places).toBe(3);
  });

  it("brings the others a page at a time, the identity on every one, and goes round", () => {
    expect(page(5, 1)).toEqual({ ids: ["peter", "c", "d", "e"], more: 3 });
    expect(page(5, 2)).toEqual(page(5, 0));
  });

  it.each([2, 3, 4, 6])("reaches every card in a row of %i", (columns) => {
    const seen = new Set(Array.from({ length: sources.length }, (_, turn) => page(columns, turn).ids).flat());
    expect(seen).toEqual(new Set(sources.map((each) => each.instanceId)));
    expect(page(columns).ids[0]).toBe("peter");
    for (let turn = 0; turn < sources.length; turn += 1) expect(page(columns, turn).ids.length).toBeLessThan(columns);
  });
});
