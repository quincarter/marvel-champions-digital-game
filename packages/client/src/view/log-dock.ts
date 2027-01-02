/**
 * Where the game log opens and what it reads (issue #550). The log is no longer a panel on the table: the title bar
 * carries its latest line, and pressing that line (or the log's key, or holding View) opens a larger view with room to
 * read it. On the long table it docks beside the table the way the villain phase does, so the table stays live; on the
 * small screens it takes the table's place, between the title bar and the hand. Pure: the scenes draw into what this
 * says.
 */
import { t } from "../i18n/translate.js";
import type { BoardLayout, FormFactor, Rect } from "./layout.js";
import { plainLogLine, type LogEntry, type LogState } from "./log-lines.js";
import { linksByName, msg, shownLine, wordingKey, wordingNow } from "./log-words.js";
import type { LogCardMention } from "./log-card-mentions.js";

/** The docked log's width: a bit more than a third of the screen, within readable bounds. */
export function logDockWidthFor(viewportWidth: number, looseCards = false): number {
  // The tables of loose cards draw it as one narrow column of rows (#659).
  return Math.round(Math.min(looseCards ? 424 : 640, Math.max(360, viewportWidth * 0.36)));
}

/** The panel beside the table, from the title bar down. */
export function logDockRect(layout: BoardLayout, dockWidth: number): Rect {
  const { chrome } = layout.zones;
  const top = chrome.y + chrome.height;
  return {
    x: layout.tableWindow.x + layout.tableWindow.width,
    y: top,
    width: dockWidth,
    height: layout.viewport.y + layout.viewport.height - top,
  };
}

/**
 * Where the open log lies, on the player's turn and over a villain phase docked along the foot (`layout` drawn with it
 * open). The tables of loose cards give it a small screen whole, under the bar (#659), unless `keepClear`: a replay's
 * controls, or the banner of a decision that stepped aside, stay in reach round it.
 */
export function openLogRect(layout: BoardLayout, dockWidth: number, keepClear: boolean): Rect {
  if (!layout.looseCards || !layout.smallScreen || keepClear) return layout.zones.log ?? logDockRect(layout, dockWidth);
  const { viewport } = layout;
  const top = layout.zones.chrome.y + layout.zones.chrome.height;
  return { x: viewport.x, y: top, width: viewport.width, height: viewport.y + viewport.height - top };
}

export interface LogType {
  /** The lines themselves. */
  readonly body: number;
  /** The "R3.5" reference over each line. */
  readonly ref: number;
}

/** The log's type: sized for a phone at arm's length up to a TV across a room. */
export function logTypeFor(formFactor: FormFactor): LogType {
  switch (formFactor) {
    case "desktop":
      return { body: 18, ref: 13 };
    case "tabletLandscape":
    case "tabletPortrait":
      return { body: 17, ref: 13 };
    default:
      return { body: 16, ref: 12 };
  }
}

export interface LogTicker {
  /** What the title bar's line says. */
  readonly text: string;
  /** False during a lesson that keeps the log locked: the line says why and presses do nothing. */
  readonly enabled: boolean;
}

/** The title bar's line: the newest log line, or why the log is shut in a lesson. */
export function logTickerOf(
  log: LogState,
  gate: { readonly locked: boolean; readonly reason: string | null },
): LogTicker {
  if (gate.locked) {
    return {
      text: gate.reason ? t("lesson.logLocked", { reason: gate.reason }) : t("lesson.logLockedHere"),
      enabled: false,
    };
  }
  // The line has no room for status chips, so it says the status in words ("Rhino is" alone names none).
  const newest = log.lines.at(-1);
  return {
    text: newest ? plainLogLine(shownLine(newest)).text : "What happens at the table is written here.",
    enabled: true,
  };
}

/** A beat the villain phase has shown, for the log while the phase replays. */
export interface ShownBeat {
  readonly step: number;
  readonly text: string;
  /** The card names `text` prints (`log-card-mentions.ts`). */
  readonly cards?: readonly LogCardMention[];
}

/**
 * The beats the log may show. A facedown encounter card waiting on its flip, or turning over, is already the cursor's
 * current beat, which names it: the rail hides that beat, so the log does too (issue #311).
 */
export const shownBeatsOf = (beats: readonly ShownBeat[], facedownPending: boolean): readonly ShownBeat[] =>
  facedownPending ? beats.slice(0, -1) : beats;

/** An attack's or scheme's line without what came of it while what tells it is still to be shown. */
function withoutComing(line: LogEntry, shown: readonly LogEntry[], coming: readonly LogEntry[]): LogEntry {
  const { facts } = line;
  if (!facts || (facts.role?.is !== "attack" && facts.role?.is !== "scheme") || !facts.role.came) return line;
  const teller = facts.role.is === "attack" ? "prevented" : "threat";
  const waits = coming.some(
    (each) => each.facts?.of === facts.of && each.facts?.role?.is === teller && !shown.includes(each),
  );
  if (!waits) return line;
  const { came: _came, ...role } = facts.role;
  return { ...line, facts: { ...facts, role } };
}

let lastShown: {
  readonly log: LogState;
  readonly live: LogState | undefined;
  readonly key: string;
  readonly shown: LogState;
} | null = null;

/**
 * The log for the view opened inside a villain phase. While the phase replays, the table's log waits where the phase
 * began so it can't give away a card the rail has not shown (issue #311). Reading it there would stop short of the very
 * thing the player went to look up, so the beats the rail has shown follow it.
 *
 * With `live`, the log as the engine has it, a beat it has a line for is that line, with its picture and amount: only
 * lines whose words the rail has already shown, in the order it showed them.
 */
export function logWithShownBeats(
  log: LogState,
  round: number,
  beats: readonly ShownBeat[],
  live?: LogState,
): LogState {
  if (beats.length === 0) return log;
  // The same answer while nothing changed: the table asks on every draw, and the rows are worked out per list of lines.
  const key = `${round} ${wordingKey(wordingNow())} ${beats.map((beat) => beat.text).join("\n")}`;
  if (lastShown && lastShown.log === log && lastShown.live === live && lastShown.key === key) return lastShown.shown;
  // A beat is already worded: it is kept as its text, its links by name.
  const coming = live ? live.lines.slice(live.lines.findIndex((line) => line.id === log.lines.at(-1)?.id) + 1) : [];
  let next = 0;
  const lineOf = (beat: ShownBeat): LogEntry | null => {
    const at = coming.findIndex((line, index) => index >= next && plainLogLine(shownLine(line)).text === beat.text);
    if (at < 0) return null;
    next = at + 1;
    return coming[at]!;
  };
  const shown = beats.map(
    (beat, index): LogEntry =>
      lineOf(beat) ?? {
        id: `phase-beat-${index}`,
        ref: `R${round} · step ${beat.step}`,
        round,
        words: beat.text,
        links: linksByName(beat.text, beat.cards ?? []),
        tags: [],
        voice: "villain",
        ...(live ? { facts: { heading: msg("logLine.row.villainPhase", { round }), kinds: [] } } : {}),
      },
  );
  const whole = { ...log, lines: [...log.lines, ...shown.map((line) => withoutComing(line, shown, coming))] };
  lastShown = { log, live, key, shown: whole };
  return whole;
}
