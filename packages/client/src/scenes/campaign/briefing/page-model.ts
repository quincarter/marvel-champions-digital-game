/**
 * The Briefing page model: everything `views/briefing/mc-briefing-page` shows, built from the scene state. The page and its elements
 * render this and decide nothing; legality (what a deck setup refuses, what a call offers) is the engine answer, read from the
 * campaign service and the pending choice.
 */
import type { CardId } from "@mc/content";
import { campaignCardsById } from "../../../content/campaign-pool.js";
import type { DifferencesModel } from "../../../components/briefing/mc-briefing-differences/mc-briefing-differences.types.js";
import type { InPlayCard } from "../../../components/briefing/mc-briefing-in-play/mc-briefing-in-play.types.js";
import type { DecksModel } from "../../../components/briefing/mc-briefing-decks/mc-briefing-decks.types.js";
import type { HandledModel } from "../../../components/briefing/mc-briefing-handled/mc-briefing-handled.types.js";
import type { PictureLeases } from "../../../dom/picture-leases.js";
import type { CampaignRecord } from "../../../engine/campaign-storage.js";
import { t, tPlural } from "../../../i18n/translate.js";
import { campaignAccentOf } from "../../../view/campaign-accent.js";
import { briefingMomentOf } from "../../../view/campaign-moment/briefing-moment.js";
import type { BriefingMomentModel } from "../../../view/campaign-moment/briefing-moment.types.js";
import { DECK_NOTE_EXEMPT, type BriefingView } from "../../../view/campaign-briefing-model.js";
import type { CampaignFrame } from "../../../view/campaign-frame.js";
import type { WaitingPanel } from "../../../view/campaign-modular-call-model.js";
import type { BriefingPageModel } from "../../../views/briefing/mc-briefing-page/mc-briefing-page.types.js";
import { callModelOf, callShapeOf, isGenreSetPick } from "./calls/call-model.js";
import { artOf, bottomModelOf, seatPickerOf, topBarOf } from "./chrome-model.js";
import type { BriefingState } from "./context.js";
import { briefingTextIn, waitingNoteIn } from "./copy.js";
import type { BriefingHints } from "./hints.js";
import { NO_SECTIONS, poolModelOf, sectionsModelOf } from "./sections/sections-model.js";
import { currentNodeIdOf } from "../../../view/campaign-issue-pick.js";
import { issueScenarioIdOf, missionDifferencesIn } from "../../mission-guide/page-model.js";
import { issueGuideDataOf } from "./guide-data.js";
import { cardNameOf, heroNameOf } from "./names.js";
import { heroModelOf } from "./hero-model.js";
import { inPlayKnown } from "./in-play.js";
import { cardPicture, heroFace, mainSchemePicture } from "./pictures.js";
import { speakerModelOf } from "./speaker-model.js";
import { briefingViewFor } from "./view-of.js";

/** "What's different in this mission" (#1681) for the issue on the Briefing; null when nothing is written for it. */
function differencesOf(state: BriefingState, record: CampaignRecord, phone: boolean): DifferencesModel | null {
  if (!state.definition) return null;
  // Not before the issue has composed or asked its question: only then is it known whether to start open.
  if (!state.pending && !record.attempt && !state.composeFailed) return null;
  const issue = issueGuideDataOf(state.definition, record);
  if (!issue) return null;
  const points = missionDifferencesIn(issue);
  if (points.length === 0) return null;
  // Headlines only where space is short: a phone, or while a question waits under it.
  return { key: `${record.id}:${issue.nodeId}`, points, startOpen: !phone && !state.pending, guide: true };
}

/** A seat's hero by the printed English name of its hero face. */
const identityNameOf = (id: CardId): string => {
  const card = campaignCardsById().get(id);
  return card?.type === "hero_identity" ? card.hero.faceName : (card?.name ?? id);
};

