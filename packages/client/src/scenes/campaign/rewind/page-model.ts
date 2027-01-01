/**
 * The Rewind page model: everything `views/rewind/mc-rewind-page` shows, from the scene's run and the Rewind view model
 * (`view/campaign-rewind-model.ts`, which owns what the log kept and what it struck). The page and its elements render this and decide nothing.
 */
import type { HintGlyph } from "@mc/ui";
import { campaignCoverArt, campaignVillainArt } from "../../../campaign/box-art.js";
import { villainIn } from "../../../campaign/campaign-text.js";
import { issueStoryFor, storyFor, type ComicBeatRef, type ComicPage } from "../../../campaign/story.js";
import type { RewindPageModel, RewindPanelModel } from "../../../components/rewind/rewind.types.js";
import type { PictureLeases } from "../../../dom/picture-leases.js";
import type { CampaignRecord } from "../../../engine/campaign-storage.js";
import { t } from "../../../i18n/translate.js";
import { campaignPagePicture, type CampaignFrame } from "../../../ui/campaign-chrome.js";
import {
  rewindActionLabelOf,
  rewindHeadlineOf,
  rewindIntroOf,
  type RewindView,
} from "../../../view/campaign-rewind-model.js";
import { sourcePicture } from "../briefing/pictures.js";
import { pageArtOf } from "../shared/page-art.js";
import type { StatusState } from "../status/status-state.js";

/**
 * A page-based box's (GMW) own last-read panel, resolved against its `pages`: the issue's final `comicBeats` entry — "the page flips back to
 * the last panel you read" (`docs/campaign-client-per-box.md` §4's per-box mapping). Null for a box with no `pages` (MC10 keeps its plain
 * villain-picture treatment), or an issue with no `comicBeats` yet. `pageNumber` is the page's 1-based position among the box's own pages.
 */
export interface LastPanelCrop {
  readonly file: string;
  readonly rect: { readonly x: number; readonly y: number; readonly w: number; readonly h: number };
  readonly pageNumber: number;
}

export function lastPanelCropFor(
  pages: readonly ComicPage[] | undefined,
  comicBeats: readonly ComicBeatRef[] | undefined,
): LastPanelCrop | null {
  if (!pages || !comicBeats || comicBeats.length === 0) return null;
  const ref = comicBeats[comicBeats.length - 1]!;
  const pageIndex = pages.findIndex((candidate) => candidate.file === ref.page);
  const page = pages[pageIndex];
  const beat = page?.beats[ref.beatIndex];
  if (!page || !beat) return null;
  return { file: page.file, rect: beat.panel, pageNumber: pageIndex + 1 };
}

const panelOf = (campaignId: string, nodeId: string): LastPanelCrop | null => {
  const story = issueStoryFor(campaignId, nodeId);
  return lastPanelCropFor(storyFor(campaignId)?.pages, story?.rewindPanel ? [story.rewindPanel] : story?.comicBeats);
};

/**
 * The page the villain comes through: the last one read, else the box's cover (whatever the faded art setting says:
 * this is not behind words).
 */
export const printedPagePicture = (
  campaignId: string,
  nodeId: string,
  panel: LastPanelCrop | null = panelOf(campaignId, nodeId),
) => (panel ? campaignPagePicture(campaignId, panel.file) : campaignCoverArt(campaignId));

export interface RewindPageInput {
  readonly frame: CampaignFrame;
  readonly leases: PictureLeases;
  readonly nodeId: string;
  readonly record: CampaignRecord | null;
  readonly view: RewindView | null;
  readonly status: StatusState | null;
  /** The issue was lost just now: the villain tears through. */
  readonly tearing: boolean;
  readonly reducedMotion: boolean;
  readonly glyphs: { readonly primary: HintGlyph | null };
}

