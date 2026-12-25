import type { HintGlyph, PictureSource } from "@mc/ui";

/**
 * What the Rewind page says to the scene: one `mc-rewind` event whose `detail` is a `RewindEvent` (the feature's own events share one
 * name, `packages/ui/ARCHITECTURE.md`; it is in `GUARDED_EVENTS`, `dom/dom-region.ts`). `rewind` retries the issue with a new shuffle (or
 * goes back to Campaign Setup), `same-hands` retries on the lost attempt's own deal, `edit-decks` opens the deck edit, `saga` and `back`
 * leave for the Saga, `retry` tries a failed load again.
 */
export const REWIND_EVENT = "mc-rewind";

export type RewindEvent = { readonly type: "rewind" | "same-hands" | "edit-decks" | "saga" | "back" | "retry" };

declare global {
  interface FeatureEvents {
    [REWIND_EVENT]: RewindEvent;
  }
}

/** A page-based box's last-read panel, cropped out of the page picture: the crop in the page's own pixels. */
export interface RewindPanelModel {
  readonly src: string;
  readonly retry?: string;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** The villain tearing through the page, right after a loss: its colour picture, and the page it comes through. */
export interface RewindTearModel {
  readonly villain: PictureSource;
  /** The last page read, else the box's cover; null for a blank page. */
  readonly page: PictureSource | null;
}

/** The photo torn from the log, with the villain's taunt over its torn edge. */
export interface RewindPhotoModel {
  /** The villain's own picture; null when the scenario has none and the last panel is shown. */
  readonly picture: PictureSource | null;
  /** The villain just tore through: it stays in colour while the page around it is grey. */
  readonly inColour?: boolean;
  readonly panel: RewindPanelModel | null;
  readonly taunt: string;
  /** Who says it, only for a page-based box; empty for the plain portrait. */
  readonly speaker: string;
  /** What the photo is, for a reader ("the villain, in grey"). */
  readonly name: string;
}

export interface RewindRowModel {
  readonly key: string;
  /** "KEPT", "REDO" or "GONE": the word is the meaning, the tone only its colour. */
  readonly label: string;
  readonly tone: "heal" | "cost" | "caution";
  readonly text: string;
}

export interface RewindButtonModel {
  readonly label: string;
  readonly glyph: HintGlyph | null;
}

export interface RewindSheetModel {
  readonly tag: string;
  readonly headline: string;
  readonly body: string;
  readonly rows: readonly RewindRowModel[];
  /** The one big button: Rewind, Back to Campaign Setup, or (a lost campaign) Back to the saga. */
  readonly primary: RewindButtonModel & { readonly stop: "rewind" | "saga" };
  readonly same: RewindButtonModel | null;
  readonly edit: RewindButtonModel | null;
  readonly shelve: RewindButtonModel | null;
}

export interface RewindPageModel {
  readonly phone: boolean;
  /** The box art faded across the page (unless the setting is off). */
  readonly art: PictureSource | null;
  readonly status: {
    readonly message: string;
    readonly busy: boolean;
    readonly retryLabel: string | null;
    readonly backLabel: string;
  } | null;
  readonly photo: RewindPhotoModel | null;
  readonly sheet: RewindSheetModel | null;
  /** Set right after the issue was lost; null when the page is only visited again. */
  readonly tear?: RewindTearModel | null;
  /** The app's Reduced motion setting: nothing on the page moves. */
  readonly reducedMotion?: boolean;
}
