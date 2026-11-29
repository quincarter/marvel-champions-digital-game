import type { HintGlyph, PictureSource } from "@mc/ui";

/**
 * What the Balanced prompt says to the scene: one `mc-balanced` event whose `detail` is a `BalancedEvent` (the feature's own events
 * share one name, `packages/ui/ARCHITECTURE.md`; it is in `GUARDED_EVENTS`, `dom/dom-region.ts`). `back` leaves for the Cover, `mode`
 * picks Play as normal or Rebalance, `toggle` flips one extra-challenge toggle, `credit` opens the write-up, `continue` goes to the Roster.
 */
export const BALANCED_EVENT = "mc-balanced";

export type BalancedEvent =
  | { readonly type: "back" | "credit" | "continue" }
  | { readonly type: "mode"; readonly balanced: boolean }
  | { readonly type: "toggle"; readonly id: string };

declare global {
  interface FeatureEvents {
    [BALANCED_EVENT]: BalancedEvent;
  }
}

/** One choice card (a mode, a toggle): a radio or a check, its words and what it says about its state. */
export interface BalancedOptionModel {
  /** The focus stop's key. */
  readonly stop: string;
  readonly kind: "radio" | "check";
  readonly title: string;
  readonly detail: string;
  readonly chosen: boolean;
  /** "✓ SELECTED", "ON" or "OFF": the words carry the state, the mark and the frame only echo it; empty for none. */
  readonly badge: string;
}

export interface BalancedPaneModel {
  readonly heading: string;
  readonly intro: string;
  readonly groupsHeading: string;
  readonly groups: readonly { readonly heading: string; readonly lines: readonly string[] }[];
  readonly footnote: string;
  /** Rebalance only: the extra-challenge toggles under the changes. */
  readonly toggles: {
    readonly heading: string;
    readonly note: string;
    readonly rows: readonly BalancedOptionModel[];
  } | null;
}

export interface BalancedPageModel {
  readonly phone: boolean;
  /** The side pane beside the choice (a tablet and wider); a phone stacks it below. */
  readonly split: boolean;
  /** The wide layout (1000 and up): a wider choice column. */
  readonly wide: boolean;
  readonly bar: {
    readonly backLabel: string;
    readonly backName: string;
    readonly title: string;
    readonly backGlyph: HintGlyph | null;
  };
  /** The box art faded across the page, and the same art over the pane's ground. */
  readonly art: PictureSource | null;
  readonly paneGround: string;
  readonly heading: string;
  readonly paragraphs: { readonly why: string; readonly unofficial: string; readonly cost: string };
  readonly modes: readonly [BalancedOptionModel, BalancedOptionModel];
  readonly credit: { readonly line: string; readonly link: string };
  readonly pane: BalancedPaneModel;
  readonly cta: { readonly label: string; readonly glyph: HintGlyph | null };
}
