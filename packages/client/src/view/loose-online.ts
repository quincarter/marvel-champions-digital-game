/**
 * A table of loose cards online: whose turn, questions and news live on the title bar itself, in the log's place, so no
 * row is added under it and no card gets smaller. The order they are told in, and the strip's geometry.
 */

import type { MessageKey } from "../i18n/translate.js";
import type { BoardLayout, FormFactor, Rect } from "./layout.js";
import type { LogState } from "./log-lines.js";
import type { RoomPrompt } from "./room-prompts.js";

/**
 * Whether the title bar tells the room: a layout of loose cards, while the game is `online` (a room's game, or one being
 * watched). A game played alone and unwatched keeps the bar it has.
 */
export const barHoldsRoom = (layout: { readonly looseCards?: boolean }, online: boolean): boolean =>
  online && layout.looseCards === true;

export interface BarNoticeAction {
  readonly label: string;
  readonly primary: boolean;
  readonly onPress: () => void;
}

export interface BarNotice {
  /** What it is about: a new key drops in, the same key redraws where it was. */
  readonly key: string;
  readonly text: string;
  readonly detail: string | null;
  readonly actions: readonly BarNoticeAction[];
  /** It waits on an answer from this player. A line that asks nothing gives way to chat and leaves after a while. */
  readonly asks: boolean;
  /** Nobody is hosting until it is answered: it stands even while a ready check is up. */
  readonly urgent: boolean;
}

/**
 * Which one the strip tells now. A room's question (already in its own order, `view/room-prompts.ts`), then a new chat
 * line, and last a room line that asks nothing. A ready check is timed and drawn by its own toast in the same place, so
 * it goes first, except before a question nobody else can answer. Nothing is dropped: each stays with its source until
 * it is answered or goes, and takes the strip when what is in front of it has.
 */
export function barNoticeOf(input: {
  readonly room: BarNotice | null;
  readonly chat: BarNotice | null;
  readonly readyCheck: boolean;
}): BarNotice | null {
  const next = (input.room?.asks ? input.room : null) ?? input.chat ?? input.room;
  if (input.readyCheck && !next?.urgent) return null;
  return next;
}

const GAP = 6;
const PAD = 10;
/** Narrower than this beside the buttons and the words go over them instead. */
const MIN_TEXT = 170;
export const STRIP_LINE = 16;
const STACKED_BUTTON = 36;

/** Narrower than this and the strip would be a column of words: it takes the bar from the round chip instead. */
const BESIDE_MIN = 260;

/**
 * The strip takes the whole of the log's room, so no half of a log line shows beside it. Where that room is too narrow
 * it covers the whole of `wide` instead, so nothing on the bar is left cut in half either.
 */
export function barStripRect(
  bar: Rect,
  log: { readonly x: number; readonly right: number },
  wide: { readonly x: number; readonly right: number },
): Rect {
  const { x, right } = log.right - log.x >= BESIDE_MIN ? log : wide;
  return { x: Math.round(x), y: bar.y + 2, width: Math.round(right - x), height: bar.height - 4 };
}

/** Tall enough for a thumb: on a phone the strip hangs over the edge of the table while it is up. */
const PHONE_STRIP = 42;

/** A phone, upright or held sideways, whose bar tells the room its own way: a small tablet's upright bar is one too. */
export const isPhoneBar = (formFactor: FormFactor): boolean =>
  formFactor === "phone" || formFactor === "phoneLandscape";

/**
 * A phone's table of loose cards has a title bar of one row (`ChromeOptions.oneRow`): Report, the music, the language
 * and dark mode are in its menu.
 */
export const hasOneRowBar = ({ looseCards, formFactor }: Pick<BoardLayout, "looseCards" | "formFactor">): boolean =>
  looseCards === true && isPhoneBar(formFactor);

/** A phone's strip: the log's row (or the bar, from the round chip) as far as Chat, which stays beside it. */
export const phoneStripRect = (row: Rect, right: number): Rect => ({
  x: Math.round(row.x),
  y: Math.round(row.y),
  width: Math.round(right - row.x),
  height: PHONE_STRIP,
});

export interface NoticeLayout {
  /** The strip, grown downwards over the mat's edge when its words and buttons do not fit one row. */
  readonly box: Rect;
  readonly text: Rect;
  /** How many lines the words may take. */
  readonly lines: number;
  readonly buttons: readonly Rect[];
  /** Set in the smaller type, the note one line under the words, so the strip stays on the bar. */
  readonly tight: boolean;
}

/** The least the words take beside the buttons in the smaller type. */
const TIGHT_TEXT = 100;

