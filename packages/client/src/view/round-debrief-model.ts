/**
 * The round debrief (guided mode G8 part 1, `docs/guided-mode.md` §4, tiles P07/D03): content plus layout for the
 * screen shown between the villain phase and the next round's start — a lesson checklist, one "Worth remembering"
 * line, "New on your board" unlock notes, and the guide-level control. `scenes/round-debrief.ts` draws this; this
 * module owns what to say and where things go. Only the content model and a `?screen=debrief` demo land here —
 * wiring this to actually fire at the end of a tutorial round is a separate follow-up (§4 "in flight").
 *
 * **Inputs stay small and visible** (`docs/guided-mode.md` §2's "advice uses only visible information"):
 * `lessonList` (`view/lesson-model.ts`) for the checklist, the round number, the round's own `GameEvent`s for
 * "Worth remembering", and the live `GuideLevel` for the segmented control. Nothing here reads `GameState` or
 * `EngineDeps` — every heuristic below reads printed card data (`content/pool.ts`) plus event fields a player
 * already saw happen, the same discipline `guide-hints.ts` documents for its own heuristics.
 */
import type { AnyCard } from "@mc/content";
import { settledPlayPayment, withoutAbandonedPlays, type GameEvent } from "@mc/engine";
import { CARDS_BY_ID } from "../content/pool.js";
import type { GuideLevel } from "../guide/guide-prefs.js";
import { cardNameOf } from "./card-win-name.js";
import { t } from "../i18n/translate.js";
import { logLessonOf } from "./log-gate-model.js";
import type { LessonListEntry } from "./lesson-model.js";
import { LESSON_WINDOW, lessonWindowStart } from "./lesson-window.js";
import { formFactorFor, type FormFactor, type Rect } from "./layout.js";

// ---------------------------------------------------------------------------
// Content
// ---------------------------------------------------------------------------

export type RoundDebriefLessonStatus = "done" | "upNext" | "upcoming";

export interface RoundDebriefLessonRow {
  readonly id: string;
  readonly title: string;
  readonly status: RoundDebriefLessonStatus;
  /** "Next round · Lesson 7 of 11" — only on the `upNext` row. */
  readonly subline?: string;
}

export interface RoundDebriefContent {
  /** "End of round N". */
  readonly title: string;
  /** A short, varied headline ("Nice work, recruit."). */
  readonly headline: string;
  readonly lessons: readonly RoundDebriefLessonRow[];
  /** One line from `WORTH_REMEMBERING_HEURISTICS`, or the no-notable-events fallback. */
  readonly worthRemembering: string;
  /** Unlock notes — today just the Log tab (`docs/guided-mode.md` §3.11); Flip is already live, so it's never listed. */
  readonly newOnBoard: readonly string[];
  readonly level: GuideLevel;
  /** True on the debrief shown after the run's last lesson completes — `scenes/round-debrief.ts` reads this to
   * label the primary action "Keep playing ▸" instead of "Round N ▸" (`docs/guided-mode.md` §4 G8's own nit). */
  readonly isFinal: boolean;
}

export interface RoundDebriefInput {
  readonly lessons: readonly LessonListEntry[];
  readonly round: number;
  readonly events: readonly GameEvent[];
  readonly level: GuideLevel;
  /** See `RoundDebriefContent.isFinal`. Defaults to `false` — every caller but the tutorial's own last debrief
   * (`scenes/board/guide-mount.ts#tryShowDebrief`, where `allDone` is already known) leaves this unset. */
  readonly isFinal?: boolean;
  /** The game's own card pool (`GameState.cardPool`), looked up before the built-in cards so a custom or mod card
   * played this round (a custom ally, issue #1135) is still recognized. Omitted, only the built-in cards are known. */
  readonly cardPool?: CardPoolLookup;
}

/** The game's `cardPool` record, keyed by card id. */
export type CardPoolLookup = Readonly<Record<string, AnyCard>>;

