/**
 * How a campaign screen lays itself out at a size: its form factor and the heights of its two bars. Pure, so a routed
 * campaign page (which measures its own box) reads it without pulling in the canvas drawing of `ui/campaign-chrome.ts`,
 * which re-exports it.
 */
import { formFactorFor, type FormFactor } from "./layout.js";

/** Heights the canvases draw at: 60px chrome on desktop/tablet ("60px chrome to match Screens - Desktop"), 52 on phone. */
export const CAMPAIGN_TOP_BAR = { wide: 60, phone: 52 } as const;
/** The ink action bar at the bottom: one 62px CTA with its padding. */
export const CAMPAIGN_ACTION_BAR = { wide: 88, phone: 80 } as const;

export const isPhoneWidth = (formFactor: FormFactor): boolean =>
  formFactor === "phone" || formFactor === "phoneLandscape";

export interface CampaignFrame {
  readonly width: number;
  readonly height: number;
  readonly formFactor: FormFactor;
  readonly phone: boolean;
  readonly topBar: number;
  readonly actionBar: number;
  /** The design's outer gutter: 24px wide, 16 on phone. */
  readonly gutter: number;
}

/** The frame of a screen `width` by `height`. */
export function campaignFrameOf({ width, height }: { readonly width: number; readonly height: number }): CampaignFrame {
  const formFactor = formFactorFor(width, height);
  const phone = isPhoneWidth(formFactor);
  return {
    width,
    height,
    formFactor,
    phone,
    topBar: phone ? CAMPAIGN_TOP_BAR.phone : CAMPAIGN_TOP_BAR.wide,
    actionBar: phone ? CAMPAIGN_ACTION_BAR.phone : CAMPAIGN_ACTION_BAR.wide,
    gutter: phone ? 16 : 24,
  };
}