/**
 * The words and buttons inside `strip`. One row when the words fit beside the buttons on two lines; else the words take
 * the strip's whole width and the buttons stand under them, so nothing is cut at any width or in any language.
 * `textWidth` is the words' length set on one line; `buttonWidths` each button's own.
 */
export function noticeLayout(
  strip: Rect,
  textWidth: number,
  buttonWidths: readonly number[],
  /** The smaller type's widths, taken before the strip grows over the table: its words alone, and each button. */
  small?: { readonly textWidth: number; readonly buttonWidths: readonly number[] },
): NoticeLayout {
  const besideOf = (widths: readonly number[]): number =>
    strip.width - PAD * 2 - widths.reduce((sum, width) => sum + width + GAP, 0);
  const row = (widths: readonly number[], beside: number, tight: boolean): NoticeLayout => {
    let right = strip.x + strip.width - 4;
    const buttons = [...widths].reverse().map((width) => {
      right -= width;
      const rect = { x: right, y: strip.y + 3, width, height: strip.height - 6 };
      right -= GAP;
      return rect;
    });
    return {
      box: strip,
      text: { x: strip.x + PAD, y: strip.y, width: beside, height: strip.height },
      lines: 2,
      buttons: buttons.reverse(),
      tight,
    };
  };
  const beside = besideOf(buttonWidths);
  if (beside >= MIN_TEXT && textWidth <= beside * 2 * 0.9) return row(buttonWidths, beside, false);
  if (small) {
    const room = besideOf(small.buttonWidths);
    if (room >= TIGHT_TEXT && small.textWidth <= room * 2 * 0.9) return row(small.buttonWidths, room, true);
  }
  const width = strip.width - PAD * 2;
  const lines = Math.min(4, Math.max(1, Math.ceil(textWidth / (width * 0.9))));
  const textHeight = Math.max(strip.height - 8, lines * STRIP_LINE + 8);
  // Buttons keep their own widths, on as many rows as they need: a label is never cut.
  const room = strip.width - 8;
  const rows: number[][] = [[]];
  let used = 0;
  buttonWidths.forEach((each, index) => {
    const w = Math.min(each, room);
    if (used > 0 && used + GAP + w > room) {
      rows.push([]);
      used = 0;
    }
    used += (used > 0 ? GAP : 0) + w;
    rows.at(-1)!.push(index);
  });
  const box = { ...strip, height: textHeight + rows.length * (STACKED_BUTTON + GAP) + 2 };
  const buttons: Rect[] = [];
  rows.forEach((row, line) => {
    let right = box.x + box.width - 4;
    for (const index of [...row].reverse()) {
      const w = Math.min(buttonWidths[index]!, room);
      right -= w;
      buttons[index] = {
        x: right,
        y: box.y + textHeight + 2 + line * (STACKED_BUTTON + GAP),
        width: w,
        height: STACKED_BUTTON,
      };
      right -= GAP;
    }
  });
  return { box, text: { x: box.x + PAD, y: box.y + 2, width, height: textHeight }, lines, buttons, tight: false };
}

/** The whose-turn line as the title bar has room for it: the teammate's ringed tag already says which hero. */
export function shortTurnKey(key: MessageKey): MessageKey {
  switch (key) {
    case "turn.theirTurn":
      return "turn.short.theirTurn";
    case "turn.waiting":
      return "turn.short.waiting";
    case "turn.away":
      return "turn.short.away";
    default:
      return key;
  }
}

/** How long a new chat line is told in the strip. */
export const CHAT_NOTICE_MS = 5000;

/** What tells one room prompt from the next. A countdown is left out, so a tick is not a new question. */
export function roomPromptKey(prompt: RoomPrompt): string {
  switch (prompt.kind) {
    case "away":
      return `away:${prompt.seat}:${prompt.vacant}`;
    case "giveBack":
      return `giveBack:${prompt.seat}`;
    case "request":
      return `request:${prompt.id}`;
    case "host": {
      const { text, claim, decline } = prompt.host;
      return `host:${claim ? `${claim.slot}/${claim.gen}` : ""}:${decline ? `${decline.slot}/${decline.gen}` : ""}:${text}`;
    }
    case "answer":
      return `answer:${prompt.what}:${prompt.status}`;
  }
}

/** A new notice slides in; a pointer press on its buttons before this long was aimed at what was there before. */
export const PRESS_ARM_MS = 450;
export const pressArmed = (shownAt: number, now: number): boolean => now - shownAt >= PRESS_ARM_MS;

/**
 * Focus and questions. Focus never moves to a question on its own: the player takes it there. Once that question is gone
 * or replaced, focus goes back to where the player left from, so a press meant for one never answers the next.
 */
export class QuestionFocus<Target extends { readonly kind: string }> {
  #key: string | null = null;
  #back: Target | null = null;

