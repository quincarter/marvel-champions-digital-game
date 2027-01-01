/**
 * What the Cover's buttons say and where they go: the big button by the run's state, and the screen each of the others asks for. A
 * press resolves to a screen (`CoverTarget`) and the scene asks for it through its host, which can refuse.
 */
import { t } from "../../../i18n/translate.js";
import type { CoverEvent } from "../../../components/cover/cover.types.js";
import type { CoverModel } from "../../../view/campaign-cover-model.js";
import { SCENES } from "../../keys.js";
import { campaignStartTarget } from "../start-route.js";

/** A screen to hand over to, and what it is given. */
export interface CoverTarget {
  readonly key: string;
  readonly data: object;
}

export interface CoverCta {
  readonly title: string;
  readonly subtitle?: string;
  readonly enabled: boolean;
  /** Where the button goes; absent for the dead end ("Campaign over"). */
  readonly go?: (runId: string | null) => CoverTarget;
}

/** The big button for the run's state: sign a fresh roster, read the next issue, read the finale, or the lost / over notes. */
export function ctaOf(model: CoverModel): CoverCta {
  if (!model.hasRun) {
    return {
      title: t("cover.cta.sign"),
      ...(model.closedReason ? { subtitle: model.closedReason } : {}),
      enabled: true,
      go: () => campaignStartTarget(model.campaignId),
    };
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
      go: (runId) => ({ key: SCENES.campaignOpener, data: { runId } }),
    };
  }
  if (model.finished === "won") {
    return {
      title: t("cover.cta.finale"),
      enabled: true,
      go: (runId) => ({ key: SCENES.campaignFinale, data: { runId } }),
    };
  }
  if (model.finished === "lost") {
    return {
      title: t("cover.cta.lost"),
      ...(model.lostLine ? { subtitle: model.lostLine } : {}),
      enabled: true,
      go: (runId) => ({ key: SCENES.campaignRun, data: { runId } }),
    };
  }
  return { title: t("cover.cta.over"), enabled: false };
}

/** The screen a press on the Cover means (null: nothing to hand over to). `marketOpenNow`: the runner's very next question is the Market's. */
export function targetOf(
  event: CoverEvent,
  model: CoverModel,
  runId: string | null,
  marketOpenNow: boolean,
): CoverTarget | null {
  switch (event.type) {
    case "back":
      return { key: SCENES.campaignSaga, data: {} };
    case "cta":
      return ctaOf(model).go?.(runId) ?? null;
    case "dossier":
      return { key: SCENES.campaignDossier, data: { runId } };
    case "market":
      // A campaign with a Market and no map trades the Issues button for THE MARKET; Issues is still the Dossier's own Issues tab.
      return marketOpenNow
        ? { key: SCENES.campaignMarket, data: { runId, answers: [] } }
        : { key: SCENES.campaignBriefing, data: { runId } };
    case "issues":
      return { key: SCENES.campaignRun, data: { runId } };
    case "expert":
      return campaignStartTarget(model.campaignId, true);
    case "retry":
      // The scene reloads the run itself; nothing to navigate to.
      return null;
  }
}
