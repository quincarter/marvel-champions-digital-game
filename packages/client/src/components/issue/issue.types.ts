import type { HintGlyph, PictureSource } from "@mc/ui";

/**
 * What the Issue detail page says to the scene: one `mc-issue` event whose `detail` is an `IssueEvent` (the feature's own events share one
 * name, `packages/ui/ARCHITECTURE.md`; it is in `GUARDED_EVENTS`, `dom/dom-region.ts`). `back` leaves for the run, `reread` opens this
 * issue's story again, `prev` and `next` walk the finished issues, `retry` tries a failed load again.
 */
export const ISSUE_EVENT = "mc-issue";

export type IssueEvent = { readonly type: "back" | "reread" | "prev" | "next" | "retry" };

declare global {
  interface FeatureEvents {
    [ISSUE_EVENT]: IssueEvent;
  }
}

export interface IssueAttemptModel {
  readonly key: string;
  readonly index: number;
  readonly headline: string;
  readonly detail: string;
  /** "KEPT" or "REWIND", in words. */
  readonly tag: string;
  readonly kept: boolean;
}

export interface IssueWriteModel {
  readonly key: string;
  readonly headline: string;
  readonly detail: string;
  readonly citation: string;
  /** "grant" | "number" | "removed" | "flag": the marker's fill. */
  readonly kind: string;
  /** The kind in words, for a reader that does not see the marker. */
  readonly kindLabel: string;
}

export interface IssueVillainModel {
  readonly picture: PictureSource | null;
  /** "WON" or "LOST", as a stamp. */
  readonly stamp: string;
  readonly won: boolean;
  readonly recap: string;
}

export interface IssueDetailModel {
  /** "#3 · VILLAIN" */
  readonly kicker: string;
  readonly title: string;
  readonly attemptsHeading: string;
  readonly attempts: readonly IssueAttemptModel[];
  readonly writesHeading: string;
  readonly writes: readonly IssueWriteModel[];
}

export interface IssueSwitcherSide {
  readonly label: string;
  /** The accessible name ("Previous issue"). */
  readonly name: string;
  readonly enabled: boolean;
}

export interface IssuePageModel {
  readonly phone: boolean;
  readonly bar: {
    readonly backLabel: string;
    readonly backName: string;
    readonly title: string;
    readonly right: string;
    readonly backGlyph: HintGlyph | null;
  };
  readonly art: PictureSource | null;
  /** A wait or a failure in place of the issue. */
  readonly status: {
    readonly message: string;
    readonly busy: boolean;
    readonly retryLabel: string | null;
  } | null;
  readonly villain: IssueVillainModel | null;
  readonly detail: IssueDetailModel | null;
  readonly switcher: { readonly prev: IssueSwitcherSide; readonly next: IssueSwitcherSide } | null;
  readonly reread: { readonly label: string; readonly glyph: HintGlyph | null } | null;
}