/** The game's own pool first, then the built-in cards. */
function cardOf(cardId: string, pool: CardPoolLookup | undefined): AnyCard | undefined {
  return pool?.[cardId] ?? CARDS_BY_ID.get(cardId);
}

const HEADLINES = [
  "debrief.headline.recruit",
  "debrief.headline.solid",
  "debrief.headline.hang",
  "debrief.headline.instincts",
] as const;

/** Varied but deterministic per round, so the same round always reads the same in a test or a replay. */
export function headlineFor(round: number): string {
  const index = (((round - 1) % HEADLINES.length) + HEADLINES.length) % HEADLINES.length;
  return t(HEADLINES[index] ?? HEADLINES[0]);
}

/**
 * The checklist rows, in the run's own order: a done lesson stays `"done"`, the first one that isn't becomes `"upNext"`
 * with where it stands in the run under it, and the rest are plain `"upcoming"`. A run with more lessons than the
 * screen has room for shows the few around the next one (`view/lesson-window.ts`), or its last few once all are done.
 */
export function lessonRowsOf(lessons: readonly LessonListEntry[]): readonly RoundDebriefLessonRow[] {
  const upNextIndex = lessons.findIndex((entry) => entry.status !== "done");
  const start = lessonWindowStart(lessons.length, upNextIndex < 0 ? lessons.length : upNextIndex);
  return lessons.slice(start, start + LESSON_WINDOW).map((entry, offset) => {
    const index = start + offset;
    const row = { id: entry.lesson.id, title: entry.lesson.title };
    if (entry.status === "done") return { ...row, status: "done" as const };
    if (index !== upNextIndex) return { ...row, status: "upcoming" as const };
    return {
      ...row,
      status: "upNext" as const,
      subline: t("debrief.nextRound", { n: index + 1, total: lessons.length }),
    };
  });
}

/**
 * The Log tab's own unlock note (`docs/guided-mode.md` §3.11): which lesson unlocks it, then that it is open. Flip is
 * taught before the first debrief, so it never gets a line here.
 */
export function newOnBoardLines(lessons: readonly LessonListEntry[]): readonly string[] {
  if (lessons.length === 0) return [];
  const { lesson, done } = logLessonOf(lessons);
  return [done ? t("debrief.logUnlocked") : t("debrief.logLocked", { n: lesson })];
}

// ---------------------------------------------------------------------------
// "Worth remembering" — named, tested heuristics over the round's own events (§2: visible information only).
// ---------------------------------------------------------------------------

/**
 * Ally instance ids played this round, by the ally's own printed name — from `cardPlayed`, never `GameState`. A play
 * abandoned because its cost was left unpaid (`playCostNotPaid`, #1235) was not played.
 */
function alliesPlayedThisRound(events: readonly GameEvent[], pool?: CardPoolLookup): ReadonlyMap<string, string> {
  const allies = new Map<string, string>();
  for (const event of withoutAbandonedPlays(events)) {
    if (event.type !== "cardPlayed") continue;
    const card = cardOf(event.cardId as string, pool);
    if (card?.type === "ally") allies.set(event.instanceId as string, cardNameOf(card));
  }
  return allies;
}

/** An ally played this round later declared as a defender (RRG 1.8 p. 9's defend step) — good use of the play. */
export function blockedWithAllyLine(events: readonly GameEvent[], pool?: CardPoolLookup): string | null {
  const allies = alliesPlayedThisRound(events, pool);
  for (const event of events) {
    if (event.type !== "defenderDeclared") continue;
    const name = allies.get(event.defenderInstanceId as string);
    if (name) return t("debrief.line.blocked", { name });
  }
  return null;
}

/** Attacks nobody defended this round: one landed, or a card prevented all of it every time (Backflip). */
export function undefendedAttackLine(events: readonly GameEvent[]): string | null {
  const declined = events.flatMap((event, index) => (event.type === "defenseDeclined" ? [index] : []));
  if (declined.length === 0) return null;
  const prevented = declined.every((from, n) => allPrevented(events.slice(from, declined[n + 1])));
  return t(prevented ? "debrief.line.prevented" : "debrief.line.undefended");
}

