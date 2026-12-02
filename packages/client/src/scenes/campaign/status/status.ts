/**
 * What every status screen shares (`views/campaign-status/mc-campaign-status-page`): the state a screen keeps (a wait, or a failure with
 * or without a way to try again), the page model made from it, and the screen's wiring (the page's events, the paint and the focus rules).
 * Deck edit and the other screens' load failures use it, so a screen that cannot draw its content always shows an error and a way out.
 */
import {
  CAMPAIGN_STATUS_EVENT,
  type CampaignStatusPageModel,
} from "../../../components/campaign-status/campaign-status.types.js";
import { t } from "../../../i18n/translate.js";
import type { CampaignFrame } from "../../../view/campaign-frame.js";
import "../../../views/campaign-status/mc-campaign-status-page/mc-campaign-status-page.js";
import type { BriefingHints } from "../briefing/hints.js";
import type { CampaignScreenHost, CampaignScreenView } from "../shared/campaign-screen-host.js";

import { LOADING, type StatusState } from "./status-state.js";

export { LOADING, type StatusState };

export function statusPageModelOf(
  frame: CampaignFrame,
  title: string,
  state: StatusState,
  hints: Pick<BriefingHints, "glyph"> | null,
): CampaignStatusPageModel {
  const { phone } = frame;
  const label = t("campaignStatus.back");
  return {
    phone,
    bar: {
      backLabel: phone ? "◂" : label,
      backName: label.replace(/^◂\s*/, ""),
      title,
      backGlyph: hints?.glyph("back") ?? null,
    },
    message: state.kind === "loading" ? t("campaignStatus.loading") : state.message,
    busy: state.kind === "loading",
    retryLabel: state.kind === "error" && state.retry ? t("campaignStatus.retry") : null,
  };
}

/** The status screen of one visit: `show` a state, and hand the route its `paint` and `focus`. */
export interface StatusScreen extends Pick<CampaignScreenView<"mc-campaign-status-page">, "paint" | "focus"> {
  /** Shows `state` (and draws it). */
  show(state: StatusState): void;
}

export interface StatusScreenOptions {
  readonly title: () => string;
  readonly back: () => void;
  readonly retry: () => void;
}

/**
 * Builds the status screen a routed page owns, over the route's host: Back and Retry call the options; B and A with nothing focused
 * leave through Back (or Try again, when the failure offers it).
 */
export function routedStatusScreen(
  start: {
    readonly host: CampaignScreenHost<"mc-campaign-status-page">;
    readonly hints: Pick<BriefingHints, "glyph">;
  },
  options: StatusScreenOptions,
): StatusScreen {
  const { host, hints } = start;
  let state: StatusState = LOADING;
  host.element.addEventListener(CAMPAIGN_STATUS_EVENT, (event) => {
    if (event.detail.type === "back") options.back();
    else options.retry();
  });
  return {
    show: (next) => {
      state = next;
      host.draw();
    },
    paint: (page, _leases, frame) => {
      page.model = statusPageModelOf(frame, options.title(), state, hints);
    },
    focus: () => ({
      onCancel: options.back,
      primary: () => (state.kind === "error" && state.retry ? "retry" : "back"),
    }),
  };
}
