import type { InstanceId } from "@mc/engine";
import { describe, expect, it } from "vitest";
import { HAND_RISE, payFlanks, payingCards, paysOnTable, type PayRoom } from "./pay-on-table.js";
import type { PaymentSourceView } from "./payment-model.js";

const plain = {
  optionId: "a",
  instanceId: "i1" as InstanceId,
  spent: false,
  helperName: null,
  amountNote: null,
  lockedReason: null,
} as unknown as PaymentSourceView;

const room = (change: Partial<PayRoom> = {}): PayRoom => ({
  rectOf: () => ({ x: 10, y: 200, width: 60, height: 80 }),
  scrolls: () => false,
  top: 60,
  handRest: 520,
  handTop: 500,
  handRise: HAND_RISE,
  ...change,
});
const pays = (source: PaymentSourceView, change?: Partial<PayRoom>, others: PaymentSourceView[] = []) =>
  paysOnTable(source, [source, ...others], room(change));

describe("paysOnTable", () => {
  it("lets a plain card in play be pressed where it lies", () => {
    expect(pays(plain)).toBe(true);
    expect(pays({ ...plain, spent: true })).toBe(true);
  });

  it("keeps a card whose press needs words beside the hand", () => {
    const special: Partial<PaymentSourceView>[] = [
      { helperName: "She-Hulk" },
      { amountNote: "2 of 3" },
      { lockedReason: "Not yet" },
      { notFor: true },
      { exhaustFor: "i2" as InstanceId },
      { pickedCard: "i2" as InstanceId },
    ];
    for (const change of special) expect(pays({ ...plain, ...change }), JSON.stringify(change)).toBe(false);
    expect(pays(plain, {}, [{ ...plain, optionId: "b" }]), "two ways to pay").toBe(false);
  });

  it("does not move a card that can only overpay once it can be picked", () => {
    const only = { ...plain, overpayOnly: true } as PaymentSourceView;
    expect(pays({ ...only, lockedReason: "Only to overpay" })).toBe(false);
    expect(pays(only)).toBe(false);
  });

  it("needs a card in plain view, clear of the title bar and of the hand however far it rises", () => {
    const at = (y: number, width = 60) => ({ rectOf: () => ({ x: 10, y, width, height: 80 }) });
    expect(pays(plain, { rectOf: () => undefined })).toBe(false);
    expect(pays(plain, at(200, 30))).toBe(false);
    expect(pays(plain, at(40))).toBe(false);
    expect(pays(plain, { scrolls: () => true })).toBe(false);
    for (const y of [400, 404, 410, 440]) {
      const answers = [520, 500, 470, 441].map((handTop) => pays(plain, { ...at(y), handTop }));
      expect(new Set(answers).size, `one answer for the whole payment at ${y}`).toBe(1);
    }
    // A box with a row of its own under the words lifts the hand by that much more.
    for (const y of [330, 334, 350, 404, 440]) {
      const answers = [520, 448, 400, 370].map((handTop) =>
        pays(plain, { ...at(y), handTop, handRise: HAND_RISE + 72 }),
      );
      expect(new Set(answers).size, `one answer over a box with a row at ${y}`).toBe(1);
    }
    expect(pays(plain, at(410))).toBe(false);
  });
});

describe("payingCards", () => {
  it("gives a row the cards a press pays with, and leaves out one with two ways to pay or a teammate's", () => {
    const web = { ...plain, optionId: "web", instanceId: "i2" as InstanceId };
    const theirs = { ...plain, optionId: "theirs", instanceId: "i3" as InstanceId, helperName: "She-Hulk" };
    const cards = payingCards([plain, { ...plain, optionId: "b" }, web, theirs]);
    expect([...cards]).toEqual([["i2", web]]);
  });
});

describe("payFlanks", () => {
  const hand = { x: 204, y: 296, width: 288, height: 79 };
  const table = { x: 0, width: 667 };
  it("puts the words and the buttons at each side of the hand, where both have room", () => {
    expect(payFlanks(hand, table)).toEqual({
      words: { x: 0, y: 296, width: 204, height: 79 },
      buttons: { x: 492, y: 296, width: 175, height: 79 },
    });
    expect(payFlanks({ ...hand, x: 100 }, table)).toBeNull();
    expect(payFlanks(hand, { x: 0, width: 600 })).toBeNull();
  });

  it("keeps them on the table, clear of a guide on its left and a log on its right", () => {
    expect(payFlanks({ ...hand, x: 504 }, { x: 300, width: 667 })).toEqual({
      words: { x: 300, y: 296, width: 204, height: 79 },
      buttons: { x: 792, y: 296, width: 175, height: 79 },
    });
    expect(payFlanks({ ...hand, x: 404 }, { x: 300, width: 667 }), "no room by the guide").toBeNull();
  });

  it("starts them under the numbers of characters drawn as whole sides", () => {
    const { words, buttons } = payFlanks(hand, table, 317)!;
    expect([words.y, words.height, buttons.y, buttons.height]).toEqual([317, 58, 317, 58]);
    expect(payFlanks(hand, table, 360), "too low a strip for a button").toBeNull();
  });
});