/** Whether the first attack resolved in `events` had all its damage prevented. */
function allPrevented(events: readonly GameEvent[]): boolean {
  const attack = events.find((event) => event.type === "attackResolved");
  // What became of its damage is the next word about the character it hit: dealt, or (Backflip) all prevented.
  const outcome = events.find(
    (event) =>
      (event.type === "damageDealt" || event.type === "damagePrevented") &&
      event.targetInstanceId === attack?.targetInstanceId,
  );
  return attack !== undefined && outcome?.type === "damagePrevented" && outcome.amount >= attack.damageDealt;
}

/** The main scheme gained threat this round (`threatPlaced`) with no thwart landing (`threatRemoved`) to answer it. */
export function schemeGrewUnthwartedLine(events: readonly GameEvent[]): string | null {
  const grew = events.some((event) => event.type === "threatPlaced" && event.amount > 0);
  const thwarted = events.some((event) => event.type === "threatRemoved" && event.amount > 0);
  if (!grew || thwarted) return null;
  return t("debrief.line.scheme");
}

/**
 * A card was paid for with exactly its printed cost — no resources spent past what it needed. Played, not abandoned, and
 * read as finally paid (`settledPlayPayment`: a failed resource ability's resources gone, a shortfall's cover joined;
 * #1235), not as `cardPlayed` priced it.
 */
export function paidExactlyLine(events: readonly GameEvent[], pool?: CardPoolLookup): string | null {
  const kept = new Set(withoutAbandonedPlays(events));
  for (let at = 0; at < events.length; at++) {
    const event = events[at]!;
    if (event.type !== "cardPlayed" || !kept.has(event)) continue;
    const card = cardOf(event.cardId as string, pool);
    const cost = card && "cost" in card ? card.cost : undefined;
    if (typeof cost === "number" && cost > 0 && settledPlayPayment(events, at)?.resourcesPaid === cost) {
      return t("debrief.line.paidExactly", { cost, name: cardNameOf(card!) });
    }
  }
  return null;
}

/** Priority order matches `docs/guided-mode.md` §4 G8's own list. First match wins; empty round events fall back. */
const WORTH_REMEMBERING_HEURISTICS: readonly ((
  events: readonly GameEvent[],
  pool?: CardPoolLookup,
) => string | null)[] = [blockedWithAllyLine, undefendedAttackLine, schemeGrewUnthwartedLine, paidExactlyLine];

export function worthRemembering(events: readonly GameEvent[], pool?: CardPoolLookup): string {
  for (const heuristic of WORTH_REMEMBERING_HEURISTICS) {
    const line = heuristic(events, pool);
    if (line) return line;
  }
  return t("debrief.line.clean");
}

export function roundDebriefContentOf(input: RoundDebriefInput): RoundDebriefContent {
  return {
    title: t("debrief.title", { round: input.round }),
    headline: headlineFor(input.round),
    lessons: lessonRowsOf(input.lessons),
    worthRemembering: worthRemembering(input.events, input.cardPool),
    newOnBoard: newOnBoardLines(input.lessons),
    level: input.level,
    isFinal: input.isFinal ?? false,
  };
}

// ---------------------------------------------------------------------------
// Layout — phone/tablet-portrait stacked (P07); desktop/tablet-landscape split, hero art left (D03).
// ---------------------------------------------------------------------------

