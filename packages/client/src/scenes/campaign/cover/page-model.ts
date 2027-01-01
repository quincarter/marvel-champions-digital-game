/**
 * The Cover page model: everything `views/cover/mc-cover-page` shows, from the cover view model (`view/campaign-cover-model.ts`) and
 * its words (`t`). Which button does what is `cover/actions.ts`; nothing is judged here.
 */
import type { HintGlyph } from "@mc/ui";
import type { CoverActionsModel, CoverPageModel } from "../../../components/cover/cover.types.js";
import type { PictureLeases } from "../../../dom/picture-leases.js";
import { campaignMapOf } from "../../../campaign/maps/index.js";
import { t } from "../../../i18n/translate.js";
import { campaignCoverPicture, villainPicture } from "../../../ui/campaign-chrome.js";
import type { CampaignFrame } from "../../../view/campaign-frame.js";
import { chipOf, type CoverModel } from "../../../view/campaign-cover-model.js";
import { coverTitleSize } from "../../../view/campaign-cover-title.js";
import { balancedTwoLines } from "../../../view/campaign-cover-title.js";
import { sourcePicture } from "../briefing/pictures.js";
import { ctaOf } from "./actions.js";

export function actionsModelOf(model: CoverModel, cta: HintGlyph | null): CoverActionsModel {
  const button = ctaOf(model);
  // First word only ("Rocket Raccoon" → "Rocket"): the compact form of this tight two-column row; the model keeps the full name.
  const wallets = model.market?.seats.map((seat) => `${seat.heroName.split(" ")[0]} ${seat.balanceLabel}`).join(" · ");
  return {
    progress:
      model.hasRun && model.pips.length > 0
        ? {
            pips: model.pips,
            pipsLabel:
              model.issueNumber !== null
                ? t("campaign.issueOf", { number: model.issueNumber, total: model.totalIssues })
                : model.rosterNames.join(" · "),
            roster: model.rosterNames.join(" · "),
            issue:
              model.issueNumber !== null
                ? t("campaign.issueOf", { number: model.issueNumber, total: model.totalIssues })
                : null,
          }
        : null,
    cta: { label: button.title, subtitle: button.subtitle ?? null, enabled: button.enabled, glyph: cta },
    second: model.hasRun
      ? {
          dossier: { label: t("cover.dossier"), subtitle: model.dossierSubtitle, enabled: model.canOpenDossier },
          // A campaign with a map goes there: the Market is a place on it.
          other: campaignMapOf(model.campaignId)
            ? {
                stop: "issues",
                label: t("map.cover"),
                subtitle: wallets ?? t("cover.issues.reread", { count: model.totalIssues }),
                enabled: model.canOpenRun,
              }
            : model.market
              ? { stop: "market", label: t("cover.market"), subtitle: wallets ?? null, enabled: model.canOpenDossier }
              : {
                  stop: "issues",
                  label: t("cover.issues"),
                  subtitle: t("cover.issues.reread", { count: model.totalIssues }),
                  enabled: model.canOpenRun,
                },
        }
      : null,
    expert: {
      label: t("cover.expert.title"),
      subtitle: model.closedReason ?? (model.expertUnlocked ? t("cover.expert.ready") : t("cover.expert.locked")),
      enabled: model.expertUnlocked,
      chevron: model.expertUnlocked,
    },
  };
}

export function coverPageModelOf(
  model: CoverModel,
  frame: CampaignFrame,
  leases: PictureLeases,
  glyphs: { readonly back: HintGlyph | null; readonly cta: HintGlyph | null },
  /** The save would not open: the foot says so and offers a retry instead of the buttons. */
  problem: "error" | "missing" | "finished" | null = null,
): CoverPageModel {
  // A box's own cover art (`art/campaigns/<id>/cover.*`) is its key art, made for this exact spot; the final scenario's villain
  // picture is only ever the fallback for a box that hasn't shipped one yet.
  const picture = campaignCoverPicture(model.campaignId) ?? villainPicture(model.villainScenarioId);
  const twoLines = balancedTwoLines(model.name)[1] !== "";
  return {
    phone: frame.phone,
    art: sourcePicture(leases, picture, { x: 0.5, y: 0.1 }),
    chip: chipOf(model),
    chipShort: model.boxCode,
    name: model.name,
    // On the ink panel the title takes 45% of the height; over the phone's picture it takes 100px.
    titleSize: coverTitleSize(frame.phone ? 100 : frame.height * 0.45, twoLines),
    tagline: model.tagline,
    blurb: model.blurb,
    backLabel: t("cover.back"),
    backGlyph: glyphs.back,
    actions: problem ? null : actionsModelOf(model, glyphs.cta),
    error: problem
      ? {
          message: t(
            problem === "missing"
              ? "cover.missing"
              : problem === "finished"
                ? "briefing.error.finishedGame"
                : "cover.loadFailed",
          ),
          retryLabel: t("cover.retry"),
        }
      : null,
  };
}