/** The campaign's signature moment (#1682): what the log says before this mission. */
function momentOf(
  state: BriefingState,
  record: CampaignRecord,
  leases: PictureLeases,
  reducedMotion: boolean,
): BriefingMomentModel | null {
  // Its facts are the log's, so it stands from the first draw and through composing; only its entrance waits.
  if (!state.definition) return null;
  const held = !state.pending && !record.attempt && !state.composeFailed;
  const moment = briefingMomentOf({
    record,
    nodeId: currentNodeIdOf(record) ?? "",
    heroes: record.seats.map((seat) => ({
      name: heroNameOf(seat.identityCardId),
      cardId: seat.identityCardId,
      identity: identityNameOf(seat.identityCardId),
      face: heroFace(leases, seat.identityCardId, seat.identityPrinting),
    })),
    reducedMotion,
    cardName: cardNameOf,
    cardPicture: (id) => cardPicture(leases, id, cardNameOf(id)),
  });
  return moment && { ...moment, held };
}

/** "Justice, 40 cards", or "Justice, 40 + 3 pinned". */
function deckDetailOf(row: BriefingView["decks"][number]): string {
  const [first = "", ...rest] = row.aspectLabel;
  // A single aspect reads as a word; the short forms of two or more stay in capitals.
  const aspect = row.aspectLabel.includes("/") ? row.aspectLabel : first + rest.join("").toLocaleLowerCase();
  const count =
    row.pinnedCount > 0
      ? t("briefing.decks.pinned", { size: row.deckSize, pinned: row.pinnedCount })
      : tPlural("briefing.setCards", row.deckSize);
  return [aspect, count].filter(Boolean).join(", ");
}

function faceOfSeat(record: CampaignRecord, number: number, leases: PictureLeases) {
  const seat = record.seats.find((each) => each.seatNumber === number);
  return seat ? heroFace(leases, seat.identityCardId as string, seat.identityPrinting) : null;
}

/** A run that would not load: the top bar (Back works) and the message with Try again, independent of any record. */
function faultModelOf(frame: CampaignFrame, state: BriefingState, hints: BriefingHints): BriefingPageModel {
  return {
    phone: frame.phone,
    topBar: {
      backLabel: frame.phone ? "◂" : t("briefing.back"),
      title: t("briefing.loadFailed.title").toLocaleUpperCase(),
      right: "",
      backGlyph: hints.glyph("back"),
    },
    art: { picture: null, paneGround: "transparent" },
    plan: { hasPool: false, seatCall: false, callOwnsScroll: false },
    speaker: null,
    pool: null,
    handled: { rows: [], waiting: null },
    decks: { rows: [], note: "", waiting: null },
    sections: NO_SECTIONS,
    call: null,
    composing: null,
    actionBar: {
      mapLabel: "",
      editLabel: "",
      openLabel: "",
      canOpen: false,
      openGlyph: null,
      reason: null,
      watch: null,
    },
    strip: null,
    error: null,
    seatPicker: null,
    fault: { message: state.loadError ?? "", retry: t("briefing.retry") },
  };
}

export interface PageModelInput {
  /** The page's size, as the campaign screens lay themselves out. */
  readonly frame: CampaignFrame;
  readonly state: BriefingState;
  readonly leases: PictureLeases;
  readonly hints: BriefingHints;
  /** The app's Reduced motion setting. */
  readonly reducedMotion?: boolean;
  /** The seats whose deck setup would refuse, by the engine own check. */
  readonly deckProblems: (record: CampaignRecord) => ReadonlyMap<number, string>;
}

const WIDE_CARDS = new Set(["main_scheme", "side_scheme", "player_side_scheme"]);

/** The cards setup puts on the table, once they have been read (`in-play.ts`). */
function inPlayModelOf(record: CampaignRecord, leases: PictureLeases): readonly InPlayCard[] {
  return (inPlayKnown(record) ?? []).map((cardId) => {
    const name = cardNameOf(cardId);
    return {
      cardId,
      name,
      picture: (campaignCardsById().get(cardId)?.type === "main_scheme" ? mainSchemePicture : cardPicture)(
        leases,
        cardId,
        name,
      ),
      wide: WIDE_CARDS.has(campaignCardsById().get(cardId)?.type ?? ""),
    };
  });
}

