/**
 * The Briefing page model: everything `views/briefing/mc-briefing-page` shows, built from the scene state. The page and its elements
 * render this and decide nothing; legality (what a deck setup refuses, what a call offers) is the engine answer, read from the
 * campaign service and the pending choice.
 */
import type { DifferencesModel } from "../../../components/briefing/mc-briefing-differences/mc-briefing-differences.types.js";
import type { DecksModel } from "../../../components/briefing/mc-briefing-decks/mc-briefing-decks.types.js";
import type { HandledModel } from "../../../components/briefing/mc-briefing-handled/mc-briefing-handled.types.js";
import type { PictureLeases } from "../../../dom/picture-leases.js";
import type { CampaignRecord } from "../../../engine/campaign-storage.js";
import { t } from "../../../i18n/translate.js";
import { DECK_NOTE_EXEMPT, type BriefingView } from "../../../view/campaign-briefing-model.js";
import { currentNodeIdOf, issueVillainOf } from "../../../view/campaign-issue-pick.js";
import { balancedTogglesIn } from "../../../view/mission-guide.js";
import { missionDifferencesOf } from "../../../view/mission-differences-model.js";
import { issueScenarioIdOf } from "../../mission-guide/page-model.js";
import type { CampaignFrame } from "../../../view/campaign-frame.js";
import type { WaitingPanel } from "../../../view/campaign-modular-call-model.js";
import type { BriefingPageModel } from "../../../views/briefing/mc-briefing-page/mc-briefing-page.types.js";
import { callModelOf, callShapeOf, isGenreSetPick } from "./calls/call-model.js";
import { artOf, bottomModelOf, seatPickerOf, topBarOf } from "./chrome-model.js";
import type { BriefingState } from "./context.js";
import { briefingTextIn, waitingNoteIn } from "./copy.js";
import type { BriefingHints } from "./hints.js";
import { NO_SECTIONS, poolModelOf, sectionsModelOf } from "./sections/sections-model.js";
import { speakerModelOf } from "./speaker-model.js";
import { briefingViewFor } from "./view-of.js";

/** "What's different in this mission" (#1681) for the issue on the Briefing; null when nothing is written for it. */
function differencesOf(state: BriefingState, record: CampaignRecord, phone: boolean): DifferencesModel | null {
  if (!state.definition) return null;
  // Not before the issue has composed or asked its question: only then is it known whether to start open.
  if (!state.pending && !record.attempt && !state.composeFailed) return null;
  const nodeId = currentNodeIdOf(record);
  const scenarioId = issueScenarioIdOf(state.definition, nodeId);
  if (nodeId === null || scenarioId === null) return null;
  const points = missionDifferencesOf({
    campaignId: record.campaignId as string,
    nodeId,
    scenarioId,
    inCampaign: true,
    shared: record.shared,
    modes: { ...record.modes, ...record.issueModes },
    seats: record.seats.length,
    toggles: balancedTogglesIn(record),
    villain: issueVillainOf(record, nodeId) ?? undefined,
    instructions: (record.attempt?.input.instructions ?? []).map((each) => each.instructionId),
  });
  if (points.length === 0) return null;
  // Headlines only where space is short: a phone, or while a question waits under it.
  return { key: `${record.id}:${nodeId}`, points, startOpen: !phone && !state.pending, guide: true };
}

const countOf = (row: BriefingView["decks"][number]): string =>
  row.pinnedCount > 0 ? t("briefing.decks.pinned", { size: row.deckSize, pinned: row.pinnedCount }) : `${row.deckSize}`;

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
    actionBar: { editLabel: "", openLabel: "", canOpen: false, openGlyph: null, reason: null, watch: null },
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
          title: `${row.heroName.toLocaleUpperCase()} · ${row.aspectLabel}`,
          count: countOf(row),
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
    ...(state.definition ? { openingKey: `${record.id}:${currentNodeIdOf(record)}` } : {}),
    topBar: {
      ...topBarOf(state, record, frame, hints.glyph("back")),
      ...(state.definition && issueScenarioIdOf(state.definition, currentNodeIdOf(record)) !== null
        ? { guideLabel: t("missionGuide.title") }
        : {}),
    },
    art: artOf(record, leases),
    plan,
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
