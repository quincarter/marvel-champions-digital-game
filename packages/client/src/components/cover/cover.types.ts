import type { HintGlyph, PictureSource } from "@mc/ui";
import type { PipState } from "../campaign/mc-campaign-pips/mc-campaign-pips.types.js";

/**
 * What every Cover element says to the scene: one `mc-cover` event whose `detail` is a `CoverEvent`. A feature's own events share
 * one name (`packages/ui/ARCHITECTURE.md`), and that name is in `GUARDED_EVENTS` (`dom/dom-region.ts`) so the region holds them
 * back while its scene is not taking input. `back` is the Saga button, `cta` the one big button, `dossier`, `market` and `issues`
 * the second row, `expert` the Expert campaign button.
 */
export const COVER_EVENT = "mc-cover";

export type CoverEvent = { readonly type: "back" | "cta" | "dossier" | "market" | "issues" | "expert" | "retry" };

declare global {
  interface FeatureEvents {
    [COVER_EVENT]: CoverEvent;
  }
}

/** A row button: its words, a second line, and whether it can be pressed now. */
export interface CoverButtonModel {
  readonly label: string;
  readonly subtitle: string | null;
  readonly enabled: boolean;
}

/** The run's progress above the buttons: the issue pips, the roster and where the next issue is. */
export interface CoverProgressModel {
  readonly pips: readonly PipState[];
  readonly pipsLabel: string;
  readonly roster: string;
  /** "ISSUE 3 OF 5"; null once there is no next issue. */
  readonly issue: string | null;
}

export interface CoverActionsModel {
  readonly progress: CoverProgressModel | null;
  readonly cta: CoverButtonModel & { readonly glyph: HintGlyph | null };
  /** The Dossier and the second button (The Market for a box with one, else Issues); null with no run. */
  readonly second: {
    readonly dossier: CoverButtonModel;
    readonly other: CoverButtonModel & { readonly stop: "market" | "issues" };
  } | null;
  readonly expert: CoverButtonModel & { readonly chevron: boolean };
}

export interface CoverPageModel {
  readonly phone: boolean;
  /** The box's own cover art, else its final villain's; null: the plain ink, with the `glyph` if there is one. */
  readonly art: PictureSource | null;
  /** The big faint letter on the ink while there is no picture to show; empty for none. */
  readonly glyph: string;
  /** "MC10 · Campaign box" and the box code (a pack's: its badge) alone, for a phone too narrow for the whole. */
  readonly chip: string;
  readonly chipShort: string;
  readonly name: string;
  /** The title's largest size in px (it shrinks from there to fit its width). */
  readonly titleSize: number;
  readonly tagline: string;
  readonly blurb: string;
  readonly backLabel: string;
  readonly backGlyph: HintGlyph | null;
  /** The foot of buttons; null while the save could not be read (`error`). */
  readonly actions: CoverActionsModel | null;
  /** The save would not open: what to say, and the retry button's words. */
  readonly error: { readonly message: string; readonly retryLabel: string } | null;
}
