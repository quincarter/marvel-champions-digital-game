/**
 * The Issue page model: everything `views/issue/mc-issue-page` shows, from the scene's state and the issue view model
 * (`view/campaign-issue-model.ts`, which owns what each attempt and each write says). The page and its elements render this and decide nothing.
 */
import { campaignVillainArt } from "../../../campaign/box-art.js";
import type { HintGlyph } from "@mc/ui";
import type { IssuePageModel } from "../../../components/issue/issue.types.js";
import type { PictureLeases } from "../../../dom/picture-leases.js";
import { issueTitleIn, villainIn } from "../../../campaign/campaign-text.js";
import { t } from "../../../i18n/translate.js";
import type { CampaignFrame } from "../../../view/campaign-frame.js";
import type { CampaignIssueModel } from "../../../view/campaign-issue-model.js";
import { sourcePicture } from "../briefing/pictures.js";
import { pageArtOf } from "../shared/page-art.js";
import type { StatusState } from "../status/status-state.js";

export interface IssuePageInput {
  /** The page's size, as the campaign screens lay themselves out. */
  readonly frame: CampaignFrame;
  readonly leases: PictureLeases;
  readonly campaignId: string;
  readonly status: StatusState | null;
  readonly model: CampaignIssueModel | null;
  readonly glyphs: { readonly back: HintGlyph | null; readonly reread: HintGlyph | null };
}

export function issuePageModelOf(input: IssuePageInput): IssuePageModel {
  const { frame, status, model } = input;
  const back = t("issue.back");
  const bar = {
    backLabel: frame.phone ? "◂" : back,
    backName: back.replace(/^◂\s*/, ""),
    title: model ? t("issue.title", { number: model.number }) : t("issue.titleBare"),
    right: model ? t("issue.right").toLocaleUpperCase() : "",
    backGlyph: input.glyphs.back,
  };
  const base = { phone: frame.phone, bar, art: pageArtOf(input.leases, input.campaignId) };
  if (status || !model) {
    const state = status ?? { kind: "loading" as const };
    return {
      ...base,
      status: {
        message: state.kind === "loading" ? t("campaignStatus.loading") : state.message,
        busy: state.kind === "loading",
        retryLabel: state.kind === "error" && state.retry ? t("campaignStatus.retry") : null,
      },
      villain: null,
      detail: null,
      switcher: null,
      reread: null,
    };
  }
  return {
    ...base,
    status: null,
    villain: {
      picture: sourcePicture(input.leases, campaignVillainArt(input.campaignId, model.nodeId), {
        x: 0.5,
        y: 0.12,
        centered: true,
      }),
      stamp: (model.won ? t("issue.won") : t("issue.lost")).toLocaleUpperCase(),
      won: model.won,
      recap: model.recap,
    },
    detail: {
      kicker: `#${model.number} · ${villainIn(model.villain).toLocaleUpperCase()}`,
      title: issueTitleIn(input.campaignId, model.nodeId, model.title),
      attemptsHeading: t("issue.attempts"),
      attempts: model.attempts.map((attempt) => ({
        key: `attempt:${attempt.index}`,
        index: attempt.index,
        headline: attempt.headline,
        detail: attempt.detail,
        tag: attempt.tag === "KEPT" ? t("issue.tag.kept") : t("issue.tag.rewind"),
        kept: attempt.tag === "KEPT",
      })),
      writesHeading: t("issue.writes"),
      writes: model.writes.map((write) => ({
        key: write.key,
        headline: write.headline,
        detail: write.detail,
        citation: write.citation,
        kind: write.kind,
        kindLabel: t(`issue.kind.${write.kind}`),
      })),
    },
    switcher: {
      prev: {
        label: model.prevNumber !== null ? t("issue.prev", { number: model.prevNumber }) : "◂",
        name: t("issue.prevLabel"),
        enabled: model.prevNodeId !== null,
      },
      next: {
        label: model.nextNumber !== null ? t("issue.next", { number: model.nextNumber }) : "▸",
        name: t("issue.nextLabel"),
        enabled: model.nextFinishedNodeId !== null,
      },
    },
    reread: { label: t("issue.reread", { number: model.number }), glyph: input.glyphs.reread },
  };
}
