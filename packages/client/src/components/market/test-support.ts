/** The Market element tests' helpers: the campaign ones, and the samples the elements draw. */
import type {
  MarketBarModel,
  MarketCellModel,
  MarketHeaderModel,
  MarketNoteModel,
  MarketPromptModel,
  MarketReceiptModel,
  MarketSheetModel,
  MarketStallModel,
  MarketWalletModel,
} from "./market.types.js";

export * from "../campaign/test-support.js";

export const wallet: MarketWalletModel = { name: "Groot", before: 6, after: 4, active: true };

export const chip = { price: 2, label: "2U", stop: "price:2", enabled: true, active: false };

export const cell: MarketCellModel = {
  cardId: "16150",
  stop: "cart:16150",
  picture: null,
  price: 1,
  priceLabel: "1U",
  kind: "EVENT · THWART",
  name: "Sneaky Plan",
  detail: "Hero Action (thwart): remove 2 threat.",
  tag: null,
  state: "live",
};

export const header: MarketHeaderModel = {
  wallets: [wallet, { name: "Rocket Raccoon", before: 3, after: 3, active: false }],
  chips: [chip, { ...chip, price: 3, label: "3U", stop: "price:3", enabled: false }],
  afford: { label: "Only what I can afford", checked: false },
  lead: "On the shelf",
  hint: "Wheel or drag to scroll",
  jumpLabel: "Jump to price",
};

export const stall: MarketStallModel = {
  legend: null,
  tiers: [
    { price: 1, heading: "1 UNIT", count: "2 CARDS", cards: [cell, { ...cell, cardId: "16151", stop: "cart:16151" }] },
    {
      price: 2,
      heading: "2 UNITS",
      count: "1 CARD",
      cards: [
        { ...cell, cardId: "16160", stop: "cart:16160", price: 2, priceLabel: "2U", state: "dim", tag: "Need 2" },
      ],
    },
  ],
  empty: null,
  end: { title: "END OF THE STALL · 3 CARDS", note: null },
};

export const prompt: MarketPromptModel = { citation: "The Market · MC16 p. 5", text: "Spend units to add a card." };

export const receipt: MarketReceiptModel = {
  heading: "This visit",
  title: "Receipt",
  none: null,
  lines: [
    { text: "Groot · Sneaky Plan", amount: "−1U", inCart: "(in cart)" },
    { text: "Rocket Raccoon · Big Gun", amount: "−3U", inCart: null },
  ],
  keptLabel: "Left over, kept for later",
  kept: "5U · 0U",
};

export const notes: readonly MarketNoteModel[] = [
  { icon: "✓", tone: "heal", title: "Units recorded", detail: "Already in your wallet." },
  { icon: "→", tone: "cost", title: "Unspent units carry over", detail: "Banked for next time." },
];

export const bar: MarketBarModel = {
  cartLabel: "GROOT'S CART",
  summary: "1 CARD · 1U",
  spelled: null,
  done: "Done shopping ▸",
  receipt: "Receipt",
  busy: false,
  glyph: null,
};

export const sheet: MarketSheetModel = { label: "This visit", receipt, close: "Close" };
