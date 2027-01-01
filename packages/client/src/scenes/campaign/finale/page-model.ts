/**
 * The Finale page model: everything `views/finale/mc-finale-page` shows, from the scene's finished run and the Finale view model
 * (`view/campaign-finale-model.ts`, which owns the stats, the hero lines and the page crop) and the box's story. The page and its elements
 * render this and decide nothing.
 */
import { campaignVillainArt } from "../../../campaign/box-art.js";
import type { HintGlyph } from "@mc/ui";
import { crewLineForSeat, storyFor } from "../../../campaign/story.js";
import { campaignCardsById } from "../../../content/campaign-pool.js";
import type { FinalePageModel, FinalePanelModel } from "../../../components/finale/finale.types.js";
import type { PictureLeases } from "../../../dom/picture-leases.js";
import type { CampaignRecord } from "../../../engine/campaign-storage.js";
import { t } from "../../../i18n/translate.js";
import { campaignPagePicture, type CampaignFrame } from "../../../ui/campaign-chrome.js";
import { finaleHeroLineFor, finaleSpreadCropFor, type FinaleView } from "../../../view/campaign-finale-model.js";
import { finaleRunModelOf } from "../../../view/finale-run-stats-model.js";
import { cardDisplayName } from "../../../view/hero-names.js";
import { artLanguageNow } from "../../../art/art-source.js";
import type { RunProgress } from "../../../progression/run-progress.js";
import { heroFace, sourcePicture } from "../briefing/pictures.js";
import type { CampaignMomentModel } from "../../../view/campaign-moment/moment.types.js";
import type { StatusState } from "../status/status-state.js";

const seatHeroName = (id: string): string => {
  const card = campaignCardsById().get(id);
  return card ? cardDisplayName(card) : "";
};

export interface FinalePageInput {
  /** The page's size, as the campaign screens lay themselves out. */
  readonly frame: CampaignFrame;
  readonly leases: PictureLeases;
  readonly record: CampaignRecord | null;
  readonly view: FinaleView | null;
  /** The box's final scenario (its last node), for the villain's picture. */
  readonly lastNodeId: string;
  readonly status: StatusState | null;
  readonly glyphs: { readonly primary: HintGlyph | null };
  /** Finishing this box opened something the unlock splash shows (#1524): the big button plays it. */
  readonly splash: boolean;
  /** Switched off under Free picks (#1833): no Expert campaign is offered, the big button goes back to the Saga. */
  readonly closed?: boolean;
  /** What the run added to progress (#1525), or null until it is measured (or when measuring failed). */
  readonly runProgress: RunProgress | null;
  /** The box's signature moment of the last win (#1682), already built. */
  readonly moment?: CampaignMomentModel | null;
}

let marketCards: ReadonlySet<string> | null = null;
/** The campaign cards that cost Market units (`PlayerCardCommon.unitCost`, MC16 p. 5): their grants are Market buys. */
function marketCardIds(): ReadonlySet<string> {
  marketCards ??= new Set(
    [...campaignCardsById().values()].flatMap((card) =>
      (card as { readonly unitCost?: number }).unitCost === undefined ? [] : [card.id as string],
    ),
  );
  return marketCards;
}

