import type { HintGlyph, PictureSource } from "@mc/ui";

/**
 * What every Market element says to the scene: one `mc-market` event whose `detail` is a `MarketEvent`. A feature's own events share
 * one name (`packages/ui/ARCHITECTURE.md`), and that name is in `GUARDED_EVENTS` (`dom/dom-region.ts`).
 *
 * - `back`, `retry`: the top bar's Back; Retry after a failed compose.
 * - `toggle`: a shelf card, which adds it to the active seat's cart or takes it out (a card out of reach does nothing).
 * - `jump`: a price chip, which scrolls the stall to that tier. `affordable`: the "only what I can afford" filter.
 * - `receipt`: opens or closes the receipt sheet. `done`: "Done shopping", which checks the cart out.
 * - `inspect`: a hold on a shelf card (or the route's Inspect), with why it cannot be bought when it cannot.
 */
export const MARKET_EVENT = "mc-market";

export type MarketEvent =
  | { readonly type: "back" }
  | { readonly type: "retry" }
  | { readonly type: "toggle"; readonly cardId: string; readonly price: number }
  | { readonly type: "jump"; readonly price: number }
  | { readonly type: "affordable" }
  | { readonly type: "receipt"; readonly open: boolean }
  | { readonly type: "done" }
  | { readonly type: "inspect"; readonly cardId: string; readonly note: string };

declare global {
  interface FeatureEvents {
    [MARKET_EVENT]: MarketEvent;
  }
}

/** How the screen lays out: a phone, a phone held sideways, an upright tablet, or everything wider. */
export type MarketLayout = "phone" | "phoneLandscape" | "tabletPortrait" | "wide";

export interface MarketWalletModel {
  readonly name: string;
  /** Units when the visit began, and once everything bought and in the cart is paid for ("6 → 4U"). */
  readonly before: number;
  readonly after: number;
  readonly active: boolean;
  /** Less motion is asked for: a new balance shows at once instead of counting. */
  readonly still?: boolean;
}

export interface MarketChipModel {
  readonly price: number;
  readonly label: string;
  readonly stop: string;
  readonly enabled: boolean;
  /** The tier at the top of the list. */
  readonly active: boolean;
}

export interface MarketAffordModel {
  readonly label: string;
  readonly checked: boolean;
}

export interface MarketHeaderModel {
  readonly wallets: readonly MarketWalletModel[];
  readonly chips: readonly MarketChipModel[];
  readonly afford: MarketAffordModel;
  /** The chip row's lead: "PRICE" on a phone, "ON THE SHELF" elsewhere. */
  readonly lead: string;
  /** The line beside the chips on a wide screen. */
  readonly hint: string;
  readonly jumpLabel: string;
}

export type MarketCellState = "live" | "inCart" | "dim";

/** The legend over the focused shelf card while a pad or keyboard is in use: a key or pad glyph and its word each. */
export interface MarketLegendModel {
  readonly items: readonly { readonly glyph: HintGlyph; readonly text: string }[];
}

export interface MarketCellModel {
  readonly cardId: string;
  readonly stop: string;
  readonly picture: PictureSource | null;
  readonly price: number;
  /** "2U". */
  readonly priceLabel: string;
  readonly kind: string;
  readonly name: string;
  readonly detail: string;
  /** "In your cart", "Groot bought it", "Tier full (4)" or "Need 2": a word for a state, never a colour alone. */
  readonly tag: string | null;
  readonly state: MarketCellState;
}

export interface MarketTierModel {
  readonly price: number;
  /** "2 UNITS". */
  readonly heading: string;
  /** "4 CARDS". */
  readonly count: string;
  readonly cards: readonly MarketCellModel[];
}

export interface MarketStallModel {
  /** The legend the focused card shows; null with a touch or mouse only. */
  readonly legend: MarketLegendModel | null;
  readonly tiers: readonly MarketTierModel[];
  /** What the stall says with no tier ("Nothing on the shelf you can afford right now."); null with tiers. */
  readonly empty: string | null;
  /** The dashed end of the stall: "END OF THE STALL · 28 CARDS", and the carry-over line where no column has it. */
  readonly end: { readonly title: string; readonly note: string | null };
}

export interface MarketPromptModel {
  /** "THE MARKET · MC16 p. 5". */
  readonly citation: string;
  readonly text: string;
}

export interface MarketReceiptLineModel {
  readonly text: string;
  readonly amount: string;
  /** "(in cart)" on a line not yet bought; null for a bought one. */
  readonly inCart: string | null;
}

export interface MarketReceiptModel {
  readonly heading: string;
  readonly title: string;
  readonly none: string | null;
  readonly lines: readonly MarketReceiptLineModel[];
  readonly keptLabel: string;
  readonly kept: string;
}

export interface MarketNoteModel {
  readonly icon: string;
  readonly tone: "heal" | "cost";
  readonly title: string;
  readonly detail: string;
}

export interface MarketBarModel {
  /** "GROOT'S CART", or "CART" on a phone. */
  readonly cartLabel: string;
  /** "EMPTY" or "2 CARDS · 5U". */
  readonly summary: string;
  /** The upright tablet spells the cart out; null elsewhere. */
  readonly spelled: { readonly lines: string; readonly keptLabel: string; readonly kept: string } | null;
  readonly done: string;
  readonly receipt: string;
  readonly busy: boolean;
  readonly glyph: HintGlyph | null;
}

export interface MarketSheetModel {
  readonly label: string;
  readonly receipt: MarketReceiptModel;
  readonly close: string;
}

export interface MarketIssueStampModel {
  /** "Issue #2 · Won". */
  readonly label: string;
}
