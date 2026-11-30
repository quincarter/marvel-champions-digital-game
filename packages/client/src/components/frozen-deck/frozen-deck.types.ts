import type { HintGlyph, PictureSource } from "@mc/ui";

/**
 * What the Frozen deck page says to the scene: one `mc-frozen-deck` event whose `detail` is a `FrozenDeckEvent` (the feature's own
 * events share one name, `packages/ui/ARCHITECTURE.md`; it is in `GUARDED_EVENTS`, `dom/dom-region.ts`). `back` is the bar's Back,
 * `done` the big button (it leaves the same way), `market` THE MARKET button, `retry` the one button of a failed load.
 */
export const FROZEN_DECK_EVENT = "mc-frozen-deck";

export type FrozenDeckEvent = { readonly type: "back" | "done" | "market" | "retry" };

declare global {
  interface FeatureEvents {
    [FROZEN_DECK_EVENT]: FrozenDeckEvent;
  }
}

/** One line of the breakdown: how many cards, what they are, and whether they can still change. */
export interface FrozenBreakdownRowModel {
  readonly key: string;
  readonly count: number;
  readonly label: string;
  readonly sublabel: string;
  /** "LOCKED" or "OPEN": the words carry the meaning, the fill only the look. */
  readonly badge: string;
  readonly locked: boolean;
}

export interface FrozenBreakdownModel {
  /** "40 CARDS · 38 + 2 CAMPAIGN" */
  readonly header: string;
  readonly rows: readonly FrozenBreakdownRowModel[];
}

/** A campaign card still open to change. */
export interface FrozenOpenCardModel {
  readonly key: string;
  readonly name: string;
  readonly note: string;
  readonly citation: string;
}

/** The Market as one more row of the same list. */
export interface FrozenMarketRowModel {
  readonly open: boolean;
  readonly title: string;
  readonly hint: string | null;
}

export interface FrozenOpenModel {
  readonly heading: string;
  readonly cards: readonly FrozenOpenCardModel[];
  readonly market: FrozenMarketRowModel | null;
  readonly caption: string;
}

export interface FrozenActionModel {
  readonly label: string;
  readonly enabled: boolean;
  /** Why it cannot be pressed, as a tooltip. */
  readonly reason: string | null;
}

/** A wait or a failure that takes the place of the summary. */
export interface FrozenStatusModel {
  readonly message: string;
  readonly busy: boolean;
  readonly retryLabel: string | null;
}

export interface FrozenDeckPageModel {
  readonly phone: boolean;
  /** The two columns (breakdown and open list side by side). */
  readonly wide: boolean;
  readonly bar: {
    readonly backLabel: string;
    readonly backName: string;
    readonly title: string;
    readonly right: string;
    readonly backGlyph: HintGlyph | null;
  };
  /** The box art faded across the page (unless the setting is off). */
  readonly art: PictureSource | null;
  /** Non-null while loading or after a failure: nothing else is drawn. */
  readonly status: FrozenStatusModel | null;
  readonly banner: { readonly title: string; readonly reason: string } | null;
  readonly breakdown: FrozenBreakdownModel | null;
  readonly open: FrozenOpenModel | null;
  readonly market: FrozenActionModel | null;
  readonly done: { readonly label: string; readonly glyph: HintGlyph | null } | null;
}
