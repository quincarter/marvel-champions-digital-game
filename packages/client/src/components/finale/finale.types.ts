import type { CampaignMomentModel } from "../../view/campaign-moment/moment.types.js";
import type { HintGlyph, PictureSource } from "@mc/ui";
import type { RunPageCrop } from "../../view/campaign-run-model.js";
import type { FinaleRunModel } from "../../view/finale-run-stats-model.js";

export type { FinaleRunModel };

/**
 * What the Finale page says to the scene: one `mc-finale` event whose `detail` is a `FinaleEvent` (the feature's own events share one name,
 * `packages/ui/ARCHITECTURE.md`; it is in `GUARDED_EVENTS`, `dom/dom-region.ts`). `primary` is the big button (Expert campaign, or Back to the
 * saga), `reread` the outline button under it, `page` the lettered finale page (read it in the comic reader), `back` leaves for the Saga (the
 * outline button beside Reread, or a failed load's Back; #1521), `retry` tries it again.
 */
export const FINALE_EVENT = "mc-finale";

export type FinaleEvent = { readonly type: "primary" | "expert" | "reread" | "page" | "back" | "retry" };

declare global {
  interface FeatureEvents {
    [FINALE_EVENT]: FinaleEvent;
  }
}

export interface FinalePanelModel {
  readonly key: string;
  readonly picture: PictureSource | null;
  /** The panel's speech bubble; empty for none. */
  readonly line: string;
  /** Who says it (a page spread's lead hero); empty for none. */
  readonly speaker: string;
  /** The picture's focal height, 0 to 1. */
  readonly focusY: number;
}

/** The plain comic grid: a tall villain panel and one hero panel per seat. */
export interface FinaleGridModel {
  readonly villain: FinalePanelModel & { readonly sfx: string };
  readonly heroes: readonly FinalePanelModel[];
}

/** A page-based box's finale spread: the page cropped full-bleed under one bubble, or a lettered page to read by tapping it. */
export type FinaleSpreadModel =
  | {
      readonly kind: "crop";
      readonly src: string;
      readonly crop: RunPageCrop;
      readonly bubble: FinalePanelModel | null;
      /** The page's credit line (`ComicPage.credit`), printed over its corner; absent for a page with none. */
      readonly credit?: string;
    }
  | {
      readonly kind: "lettered";
      readonly src: string;
      readonly crop: RunPageCrop;
      /** "TAP THE PAGE TO READ IT ▸" */
      readonly hint: string;
      readonly label: string;
      /** The page's credit line (`ComicPage.credit`), printed under the hint; absent for a page with none. */
      readonly credit?: string;
    };

export interface FinaleCopyModel {
  /** The yellow-on-paper caption box; null where the page art carries it. */
  readonly caption: string | null;
  readonly headline: string;
  readonly stats: readonly { readonly label: string; readonly value: string }[];
  readonly primary: { readonly label: string; readonly glyph: HintGlyph | null };
  readonly reread: string;
  /**
   * "Expert campaign ▸" as an outline button, when the big button plays the unlock splash instead (#1524); null when the
   * big button itself is Expert campaign or Back to the saga.
   */
  readonly expert: string | null;
  /** "Back to the saga" beside Reread (#1521); null when the big button already goes there. */
  readonly back: string | null;
}

export interface FinalePageModel {
  readonly phone: boolean;
  readonly status: {
    readonly message: string;
    readonly busy: boolean;
    readonly retryLabel: string | null;
    readonly backLabel: string;
  } | null;
  readonly grid: FinaleGridModel | null;
  readonly spread: FinaleSpreadModel | null;
  readonly copy: FinaleCopyModel | null;
  /**
   * The run panel (#1525): what the run took and earned. Null until the run has loaded; its achievements fill in once
   * the progress worker has measured them.
   */
  readonly run: FinaleRunModel | null;
  /** The box's signature moment of the last win (#1682), above the run panel; null for a box with none there. */
  readonly moment?: CampaignMomentModel | null;
}
