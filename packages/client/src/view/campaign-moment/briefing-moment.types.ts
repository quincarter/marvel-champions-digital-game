/**
 * A campaign's signature moment on the Briefing (#1682): what the log says, pictured before the next mission. A union by
 * `kind`; a box not listed in `briefing-moment.ts` shows nothing.
 */
import type { PictureSource } from "@mc/ui";

interface BriefingMomentBase {
  /** One entrance a session for this run's coming mission. */
  readonly key: string;
  /** The app's Reduced motion setting. */
  readonly reducedMotion: boolean;
  /** The issue has neither composed nor asked yet: a question may still take the column, so the entrance waits. */
  readonly held?: boolean;
  readonly heading: string;
  readonly summary: string;
  /** The picture in words, for a screen reader. */
  readonly pictureLabel: string;
  /** What it means for the coming mission, each with its rulebook page. */
  readonly notes: readonly string[];
}

export type WantedState = "large" | "taken" | "missing";

export interface WantedPoster {
  readonly id: string;
  readonly name: string;
  /** The card's scan, cropped to its art by the element. */
  readonly picture: PictureSource;
  /** Free in the log; recorded as held; or simply not in it, which says nothing of where they are. */
  readonly state: WantedState;
  readonly stamp: string;
  /** What changed since the mission before: the stamp lands, or a sheet is torn away from a mutant freed. */
  readonly news: "stamp" | "torn" | null;
}

/** Mutant Genesis: the wanted wall (MC32 pp. 10-19). */
export interface WantedMomentModel extends BriefingMomentBase {
  readonly kind: "wanted";
  readonly posters: readonly WantedPoster[];
  readonly heroesLabel: string;
  /** `cardId` is the identity card, for the hover popover. */
  readonly heroes: readonly { readonly name: string; readonly cardId: string; readonly face: PictureSource | null }[];
}

/** NeXt Evolution: Hope's photograph (MC40 pp. 9-18). */
export interface PhotographMomentModel extends BriefingMomentBase {
  readonly kind: "photograph";
  /** Hope's card, for the hover popover. */
  readonly cardId: string;
  readonly picture: PictureSource;
  /** Damage on the log's latest record, one scratch each; the ones at `old` and before are not new. */
  readonly scratches: { readonly total: number; readonly old: number };
  readonly morlocks: { readonly count: number; readonly text: string };
}

export type BriefingMomentModel = WantedMomentModel | PhotographMomentModel;