  reset(): void {
    this.#key = null;
    this.#back = null;
  }

  /** The player moved focus from `from` onto the buttons of `question`. */
  entered(question: string | null, from: Target | null): void {
    this.#key = question;
    this.#back = from;
  }

  /** The focus to set now, or `undefined` to leave it. `first` is any stop of the question's kind. */
  next(question: string | null, current: Target | null, first: Target): Target | null | undefined {
    if (current?.kind !== first.kind) {
      this.reset();
      return undefined;
    }
    if (this.#key === null) this.#key = question;
    if (this.#key === question && question !== null) return undefined;
    const back = this.#back;
    this.reset();
    return back;
  }
}

/**
 * Whether an Up press from the table goes to the question: when nothing lies further up, or what does is on the title
 * bar. `to` is null when the press found nothing. `onTable`: what it found is the table's own, so one above the bar is
 * only scrolled out of sight and is gone to first.
 */
export function upReachesQuestion(to: Rect | null, barBottom: number, toQuestion: boolean, onTable: boolean): boolean {
  return to === null || toQuestion || (!onTable && to.y + to.height <= barBottom);
}

/** Which of the team's tags has the turn's ring, or the shown hero's card when the turn's side is the one on the table. */
export function turnRingOn(input: {
  readonly turnOf: string | null;
  readonly team: readonly { readonly playerId: string; readonly eliminated?: boolean | undefined }[];
  /** The turn's seat is someone else's. */
  readonly theirs: boolean;
}): { readonly tag: number } | "card" | null {
  const { turnOf, team, theirs } = input;
  if (turnOf === null) return null;
  const tag = team.findIndex((seat) => seat.playerId === turnOf);
  if (tag >= 0) return team[tag]!.eliminated ? null : { tag };
  return theirs ? "card" : null;
}

/** The least the log's line needs to be drawn at all. */
const LOG_MIN = 90;
const TURN_MIN = 40;

/**
 * What the title bar keeps between the round chip (`from`) and the first of the standing buttons (`to`). The log's room
 * is reserved first; then the first-player words go, then the watchers' eye, then the turn's words shorten or go.
 * Widths are as drawn; 0 for what is not there.
 */
export function barRowFit(input: {
  readonly from: number;
  readonly to: number;
  readonly turn: number;
  readonly chat: number;
  readonly watch: number;
  readonly firstPlayer: number;
  /** A question or a ready check is up: the watchers' eye and the first-player words give it their room. */
  readonly asking?: boolean;
}): { readonly firstPlayer: boolean; readonly watch: boolean; readonly turn: number; readonly log: number } {
  const room = input.to - input.from;
  const chat = input.chat > 0 ? input.chat + 8 : 0;
  let { firstPlayer, watch, turn } = input;
  if (input.asking) firstPlayer = watch = 0;
  const used = (): number => firstPlayer + (turn > 0 ? turn + 16 : 6) + chat + (watch > 0 ? watch + 10 : 0);
  if (used() + LOG_MIN > room) firstPlayer = 0;
  if (used() + LOG_MIN > room) watch = 0;
  if (used() + LOG_MIN > room) {
    turn = Math.floor(turn - (used() + LOG_MIN - room));
    if (turn < TURN_MIN) turn = 0;
  }
  return { firstPlayer: firstPlayer > 0, watch: watch > 0, turn, log: room - used() };
}

/** What the log keeps before the phase is said beside whose turn it is. */
const LOG_BESIDE_PHASE = 180;

/**
 * The bar in a villain phase, whose turn line takes the place of the step that says so: with the phase after it
 * (`both` wide) where that costs nothing else on the bar and leaves the log a line worth reading, else the turn alone.
 */
export function turnAndPhaseFit(
  input: Parameters<typeof barRowFit>[0],
  both: number,
): { readonly phase: boolean; readonly fit: ReturnType<typeof barRowFit> } {
  const alone = barRowFit(input);
  const fit = barRowFit({ ...input, turn: both });
  const phase =
    fit.turn >= both &&
    fit.log >= LOG_BESIDE_PHASE &&
    fit.firstPlayer === alone.firstPlayer &&
    fit.watch === alone.watch;
  return { phase, fit: phase ? fit : alone };
}

/** A room line that left the strip stays readable as a line of the log. */
export function withRoomLine(log: LogState, id: string, words: string): LogState {
  // Marked as the room's: it names other players, so a bug report leaves it out (`view/issue-report.ts`).
  const marked = { room: true as const, ref: "ROOM", voice: "scenario" as const };
  const line = { ...marked, id, round: log.round, words, links: [], tags: [] };
  return { ...log, lines: [...log.lines, line] };
}