export interface RoundDebriefLayout {
  readonly formFactor: FormFactor;
  /** Desktop/tabletLandscape: hero art in a left column, content on the right (D03). Phone/tabletPortrait: stacked (P07). */
  readonly wide: boolean;
  /** Left art panel on wide layouts; zero-area on narrow (no full-bleed picture on P07 — a solid header band instead). */
  readonly art: Rect;
  /** Wide only (D03): the yellow "END OF ROUND N / headline" banner over the art panel's own foot. Zero on narrow. */
  readonly banner: Rect;
  /** Narrow only (P07): the dark header band carrying the same eyebrow/headline. Zero on wide. */
  readonly header: Rect;
  /** One rect per `RoundDebriefContent.lessons` entry, in order — the `upNext` row is taller (room for its subline). */
  readonly lessonRows: readonly Rect[];
  readonly worthRemembering: Rect;
  /** Zero-area where a short phone has no room for it. */
  readonly newOnBoard: Rect;
  readonly guideLevelLabel: Rect;
  /** The three-cell segmented row; the scene divides it into `guideLevelOptions().length` equal cells. */
  readonly guideLevel: Rect;
  readonly replayLesson: Rect;
  readonly nextRound: Rect;
}

const PAD = 24;
const NARROW_PAD = 16;
const GAP = 12;
const HEADER_HEIGHT = 80;
const ROW_HEIGHT = 40;
/** Room for the next lesson's second line. */
const UP_NEXT_EXTRA = 30;
const MIN_ROW_HEIGHT = 28;
const NO_RECT: Rect = { x: 0, y: 0, width: 0, height: 0 };
const WORTH_REMEMBERING_HEIGHT = 80;
const NEW_ON_BOARD_HEIGHT = 64;
const GUIDE_LABEL_HEIGHT = 18;
const GUIDE_LEVEL_HEIGHT = 52;
const ACTION_HEIGHT = 52;
const WIDE_ART_WIDTH_RATIO = 0.4;
const CONTENT_MAX_WIDTH = 1200;

const extraOf = (row: RoundDebriefLessonRow): number => (row.status === "upNext" ? UP_NEXT_EXTRA : 0);

const lessonsHeight = (lessons: readonly RoundDebriefLessonRow[], rowHeight = ROW_HEIGHT): number =>
  lessons.reduce((sum, row) => sum + rowHeight + extraOf(row), 0);

/** The rows' height where the whole list has `room`: the usual one, or as much shorter as it takes. */
function rowHeightFor(lessons: readonly RoundDebriefLessonRow[], room: number): number {
  const each = Math.floor((room - lessonsHeight(lessons, 0)) / Math.max(1, lessons.length));
  return Math.max(MIN_ROW_HEIGHT, Math.min(ROW_HEIGHT, each));
}

function lessonRowRects(
  x: number,
  y: number,
  width: number,
  lessons: readonly RoundDebriefLessonRow[],
  rowHeight = ROW_HEIGHT,
): Rect[] {
  let cy = y;
  return lessons.map((row) => {
    const rect: Rect = { x, y: cy, width, height: rowHeight + extraOf(row) };
    cy += rect.height;
    return rect;
  });
}

/** The two buttons side by side: Replay a lesson, and the wider Round N+1. */
function actionRow(x: number, y: number, width: number, height = ACTION_HEIGHT) {
  const replay = Math.round(width * 0.42);
  return {
    replayLesson: { x, y, width: replay, height },
    nextRound: { x: x + replay + GAP, y, width: width - replay - GAP, height },
  };
}

