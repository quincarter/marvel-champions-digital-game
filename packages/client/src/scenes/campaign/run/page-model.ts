/**
 * The Run page model: everything `views/run/mc-run-page` shows, from the scene's run and the Run view model (`view/campaign-run-model.ts`, which
 * owns every issue's status, result line, teaser and page crop). The page and its elements render this and decide nothing.
 */
import { campaignVillainArt } from "../../../campaign/box-art.js";
import type { HintGlyph } from "@mc/ui";
import type {
  RunActionModel,
  RunArtModel,
  RunIssueCardModel,
  RunPageModel,
} from "../../../components/run/run.types.js";
import type { PictureLeases } from "../../../dom/picture-leases.js";
import { campaignNameIn, issueTitleIn, villainIn } from "../../../campaign/campaign-text.js";
import { t } from "../../../i18n/translate.js";
import { campaignPagePicture, type CampaignFrame } from "../../../ui/campaign-chrome.js";
import type { CampaignRunModel, RunIssueRow } from "../../../view/campaign-run-model.js";
import { sourcePicture } from "../briefing/pictures.js";
import { pageArtOf } from "../shared/page-art.js";
import { runMapPageOf, type RunMapInput } from "./map-page-model.js";
import type { StatusState } from "../status/status-state.js";

/** How many pixels across a sealed issue's page is baked: few enough that no panel line or figure reads through. */
const SEALED_PIXEL_CELLS = 24;

export interface RunPageInput {
  /** The page's size, as the campaign screens lay themselves out. */
  readonly frame: CampaignFrame;
  readonly leases: PictureLeases;
  readonly campaignId: string;
  readonly model: CampaignRunModel | null;
  /** The campaign's map, for one that has it. */
  readonly map: RunMapInput | null;
  readonly status: StatusState | null;
  readonly glyphs: { readonly back: HintGlyph | null; readonly cta: HintGlyph | null };
  /** The bake of `crop` of the page at `src`, `cells` big pixels across, if it is ready; else null, and it has been asked for. */
  readonly pixels: (src: string, crop: { x: number; y: number; w: number; h: number }, cells: number) => string | null;
}

function kickerOf(issue: RunIssueRow): string {
  const villain = villainIn(issue.villain ?? "").toLocaleUpperCase();
  if (issue.status === "sealed") return t("run.kicker.sealed", { number: issue.number });
  if (issue.status === "open") return t("run.kicker.open");
  return issue.status === "current"
    ? t("run.kicker.current", { number: issue.number, villain })
    : t("run.kicker.plain", { number: issue.number, villain });
}

function artOf(input: RunPageInput, issue: RunIssueRow): RunArtModel {
  const sealed = issue.status === "sealed";
  if (issue.pageCrop) {
    const crop = issue.pageCrop;
    const src = sourcePicture(input.leases, campaignPagePicture(input.campaignId, crop.file))?.src ?? "";
    // A sealed page is only ever drawn as its few big pixels (never the page itself, even while they bake), so nothing legible shows through.
    return {
      kind: "page",
      src,
      crop,
      pixelSrc: sealed && src ? input.pixels(src, crop.rect, SEALED_PIXEL_CELLS) : null,
    };
  }
  if (sealed) return { kind: "mark" };
  return {
    kind: "villain",
    picture: sourcePicture(input.leases, campaignVillainArt(input.campaignId, issue.nodeId), {
      x: 0.5,
      y: 0.12,
      centered: true,
    }),
    gray: issue.status === "finished",
  };
}

function cardOf(input: RunPageInput, issue: RunIssueRow): RunIssueCardModel {
  const sealed = issue.status === "sealed";
  return {
    nodeId: issue.nodeId,
    status: issue.status,
    kicker: kickerOf(issue),
    // Sealed's title is always "Sealed" — the kicker already says it, so no second line repeats it.
    title: sealed ? "" : issueTitleIn(input.campaignId, issue.nodeId, issue.title),
    blurb: issue.blurb,
    teaser: issue.teaser,
    progress: issue.pageProgressLine,
    result: issue.resultLine,
    art: artOf(input, issue),
    sealedWord: t("run.sealed"),
    readLabel: t("run.read"),
    readName: t("run.readName", { number: issue.number }),
    openName: t("run.openName", {
      number: issue.number,
      title: issueTitleIn(input.campaignId, issue.nodeId, issue.title),
    }),
  };
}

export function runPageModelOf(input: RunPageInput): RunPageModel {
  const { frame, model, status } = input;
  const back = t("run.back");
  const bar = {
    title: model ? campaignNameIn(input.campaignId, model.campaignName) : t("run.title"),
    right: model ? t("campaign.issueOf", { number: model.issueNumber, total: model.totalIssues }) : "",
    backLabel: frame.phone ? "◂" : back,
    backGlyph: input.glyphs.back,
  };
  const art = pageArtOf(input.leases, input.campaignId);
  if (status || !model) {
    const state = status ?? { kind: "loading" as const };
    return {
      phone: frame.phone,
      art,
      bar,
      status: {
        message: state.kind === "loading" ? t("campaignStatus.loading") : state.message,
        busy: state.kind === "loading",
        retryLabel: state.kind === "error" && state.retry ? t("campaignStatus.retry") : null,
      },
      issues: [],
      map: null,
      note: null,
      action: null,
    };
  }
  if (input.map)
    return {
      phone: frame.phone,
      art: null,
      bar,
      status: null,
      issues: [],
      map: runMapPageOf({ ...input, model, map: input.map }),
      note: null,
      action: null,
    };
  // A page-based box's current issue reads its own comic page first: the note and the button say so; the button still lands on Briefing.
  const current = model.issues.find((issue) => issue.status === "current");
  const note = current?.pageCrop ? t("run.note.pages") : t("run.note.plain");
  let action: RunActionModel;
  if (model.won) {
    action = { kind: "finale", message: t("run.won"), label: t("run.finale"), glyph: input.glyphs.cta };
  } else if (model.lost || model.finished) {
    action = { kind: "over", message: t("run.over") };
  } else {
    action = {
      kind: "briefing",
      label: current?.pageCrop ? t("run.cta.read", { number: current.number }) : t("run.cta.briefing"),
      glyph: input.glyphs.cta,
    };
  }
  return {
    phone: frame.phone,
    art,
    bar,
    status: null,
    issues: model.issues.map((issue) => cardOf(input, issue)),
    map: null,
    note: model.finished || model.lost ? null : note,
    action,
  };
}