/** The page for the state now; null before the run is loaded. */
export function pageModelOf(input: PageModelInput): BriefingPageModel | null {
  const { frame, state, leases, hints } = input;
  const record = state.record;
  if (!record) return state.loadError === null ? null : faultModelOf(frame, state, hints);
  const phone = frame.phone;
  const problems = input.deckProblems(record);
  const view = briefingViewFor(state, input.deckProblems);
  const pending = state.pending;
  const shape = pending ? callShapeOf(state, pending, phone) : { seatCall: false, ownsScroll: false };
  const plan = {
    hasPool: !!view?.pool,
    seatCall: shape.seatCall || shape.ownsScroll,
    callOwnsScroll: shape.ownsScroll,
  };
  const text = briefingTextIn();
  // What an unfilled panel says while the issue waits on a call, or is still composing.
  const genre = !!pending && isGenreSetPick(state, pending);
  const waiting = (panel: WaitingPanel): string | null =>
    view ? null : waitingNoteIn(panel, pending ? "asking" : "composing", genre);
  const rows = view ? view.handled.map((row) => text.handledRow(row)) : [];
  // No between-games row is not "nothing": the issue's own setup instructions are carried out when it opens.
  const onOpen = rows.length === 0 && (record.attempt?.input.instructions?.length ?? 0) > 0;
  const handled: HandledModel = {
    rows,
    waiting: waiting("handled"),
    ...(onOpen ? { none: t("briefing.handled.onOpen") } : {}),
  };
  const decks: DecksModel = {
    rows: view
      ? view.decks.map((row) => ({
          seat: row.seatNumber,
          name: row.heroName,
          detail: deckDetailOf(row),
          picture: faceOfSeat(record, row.seatNumber, leases),
          edit: t("briefing.deckEdit"),
          problem: row.problem ? text.deckProblem(row.problem) : null,
        }))
      : [],
    note: text.deckNote(view?.deckNote ?? DECK_NOTE_EXEMPT),
    waiting: waiting("decks"),
  };
  const bottom = bottomModelOf(state, record, problems, hints.glyph("open"), phone);
  return {
    phone,
    reducedMotion: input.reducedMotion ?? false,
    accent: campaignAccentOf(record.campaignId as string),
    ...(state.definition ? { openingKey: `${record.id}:${currentNodeIdOf(record)}` } : {}),
    topBar: {
      ...topBarOf(state, record, frame, hints.glyph("back")),
      ...(state.definition && issueScenarioIdOf(state.definition, currentNodeIdOf(record)) !== null
        ? { guideLabel: t("missionGuide.title") }
        : {}),
    },
    art: artOf(record, leases),
    hero: heroModelOf(record.campaignId as string, state.story, state.issueNumber, leases),
    ...(view ? { inPlay: inPlayModelOf(record, leases) } : {}),
    plan,
    moment: plan.seatCall ? null : momentOf(state, record, leases, input.reducedMotion ?? false),
    speaker: plan.seatCall ? null : speakerModelOf(state, leases),
    differences: plan.seatCall ? null : differencesOf(state, record, phone),
    pool: plan.hasPool && view?.pool ? poolModelOf(view.pool, leases) : null,
    handled,
    decks,
    sections: plan.seatCall ? NO_SECTIONS : sectionsModelOf(state, view, leases, phone),
    call: pending ? callModelOf({ state, pending, leases, hints, phone }) : null,
    composing: !pending && state.composing ? t("briefing.composing") : null,
    ...bottom,
    retry: state.composeFailed ? t("briefing.retry") : null,
    seatPicker: seatPickerOf(state, record),
  };
}