function narrowLayout(
  width: number,
  height: number,
  formFactor: FormFactor,
  lessons: readonly RoundDebriefLessonRow[],
): RoundDebriefLayout {
  const pad = NARROW_PAD;
  const column = width - pad * 2;
  const header: Rect = { x: 0, y: 0, width, height: HEADER_HEIGHT };
  const banner: Rect = { x: 0, y: 0, width: 0, height: 0 };

  // A browser's toolbar can leave too little even for the shortest rows: what's new goes, which the next table shows.
  const withoutNew = WORTH_REMEMBERING_HEIGHT + GUIDE_LABEL_HEIGHT + 6 + GUIDE_LEVEL_HEIGHT + GAP * 3;
  const withNew = withoutNew + NEW_ON_BOARD_HEIGHT + GAP;
  const mostBelow = height - pad - ACTION_HEIGHT - HEADER_HEIGHT - GAP - lessonsHeight(lessons, MIN_ROW_HEIGHT);
  const showsNew = withNew <= mostBelow;
  const belowRows = showsNew ? withNew : withoutNew;
  // One button over the other where there is room; side by side on a short phone, with shorter rows if it takes that too.
  const stackedTop = height - pad - ACTION_HEIGHT * 2 - GAP;
  const stacked = HEADER_HEIGHT + GAP + lessonsHeight(lessons) + belowRows <= stackedTop;
  const actionsTop = stacked ? stackedTop : height - pad - ACTION_HEIGHT;
  const rowHeight = rowHeightFor(lessons, actionsTop - belowRows - HEADER_HEIGHT - GAP);

  let y = HEADER_HEIGHT + GAP;
  const lessonRows = lessonRowRects(pad, y, column, lessons, rowHeight);
  y += lessonsHeight(lessons, rowHeight) + GAP;

  const worthRemembering: Rect = { x: pad, y, width: column, height: WORTH_REMEMBERING_HEIGHT };
  y += WORTH_REMEMBERING_HEIGHT + GAP;

  const newOnBoard: Rect = showsNew ? { x: pad, y, width: column, height: NEW_ON_BOARD_HEIGHT } : NO_RECT;
  if (showsNew) y += NEW_ON_BOARD_HEIGHT + GAP;

  const guideLevelLabel: Rect = { x: pad, y, width: column, height: GUIDE_LABEL_HEIGHT };
  y += GUIDE_LABEL_HEIGHT + 6;
  const guideLevel: Rect = { x: pad, y, width: column, height: GUIDE_LEVEL_HEIGHT };

  const { replayLesson, nextRound } = stacked
    ? {
        replayLesson: { x: pad, y: actionsTop, width: column, height: ACTION_HEIGHT },
        nextRound: { x: pad, y: actionsTop + ACTION_HEIGHT + GAP, width: column, height: ACTION_HEIGHT },
      }
    : actionRow(pad, actionsTop, column);

  return {
    formFactor,
    wide: false,
    art: { x: 0, y: 0, width: 0, height: 0 },
    banner,
    header,
    lessonRows,
    worthRemembering,
    newOnBoard,
    guideLevelLabel,
    guideLevel,
    replayLesson,
    nextRound,
  };
}

/** A phone held sideways: the lessons on the left, and everything else beside them. */
function sidewaysLayout(
  width: number,
  height: number,
  formFactor: FormFactor,
  lessons: readonly RoundDebriefLessonRow[],
): RoundDebriefLayout {
  const gap = 6;
  const top = HEADER_HEIGHT + gap;
  const bottom = height - gap;
  const column = Math.floor((width - NARROW_PAD * 2 - GAP) / 2);
  const right = NARROW_PAD + column + GAP;
  const levelHeight = 46;
  const actionsTop = bottom - 44;
  const levelTop = actionsTop - gap - levelHeight;
  const labelTop = levelTop - GUIDE_LABEL_HEIGHT;
  // What is worth remembering runs to more lines than what is new.
  const roomForNew = labelTop - gap - 56 - gap - top >= 76;
  const newTop = roomForNew ? labelTop - gap - 56 : labelTop;
  return {
    formFactor,
    wide: false,
    art: { x: 0, y: 0, width: 0, height: 0 },
    banner: { x: 0, y: 0, width: 0, height: 0 },
    header: { x: 0, y: 0, width, height: HEADER_HEIGHT },
    lessonRows: lessonRowRects(NARROW_PAD, top, column, lessons, rowHeightFor(lessons, bottom - top)),
    worthRemembering: { x: right, y: top, width: column, height: newTop - gap - top },
    newOnBoard: roomForNew ? { x: right, y: newTop, width: column, height: 56 } : NO_RECT,
    guideLevelLabel: { x: right, y: labelTop, width: column, height: GUIDE_LABEL_HEIGHT },
    guideLevel: { x: right, y: levelTop, width: column, height: levelHeight },
    ...actionRow(right, actionsTop, column, 44),
  };
}

