/** What the Cover's buttons say and do: the big button by the run's state, and where each of the others goes. Navigation only. */
import type Phaser from "phaser";
import { t } from "../../../i18n/translate.js";
import { goToScreen } from "../../../ui/transitions.js";
import type { CoverEvent } from "../../../components/cover/cover.types.js";
import type { CoverModel } from "../../../view/campaign-cover-model.js";
import { SCENES } from "../../keys.js";
import { goToCampaignStart } from "../start-route.js";

export interface CoverCta {
  readonly title: string;
  readonly subtitle?: string;
  readonly enabled: boolean;
  /** Where the button goes; absent for the dead end ("Campaign over"). */
  readonly go?: (scene: Phaser.Scene, runId: string | null) => void;
}

/** The big button for the run's state: sign a fresh roster, read the next issue, read the finale, or the lost / over notes. */
export function ctaOf(model: CoverModel): CoverCta {
  if (!model.hasRun) {
    return { title: t("cover.cta.sign"), enabled: true, go: (scene) => goToCampaignStart(scene, model.campaignId) };
  }
  if (model.canReadIssue && model.issueNumber !== null) {
    const subtitle =
      model.nextIssueVillain && model.nextIssueTitle
        ? `${model.nextIssueVillain} · "${model.nextIssueTitle}"`
        : undefined;
    return {
      title: t("cover.cta.read", { number: model.issueNumber }),
      ...(subtitle !== undefined ? { subtitle } : {}),
      enabled: true,
      go: (scene, runId) => goToScreen(scene, SCENES.campaignOpener, { runId }),
    };
  }
  if (model.finished === "won") {
    return {
      title: t("cover.cta.finale"),
      enabled: true,
      go: (scene, runId) => goToScreen(scene, SCENES.campaignFinale, { runId }),
    };
  }
  if (model.finished === "lost") {
    return {
      title: t("cover.cta.lost"),
      ...(model.lostLine ? { subtitle: model.lostLine } : {}),
      enabled: true,
      go: (scene, runId) => goToScreen(scene, SCENES.campaignRun, { runId }),
    };
  }
  return { title: t("cover.cta.over"), enabled: false };
}

/** Does what a press on the Cover's `event` means. `marketOpenNow`: the runner's very next question is the Market's. */
export function pressCover(
  scene: Phaser.Scene,
  event: CoverEvent,
  model: CoverModel,
  runId: string | null,
  marketOpenNow: boolean,
): void {
  switch (event.type) {
    case "back":
      goToScreen(scene, SCENES.campaignSaga);
      return;
    case "cta":
      ctaOf(model).go?.(scene, runId);
      return;
    case "dossier":
      goToScreen(scene, SCENES.campaignDossier, { runId });
      return;
    case "market":
      // A box with a Market trades the Issues button for THE MARKET; Issues is still the Dossier's own Issues tab.
      if (marketOpenNow) goToScreen(scene, SCENES.campaignMarket, { runId, answers: [] });
      else goToScreen(scene, SCENES.campaignBriefing, { runId });
      return;
    case "issues":
      goToScreen(scene, SCENES.campaignRun, { runId });
      return;
    case "expert":
      goToCampaignStart(scene, model.campaignId, true);
      return;
    case "retry":
      // The scene reloads the run itself; nothing to navigate to.
      return;
  }
}
