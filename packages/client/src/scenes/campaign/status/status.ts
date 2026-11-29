/**
 * What every status screen shares (`views/campaign-status/mc-campaign-status-page`): the state a scene keeps (a wait, or a failure with
 * or without a way to try again), the page model made from it, and the scene's wiring (the host, the glyphs, the events). Deck edit,
 * Frozen deck and the other screens' load failures use it, so a screen that cannot draw its content always shows an error and a way out.
 */
import type Phaser from "phaser";
import {
  CAMPAIGN_STATUS_EVENT,
  type CampaignStatusPageModel,
} from "../../../components/campaign-status/campaign-status.types.js";
import { t } from "../../../i18n/translate.js";
import { campaignFrame } from "../../../ui/campaign-chrome.js";
import "../../../views/campaign-status/mc-campaign-status-page/mc-campaign-status-page.js";
import { BriefingHints } from "../briefing/hints.js";
import { CampaignHost } from "../shared/campaign-host.js";

/** A wait, or a failure (with Try again when trying again can help). */
export type StatusState =
  | { readonly kind: "loading" }
  | { readonly kind: "error"; readonly message: string; readonly retry: boolean };

export const LOADING: StatusState = { kind: "loading" };

export function statusPageModelOf(
  scene: Phaser.Scene,
  title: string,
  state: StatusState,
  hints: BriefingHints | null,
): CampaignStatusPageModel {
  const { phone } = campaignFrame(scene);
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

export interface StatusScreen {
  readonly host: CampaignHost<"mc-campaign-status-page">;
  /** Shows `state` (and draws it). */
  show(state: StatusState): void;
}

export interface StatusScreenOptions {
  readonly title: () => string;
  readonly back: () => void;
  readonly retry: () => void;
}

/**
 * Builds the status screen a scene owns: call `open()` from `create`. The scene calls `show` for each state; Back and Retry call the
 * options; B and A with nothing focused leave through Back.
 */
export function statusScreenOf(scene: Phaser.Scene, options: StatusScreenOptions): StatusScreen & { open(): void } {
  let state: StatusState = LOADING;
  let hints: BriefingHints | null = null;
  const host: CampaignHost<"mc-campaign-status-page"> = new CampaignHost(scene, {
    tag: "mc-campaign-status-page",
    paint: (page) => {
      page.model = statusPageModelOf(scene, options.title(), state, hints);
    },
    route: () => ({
      onCancel: options.back,
      primary: () => (state.kind === "error" && state.retry ? "retry" : "back"),
    }),
  });
  return {
    host,
    open: () => {
      host.open();
      hints = new BriefingHints(scene, () => host.draw());
      host.own(() => {
        hints?.dispose();
        hints = null;
      });
      host.element.addEventListener(CAMPAIGN_STATUS_EVENT, (event) => {
        const { detail } = event;
        if (detail.type === "back") options.back();
        else options.retry();
      });
    },
    show: (next) => {
      state = next;
      host.draw();
    },
  };
}