function wideLayout(
  width: number,
  height: number,
  formFactor: FormFactor,
  lessons: readonly RoundDebriefLessonRow[],
): RoundDebriefLayout {
  const artWidth = Math.round(width * WIDE_ART_WIDTH_RATIO);
  const art: Rect = { x: 0, y: 0, width: artWidth, height };
  // The yellow "END OF ROUND N / headline" banner over the art panel's own foot — the same placement
  // `guide-chooser-model.ts`'s own wide split gives its banner.
  const banner: Rect = { x: 20, y: height - 96, width: Math.min(320, artWidth - 40), height: 76 };

  const contentX = artWidth + PAD;
  const contentWidth = Math.min(CONTENT_MAX_WIDTH, width - contentX - PAD);
  const leftWidth = Math.round(contentWidth * 0.56);
  const rightWidth = contentWidth - leftWidth - GAP;
  const rightX = contentX + leftWidth + GAP;

  const header: Rect = { x: contentX, y: PAD, width: contentWidth, height: 48 };

  let leftY = header.y + header.height + GAP;
  const lessonRows = lessonRowRects(contentX, leftY, leftWidth, lessons);
  leftY += lessonsHeight(lessons) + GAP;
  const guideLevelLabel: Rect = { x: contentX, y: leftY, width: leftWidth, height: GUIDE_LABEL_HEIGHT };
  leftY += GUIDE_LABEL_HEIGHT + 6;
  const guideLevel: Rect = { x: contentX, y: leftY, width: leftWidth, height: GUIDE_LEVEL_HEIGHT };

  let rightY = header.y + header.height + GAP;
  const worthRemembering: Rect = { x: rightX, y: rightY, width: rightWidth, height: WORTH_REMEMBERING_HEIGHT };
  rightY += WORTH_REMEMBERING_HEIGHT + GAP;
  const newOnBoard: Rect = { x: rightX, y: rightY, width: rightWidth, height: NEW_ON_BOARD_HEIGHT };

  const nextRoundY = height - PAD - ACTION_HEIGHT;
  const replayLesson: Rect = { x: contentX, y: nextRoundY, width: leftWidth * 0.42, height: ACTION_HEIGHT };
  const nextRound: Rect = {
    x: contentX + leftWidth * 0.42 + GAP,
    y: nextRoundY,
    width: contentWidth - leftWidth * 0.42 - GAP,
    height: ACTION_HEIGHT,
  };

  return {
    formFactor,
    wide: true,
    art,
    banner,
    header,
    lessonRows,
    worthRemembering,
    newOnBoard,
    guideLevelLabel,
    guideLevel,
    replayLesson,
    nextRound,
  };
}

export function roundDebriefLayout(
  width: number,
  height: number,
  lessons: readonly RoundDebriefLessonRow[],
): RoundDebriefLayout {
  const formFactor = formFactorFor(width, height);
  // The smallest phones are narrower than a tablet even sideways, so they count as "phone" here.
  if (formFactor === "phoneLandscape" || (formFactor === "phone" && width > height))
    return sidewaysLayout(width, height, formFactor, lessons);
  const wide = formFactor === "desktop" || formFactor === "tabletLandscape";
  return wide ? wideLayout(width, height, formFactor, lessons) : narrowLayout(width, height, formFactor, lessons);
}

/** Every drawn content region except `art` (a picture, never content to keep clear of) — for a no-overlap test. */
export function roundDebriefLayoutRects(layout: RoundDebriefLayout): readonly Rect[] {
  return [
    layout.header,
    ...layout.lessonRows,
    layout.worthRemembering,
    layout.newOnBoard,
    layout.guideLevelLabel,
    layout.guideLevel,
    layout.replayLesson,
    layout.nextRound,
  ];
}
