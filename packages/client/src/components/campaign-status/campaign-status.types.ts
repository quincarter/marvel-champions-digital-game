import type { HintGlyph } from "@mc/ui";

/**
 * What the campaign status page says to the scene: one `mc-campaign-status` event whose `detail` is a `CampaignStatusEvent`
 * (the feature's own events share one name, `packages/ui/ARCHITECTURE.md`; it is in `GUARDED_EVENTS`, `dom/dom-region.ts`).
 * `back` is the Back button, `retry` the one button of a failure.
 */
export const CAMPAIGN_STATUS_EVENT = "mc-campaign-status";

export type CampaignStatusEvent = { readonly type: "back" | "retry" };

declare global {
  interface FeatureEvents {
    [CAMPAIGN_STATUS_EVENT]: CampaignStatusEvent;
  }
}

/** The ink bar: Back and the title. */
export interface CampaignStatusBarModel {
  /** "◂ Back" (a phone: the bare arrow). */
  readonly backLabel: string;
  readonly backName: string;
  readonly title: string;
  readonly backGlyph: HintGlyph | null;
}

/**
 * Everything the status page shows: a screen with nothing to look at yet (loading) or nothing to do but leave (a run that is gone,
 * a save that would not open), under the campaign's ink bar.
 */
export interface CampaignStatusPageModel {
  readonly phone: boolean;
  readonly bar: CampaignStatusBarModel;
  readonly message: string;
  /** The message is a wait, not a failure: no alert role. */
  readonly busy: boolean;
  /** A failure that can be tried again: the button's words; null for none. */
  readonly retryLabel: string | null;
}