export function finalePageModelOf(input: FinalePageInput): FinalePageModel {
  const { frame, record, view, status } = input;
  if (status || !record || !view) {
    const state = status ?? { kind: "loading" as const };
    return {
      phone: frame.phone,
      status: {
        message: state.kind === "loading" ? t("campaignStatus.loading") : state.message,
        busy: state.kind === "loading",
        retryLabel: state.kind === "error" && state.retry ? t("campaignStatus.retry") : null,
        backLabel: t("finale.primary.saga").replace(/\s*▸$/, ""),
      },
      grid: null,
      spread: null,
      copy: null,
      run: null,
    };
  }
  const campaignId = record.campaignId as string;
  const fullStory = storyFor(campaignId);
  const story = fullStory?.finale ?? null;
  // A page-based box (`finale.page` set — GMW) reads its finale as one full-bleed comic spread instead of the plain villain/hero grid; a box
  // with no `pages` or no `finale.page` (MC10) keeps that grid untouched.
  const pageCrop = finaleSpreadCropFor(fullStory);
  const credit = fullStory?.pages?.find((page) => page.file === pageCrop?.file)?.credit;
  const pageSrc = pageCrop
    ? (sourcePicture(input.leases, campaignPagePicture(campaignId, pageCrop.file))?.src ?? "")
    : "";

  let spread: FinalePageModel["spread"] = null;
  let grid: FinalePageModel["grid"] = null;
  if (pageCrop) {
    if (story?.comicBeats) {
      spread = {
        kind: "lettered",
        src: pageSrc,
        crop: pageCrop,
        hint: t("finale.tap"),
        label: t("finale.pageName"),
        ...(credit ? { credit } : {}),
      };
    } else {
      const seat = record.seats[0];
      const rosterIds = record.seats.map((s) => s.identityCardId as string);
      // `crewLines` (a `StoryLine` per seat) is what a labeled bubble needs — some heroes have only one real line (Groot's "I am Groot.")
      // that `heroLines`' plain roster-agnostic strings can't say. No `crewLines` declared falls back to the unlabeled behaviour.
      const resolved = story?.crewLines ? crewLineForSeat(story.crewLines, 0, rosterIds) : null;
      const line = resolved?.text ?? (!story?.crewLines && story ? finaleHeroLineFor(story.heroLines, 0) : "");
      const speaker = resolved
        ? resolved.speaker.kind === "hero" || resolved.speaker.kind === "npc"
          ? resolved.speaker.name
          : ""
        : seat
          ? seatHeroName(seat.identityCardId as string)
          : "";
      spread = {
        kind: "crop",
        src: pageSrc,
        crop: pageCrop,
        bubble: seat && line ? { key: "lead", picture: null, line, speaker, focusY: 0.2 } : null,
        ...(credit ? { credit } : {}),
      };
    }
  } else {
    const heroes: FinalePanelModel[] = record.seats.map((seat, index) => ({
      key: `seat:${seat.seatNumber}`,
      picture: heroFace(input.leases, seat.identityCardId as string, seat.identityPrinting),
      line: story ? finaleHeroLineFor(story.heroLines, index) : "",
      speaker: "",
      focusY: 0.1,
    }));
    grid = {
      villain: {
        key: "villain",
        picture: sourcePicture(input.leases, campaignVillainArt(campaignId, input.lastNodeId), {
          x: 0.5,
          y: 0.2,
          centered: true,
        }),
        line: story?.villainLine ?? "",
        speaker: "",
        focusY: 0.2,
        sfx: story?.sfx ?? "",
      },
      heroes,
    };
  }
  const noExpert = view.alreadyExpert || input.closed === true;
  // "Issues" is universal (every box has a node count); every other stat is this box's own `finale.stats` declaration.
  return {
    phone: frame.phone,
    status: null,
    grid,
    spread,
    copy: {
      caption: story && !spread ? story.caption : null,
      headline: story?.headline ?? t("finale.won"),
      stats: [{ label: t("finale.issues"), value: `${view.issuesCompleted}/${view.issuesTotal}` }, ...view.stats],
      primary: {
        label: input.splash
          ? t("finale.primary.unlocks")
          : noExpert
            ? t("finale.primary.saga")
            : t("finale.primary.expert"),
        glyph: input.glyphs.primary,
      },
      reread: spread ? t("finale.rereadAll") : t("finale.reread"),
      // With the splash on the big button, the Expert campaign it used to start moves beside Reread (#1524).
      expert: input.splash && !noExpert ? t("finale.expert") : null,
      // One menu back, to the campaign list (#1521): the big button does it once Expert is already open, unless it
      // plays the unlock splash.
      back: noExpert && !input.splash ? null : t("finale.back"),
    },
    run: finaleRunModelOf({
      record,
      progress: input.runProgress,
      marketCards: marketCardIds(),
      lang: artLanguageNow(),
    }),
    moment: input.moment ?? null,
  };
}
