/**
 * The Balanced page model: everything `views/balanced/mc-balanced-page` shows, from the scene's choice and the Balanced view model
 * (`view/campaign-balanced-model.ts`, which owns every verdict and every word). The page and its elements render this and decide nothing.
 */
import type { HintGlyph } from "@mc/ui";
import type { BalancedOptionModel, BalancedPageModel } from "../../../components/balanced/balanced.types.js";
import type { PictureLeases } from "../../../dom/picture-leases.js";
import { t } from "../../../i18n/translate.js";
import { appSession } from "../../../session.js";
import { cssOf } from "../../../ui/theme.js";
import type { CampaignFrame } from "../../../view/campaign-frame.js";
import { campaignFadeFillOf } from "../../../view/campaign-fade-color.js";
import {
  balancedPaneOf,
  balancedScreenOf,
  type BalancedChoice,
  type BalancedScreen,
} from "../../../view/campaign-balanced-model.js";
import { balancedLayoutOf } from "../../../view/campaign-balanced-layout.js";
import { pageArtOf } from "../shared/page-art.js";

export interface BalancedPageInput {
  /** The page's size, as the campaign screens lay themselves out. */
  readonly frame: CampaignFrame;
  readonly leases: PictureLeases;
  readonly campaignId: string;
  readonly choice: BalancedChoice;
  readonly expert: boolean;
  readonly glyphs: { readonly back: HintGlyph | null; readonly cta: HintGlyph | null };
}

const modeOf = (stop: string, card: BalancedScreen["normal"]): BalancedOptionModel => ({
  stop,
  kind: "radio",
  title: card.title,
  detail: card.detail,
  chosen: card.selected,
  badge: card.selected ? t("balanced.selected") : "",
});

export function balancedPageModelOf(input: BalancedPageInput): BalancedPageModel {
  const { frame, choice } = input;
  const screen = balancedScreenOf(choice, input.expert);
  const pane = balancedPaneOf(choice);
  const back = t("balanced.back");
  return {
    phone: frame.phone,
    split: balancedLayoutOf(frame.width, frame.gutter).kind !== "phone",
    wide: balancedLayoutOf(frame.width, frame.gutter).kind === "wide",
    bar: {
      backLabel: frame.phone ? "◂" : back,
      backName: back.replace(/^◂\s*/, ""),
      title: screen.title,
      backGlyph: input.glyphs.back,
    },
    art: pageArtOf(input.leases, input.campaignId),
    paneGround: cssOf(campaignFadeFillOf(appSession().settings.campaignFadeColor)),
    heading: screen.heading,
    paragraphs: { why: screen.why, unofficial: screen.unofficial, cost: screen.cost },
    modes: [modeOf("mode-normal", screen.normal), modeOf("mode-rebalance", screen.rebalance)],
    credit: { line: t("balanced.credit.line"), link: t("balanced.credit.link") },
    pane: {
      heading: pane.heading,
      intro: pane.intro,
      groupsHeading: pane.groupsHeading,
      groups: pane.groups,
      footnote: pane.footnote,
      toggles: pane.showToggles
        ? {
            heading: screen.togglesHeading,
            note: screen.togglesNote,
            rows: screen.toggles.map((row) => ({
              stop: `toggle-${row.id}`,
              kind: "check" as const,
              title: row.label,
              detail: row.detail,
              chosen: row.on,
              badge: row.on ? t("balanced.on") : t("balanced.off"),
            })),
          }
        : null,
    },
    cta: { label: screen.cta, glyph: input.glyphs.cta },
  };
}