export function rewindPageModelOf(input: RewindPageInput): RewindPageModel {
  const { frame, record, view, status } = input;
  const campaignId = (record?.campaignId as string | undefined) ?? "";
  const art = pageArtOf(input.leases, campaignId);
  if (status || !record || !view) {
    const state = status ?? { kind: "loading" as const };
    return {
      phone: frame.phone,
      art,
      status: {
        message: state.kind === "loading" ? t("campaignStatus.loading") : state.message,
        busy: state.kind === "loading",
        retryLabel: state.kind === "error" && state.retry ? t("campaignStatus.retry") : null,
        backLabel: t("rewind.toSaga").replace(/\s*▸$/, ""),
      },
      photo: null,
      sheet: null,
    };
  }
  const story = issueStoryFor(campaignId, input.nodeId);
  const campaignStory = storyFor(campaignId);
  // A page-based box (GMW) tears its Rewind photo from the issue's own last-read page instead of the scenario's plain villain portrait —
  // detected from the story's own data (`pages`/`comicBeats`), never `campaignId`, so a box with no pages (MC10) is untouched.
  const panel = panelOf(campaignId, input.nodeId);
  const portrait = sourcePicture(input.leases, campaignVillainArt(campaignId, input.nodeId), {
    x: 0.5,
    y: 0.2,
    centered: true,
  });
  // The villain's own picture wins whenever the scenario has one (the owner, 2026-10-31); the last-read panel is only the fallback.
  const panelPicture = !portrait && panel ? campaignPagePicture(campaignId, panel.file) : null;
  const held = panelPicture ? sourcePicture(input.leases, panelPicture) : null;
  const panelModel: RewindPanelModel | null =
    panel && held?.src
      ? {
          src: held.src,
          ...(held.retry ? { retry: held.retry } : {}),
          x: panel.rect.x,
          y: panel.rect.y,
          w: panel.rect.w,
          h: panel.rect.h,
        }
      : null;
  const page = sourcePicture(input.leases, printedPagePicture(campaignId, input.nodeId, panel));
  const moment = {
    tear: input.tearing && portrait && page ? { villain: portrait, page } : null,
    reducedMotion: input.reducedMotion,
  };
  const photo = {
    inColour: moment.tear !== null,
    picture: portrait,
    panel: panelModel,
    taunt: story?.rewindTaunt ?? "",
    speaker: panel ? villainIn(story?.villain ?? "") : "",
    name: t("rewind.photo"),
  };
  if (view.campaignLost) {
    const lost = campaignStory?.campaignLost ?? {
      headline: t("rewind.lostHeadline"),
      line: t("rewind.lostLine"),
    };
    return {
      phone: frame.phone,
      art,
      status: null,
      ...moment,
      photo,
      sheet: {
        tag: t("rewind.tag.lost"),
        headline: lost.headline,
        body: lost.line,
        rows: [],
        primary: { stop: "saga", label: t("rewind.toSaga"), glyph: input.glyphs.primary },
        same: null,
        edit: null,
        shelve: null,
      },
    };
  }
  const rows = [
    { key: "kept", label: t("rewind.kept"), tone: "heal" as const, text: view.keptSummary },
    ...(panel
      ? [
          {
            key: "redo",
            label: t("rewind.redo"),
            tone: "cost" as const,
            text: t("rewind.redoLine", { page: panel.pageNumber }),
          },
        ]
      : []),
    ...view.gone.map((gone, index) => ({
      key: `gone:${index}`,
      label: t("rewind.gone"),
      tone: "caution" as const,
      text: t("rewind.goneLine", { name: gone.name }),
    })),
  ];
  return {
    phone: frame.phone,
    art,
    status: null,
    ...moment,
    photo,
    sheet: {
      tag: t("rewind.tag.notThat"),
      headline: rewindHeadlineOf(view),
      body: rewindIntroOf(view, !!panel),
      rows,
      primary: { stop: "rewind", label: rewindActionLabelOf(view), glyph: input.glyphs.primary },
      same: view.replaySeed === null ? null : { label: t("rewind.sameHands"), glyph: null },
      edit: { label: t("rewind.editDecks"), glyph: null },
      shelve: { label: t("rewind.shelve"), glyph: null },
    },
  };
}
