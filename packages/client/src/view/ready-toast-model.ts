/**
 * The room ready check's toast, as pure data (#1490): what `ReadyCheckView` (`view/ready-check-model.ts`) becomes in the
 * chrome `mc-toast` (`ReadyToast`), where it stands (top right of a room screen, or one line over the Board's own chrome
 * during a game so it covers no card), what the pad answers it with, how long an ended check lingers, which keys answer
 * it and when its sound plays. `scenes/room-ready-toast.ts` draws nothing itself: it publishes these. Words are
 * translated here from codes, never in the view model. Advice only; nothing here touches a game.
 */
import type { ChromeBox, ReadyToast, ReadyToastButton, ReadyToastRow, ToastAnchor } from "@mc/ui";
import type { MessageKey, Params } from "../i18n/translate.js";
import type { ReadyCheckStatus, RoomState } from "../live/room-state.js";
import { GAMEPAD_BUTTON, type GamepadIntent } from "./gamepad.js";
import type { Rect } from "./layout.js";
import { readyCheckView, type ReadyCheckView } from "./ready-check-model.js";
import { shortcutCaps, shortcutsFor, type KeyboardHand, type ShortcutId } from "./input-shortcuts.js";
import { ROOM_TOAST_IN_MS, roomToastRects } from "./room-toast.js";

export type Say = (key: MessageKey, params?: Params) => string;

export const READY_TOAST_KEY = "ready-check";

/** How long an ended check stays up, in ms, by how it ended and who is looking. Absent: it closes at once. */
export const READY_LINGER_GUEST_MS = 4000;
export const READY_LINGER_HOST_MS = 10_000;
export const READY_LINGER_CANCELLED_MS = 3000;
const OUT_MS = 260;

/** What a ready check toast shows, without its place (`ToastBase`). */
export type ReadyToastContent = Pick<
  ReadyToast,
  "heading" | "detail" | "count" | "time" | "fraction" | "rows" | "buttons" | "closeName"
>;

/** The glyph drawn beside the first and the second button: a key or a pad button's label, or null for none (touch). */
export interface ReadyGlyphs {
  readonly first: string | null;
  readonly second: string | null;
}
export const NO_GLYPHS: ReadyGlyphs = { first: null, second: null };

/**
 * The keys: three shortcuts of the one table (`readyFirst`, `readySecond`, `readyClose` in `view/input-shortcuts.ts`),
 * matched by physical key like every other, each hand with the ones its own map leaves free, so a press never also does
 * something on the board, the chrome or the joined / left toast. The first and the second answer the first and the second
 * button; the third is the bar's x.
 */
const READY_SHORTCUTS = ["readyFirst", "readySecond", "readyClose"] as const satisfies readonly ShortcutId[];
export type ReadyKeySlot = 0 | 1 | 2;

/** Which button a keydown presses under `hand`, or null: 0 the first, 1 the second, 2 the close (x) the bar carries. */
export function readyKeySlot(event: Parameters<typeof shortcutsFor>[0], hand: KeyboardHand): ReadyKeySlot | null {
  const ids = shortcutsFor(event, hand);
  const slot = READY_SHORTCUTS.findIndex((id) => ids.includes(id));
  return slot < 0 ? null : (slot as ReadyKeySlot);
}

/** The caps drawn beside the first or the second button under `hand`: its key's label. */
export function readyKeyGlyph(slot: 0 | 1, hand: KeyboardHand): string {
  return shortcutCaps(READY_SHORTCUTS[slot], hand).join("+");
}

/**
 * The pad buttons that answer the toast, by action. X and R3 only: face buttons and a stick press that are rare beside a
 * ready check (the guide's focus toggle, Expand on a decision popup). While the toast shows it claims them
 * (`view/pad-claim.ts`), so a press answers here and never also does what it means on the screen under it. Cancel and
 * Ask again have no button: they act on everyone, so they stay a tap or a key. R3 also closes the bar over a game once it
 * is answered (the host's running bar has no Not yet, so the press is never shared; a guest's R3 stays Not yet).
 */
export const READY_PAD_BUTTON: Readonly<Partial<Record<ReadyAction, number>>> = {
  ready: GAMEPAD_BUTTON.x,
  "not-yet": GAMEPAD_BUTTON.r3,
  close: GAMEPAD_BUTTON.r3,
};

/** The pad's L3 opens and closes the status box while the in-game bar can (it claims L3, which is the discard pile's). */
export const READY_STATUS_PAD_BUTTON = GAMEPAD_BUTTON.l3;

/** The action a pad intent (the one its button means: X is `toggleGuide`, R3 `expand`) answers among `buttons`, or null. */
export function readyPadAction(
  intent: GamepadIntent,
  buttons: ReadonlyArray<{ readonly action: string }>,
): ReadyAction | null {
  const meaning = intent === "toggleGuide" ? GAMEPAD_BUTTON.x : intent === "expand" ? GAMEPAD_BUTTON.r3 : null;
  if (meaning === null) return null;
  for (const { action } of buttons) {
    if (READY_PAD_BUTTON[action as ReadyAction] === meaning) return action as ReadyAction;
  }
  return null;
}

const STATUS_KEY: Readonly<Record<ReadyCheckStatus, MessageKey>> = {
  waiting: "room.ready.status.waiting",
  ready: "room.ready.status.ready",
  "not-yet": "room.ready.status.notYet",
  "no-answer": "room.ready.status.noAnswer",
  away: "room.ready.status.away",
  "cannot-answer": "room.ready.status.cannotAnswer",
};
/** The asker is shown as asking, whatever they count as in the tally (the host's seats count as ready). */
const ASKING_KEY: MessageKey = "room.ready.status.asking";

const TONE: Readonly<Record<ReadyCheckStatus, ReadyToastRow["tone"]>> = {
  waiting: "waiting",
  ready: "ready",
  "not-yet": "not-yet",
  "no-answer": "none",
  away: "away",
  "cannot-answer": "none",
};

/** The button actions the scene raises: which command each calls is the scene's. */
export type ReadyAction = "ready" | "not-yet" | "cancel" | "ask-again" | "close";

const button = (
  action: ReadyAction,
  label: string,
  primary: boolean,
  glyph: string | null,
  selected = false,
): ReadyToastButton => ({ action, label, selected, primary, glyph });

const rowsOf = (view: ReadyCheckView, say: Say): ReadyToastRow[] =>
  view.people.map((p) => ({
    key: p.holder,
    name: p.name,
    status: say(p.asker ? ASKING_KEY : STATUS_KEY[p.status]),
    tone: TONE[p.status],
  }));

const countOf = (view: ReadyCheckView, say: Say, short = false): string =>
  say(short ? "room.ready.countShort" : "room.ready.count", { ready: view.readyCount, asked: view.askedCount });

/** How long a check that has ended lingers for this device, in ms, or null when it closes at once. */
export function readyLingerMs(view: ReadyCheckView): number | null {
  if (view.ended === null) return null;
  if (view.mine.asker) {
    if (view.ended === "all-ready" || view.ended === "timeout") return READY_LINGER_HOST_MS;
    return view.ended === "cancelled" ? READY_LINGER_CANCELLED_MS : null;
  }
  return view.mine.asked && view.ended === "all-ready" ? READY_LINGER_GUEST_MS : null;
}

/**
 * The toast's words and buttons for this device, or null when it shows nothing: a spectator, a watch-only viewer, an
 * empty seat, a build that cannot answer, or a check that ended in a way this device does not hear about.
 */
export function readyToastContent(
  view: ReadyCheckView,
  say: Say,
  glyphs: ReadyGlyphs = NO_GLYPHS,
  compact = false,
  short = false,
): ReadyToastContent | null {
  const full = fullContent(view, say, glyphs);
  return full && compact ? compacted(full, view, say, short) : full;
}

/**
 * The status box that drops under the in-game bar when the player asks for it (#1490): the heading, the count over
 * everyone's rows (the same rows the lobby toast draws), and the close; no buttons and no clock, which stay on the bar.
 * Null once the check has ended or when there are no rows to show.
 */
export function readyStatusContent(view: ReadyCheckView, say: Say): ReadyToastContent | null {
  if (view.ended !== null) return null;
  const full = fullContent(view, say, NO_GLYPHS);
  if (!full || full.rows.length === 0) return null;
  return {
    heading: full.heading,
    detail: null,
    count: countOf(view, say),
    time: null,
    fraction: null,
    rows: full.rows,
    buttons: [],
    closeName: say("room.ready.close"),
  };
}

/**
 * The one-line version for the bar over a game's top bar: no rows, so each answer is told in words in the detail
 * instead (the count, then who said Not yet; on time up, who did not answer), and a guest's open prompt drops its
 * sentence (the buttons say what is asked and the one pressed says what was answered).
 */
function compacted(content: ReadyToastContent, view: ReadyCheckView, say: Say, short: boolean): ReadyToastContent {
  const { mine } = view;
  // A guest's bar has no room for rows either: it tells the count (the short form on a narrow bar, where the long one
  // is cut: "1/2 ready").
  let detail: string | null = mine.asker ? null : view.running ? countOf(view, say, short) : (content.count ?? null);
  if (mine.asker && view.ended !== "cancelled") {
    detail = content.detail;
    if (view.running) {
      const notYet = view.people
        .filter((p) => p.status === "not-yet")
        .map((p) => `${p.name || "?"}: ${say(STATUS_KEY["not-yet"])}`);
      detail = [countOf(view, say, short), ...notYet].join(" · ");
    }
  }
  return { ...content, detail, count: null, rows: [] };
}

/**
 * What a pad intent answers, with the close counted after the buttons: `closeName` is the bar's x when the content has
 * one (no button of its own, so it is not among `content.buttons`).
 */
export function readyPadActionOf(
  intent: GamepadIntent,
  content: Pick<ReadyToastContent, "buttons" | "closeName">,
): ReadyAction | null {
  const actions: Array<{ readonly action: string }> = [...content.buttons];
  if (content.closeName !== null) actions.push({ action: "close" });
  return readyPadAction(intent, actions);
}

/** The pad buttons the content claims: those of its buttons and its close. */
export function readyPadClaims(content: Pick<ReadyToastContent, "buttons" | "closeName">): number[] {
  const actions: string[] = content.buttons.map((b) => b.action);
  if (content.closeName !== null) actions.push("close");
  return actions.flatMap((action) => READY_PAD_BUTTON[action as ReadyAction] ?? []);
}

function fullContent(view: ReadyCheckView, say: Say, glyphs: ReadyGlyphs): ReadyToastContent | null {
  const { mine } = view;
  if (!mine.asked && !mine.asker) return null;
  const close = say("room.ready.close");
  if (mine.asker) {
    if (view.running) {
      return {
        heading: say("room.ready.heading"),
        detail: countOf(view, say),
        count: null,
        time: say("room.ready.left", { seconds: view.secondsLeft }),
        fraction: fractionOf(view),
        rows: rowsOf(view, say),
        buttons: [button("cancel", say("room.ready.cancel"), false, glyphs.first)],
        // Put away while the check runs (it keeps running; a new check brings the toast back), in a game or out of one.
        closeName: close,
      };
    }
    if (readyLingerMs(view) === null) return null;
    const again = [
      button("ask-again", say("room.ready.askAgain"), true, glyphs.first),
      button("close", close, false, glyphs.second),
    ];
    if (view.ended === "cancelled") {
      return {
        heading: say("room.ready.cancelled"),
        detail: null,
        count: null,
        time: null,
        fraction: null,
        rows: [],
        buttons: [],
        closeName: null,
      };
    }
    const silent = view.people.filter((p) => p.status === "no-answer").map((p) => p.name || "?");
    const timedOut = view.ended === "timeout";
    return {
      heading: say(timedOut ? "room.ready.timeUp" : "room.ready.everyone"),
      detail:
        timedOut && silent.length > 0
          ? say("room.ready.noAnswerFrom", { names: silent.join(", ") })
          : countOf(view, say),
      count: null,
      time: null,
      fraction: null,
      rows: rowsOf(view, say),
      buttons: again,
      closeName: null,
    };
  }
  if (view.running) {
    if (!mine.mayAnswer) return null;
    const asker = view.people.find((p) => p.asker)?.name.trim() ?? "";
    const ask = asker ? say("room.ready.ask", { name: asker }) : say("room.ready.askHost");
    const said =
      mine.answer === null
        ? null
        : say("room.ready.yourAnswer", {
            answer: say(mine.answer === "ready" ? "room.ready.status.ready" : "room.ready.status.notYet"),
          });
    return {
      heading: say("room.ready.heading"),
      detail: said ? `${ask} ${said}` : ask,
      // Everyone sees how the table stands, before and after answering, as the host does.
      count: countOf(view, say),
      time: say("room.ready.left", { seconds: view.secondsLeft }),
      fraction: fractionOf(view),
      rows: rowsOf(view, say),
      buttons: [
        button("ready", say("room.ready.yes"), true, glyphs.first, mine.answer === "ready"),
        button("not-yet", say("room.ready.notYet"), false, glyphs.second, mine.answer === "not-yet"),
      ],
      // A guest may put it away once they have answered; before that it stays up to be answered.
      closeName: mine.answer === null ? null : close,
    };
  }
  if (readyLingerMs(view) === null) return null;
  return {
    heading: say("room.ready.everyone"),
    detail: null,
    count: countOf(view, say),
    time: null,
    fraction: null,
    rows: rowsOf(view, say),
    buttons: [],
    closeName: close,
  };
}

const fractionOf = (view: ReadyCheckView): number =>
  view.durationSeconds <= 0 ? 0 : Math.min(1, Math.max(0, view.secondsLeft / view.durationSeconds));

const SCREEN_GUTTER = 8;
/** The most of the screen's height the toast may take outside a game. */
const MAX_SHARE = 0.8;

/**
 * Where the toast stands outside a game (the lobby, the deck picker, Play online): in the room toasts' column
 * (`roomToastRects`: top right on a desktop or tablet, full width less the gutters on a phone), under the `stacked`
 * room toasts up now so the two never overlap. The panel is as tall as its words (the layer anchors it by `y`), so
 * `height` is the most it may take: down to the foot of the screen (at most 80% of its height), where its rows scroll.
 */
export function readyToastBox(width: number, height: number, stacked: number): ChromeBox {
  const slot = roomToastRects(width, stacked + 1)[stacked]!;
  // Never the whole screen: past this its rows scroll inside their box.
  const room = Math.min(height - slot.y - SCREEN_GUTTER, Math.round(height * MAX_SHARE));
  return { x: slot.x, y: slot.y, width: slot.width, height: Math.max(0, room) };
}

/** Where and how the toast is drawn: `compact` in the Board's slot during a game, else the room toasts' column. */
export interface ReadyToastPlace {
  readonly anchor: ToastAnchor;
  readonly box: ChromeBox;
  readonly compact: boolean;
}

/** The bar is narrower than this: it tells the count in its short form. */
export const READY_NARROW_BAR = 420;

/**
 * Where the status box stands: directly under the bar, as wide as the bar (between 300 and 420 px where the screen has them,
 * kept inside the screen), as tall as its rows up to half the screen, where they scroll inside it.
 */
export function readyStatusBox(bar: Rect, width: number, height: number): ChromeBox {
  const w = Math.min(Math.min(Math.max(bar.width, 300), 420), width - SCREEN_GUTTER * 2);
  const x = Math.max(SCREEN_GUTTER, Math.min(bar.x, width - SCREEN_GUTTER - w));
  const y = bar.y + bar.height + 2;
  return { x, y, width: w, height: Math.max(0, Math.min(height - y - SCREEN_GUTTER, Math.round(height * 0.5))) };
}

export function readyToastPlace(width: number, height: number, stacked: number, barSlot: Rect | null): ReadyToastPlace {
  if (barSlot) return { anchor: "box", box: { ...barSlot }, compact: true };
  return { anchor: "top", box: readyToastBox(width, height, stacked), compact: false };
}

/**
 * One moment of the toast: it fades and slides in over `ROOM_TOAST_IN_MS` like the room toasts, and an ended check fades
 * out over its last 260 ms (`leftMs`: what remains of its linger, null while it has no end in sight). Reduced motion:
 * neither. `slide` is 1 fully off to the side (a phone's comes down from above, the scene reads which).
 */
export function readyToastFrame(
  shownMs: number,
  leftMs: number | null,
  reducedMotion: boolean,
): { readonly alpha: number; readonly slide: number } {
  if (reducedMotion) return { alpha: 1, slide: 0 };
  const into = Math.min(1, Math.max(0, shownMs) / ROOM_TOAST_IN_MS);
  const out = leftMs === null ? 1 : Math.min(1, Math.max(0, leftMs) / OUT_MS);
  return { alpha: into * out, slide: (1 - into) * (1 - into) };
}

/**
 * What this device has done with the check on screen: when it first showed, when it was seen to end, and whether the
 * player put it away. Times are on whatever clock the caller passes (`performance.now`). A different check id, or the
 * same id in another room, starts over; no check at all (a dropped line that resends the same running check on
 * reconnect) keeps everything, so a bar put away stays away.
 *
 * Putting it away hides the running bar only: when the check ends, its outcome (Everyone is ready, no answer from ...)
 * shows for its linger anyway, and closing that outcome closes it for good.
 */
export class ReadyToastTracker {
  #id: number | null = null;
  #room: string | null = null;
  #shownAt = 0;
  #endedAt: number | null = null;
  #closedRunning = false;
  #closedEnded = false;
  #statusOpen = false;

  /** Syncs with the view at `now` in room `room`; null (no check right now) changes nothing. */
  update(view: ReadyCheckView | null, now: number, room: string | null = null): void {
    if (!view) return;
    if (view.id !== this.#id || room !== this.#room) {
      this.#id = view.id;
      this.#room = room;
      this.#shownAt = now;
      this.#endedAt = null;
      this.#closedRunning = false;
      this.#closedEnded = false;
      this.#statusOpen = false;
    }
    if (view.ended !== null) this.#statusOpen = false;
    if (view.ended !== null && this.#endedAt === null) this.#endedAt = now;
    // A guest put away after answering is asked again once their answer is cleared (a deck change): it comes back.
    if (view.ended === null && view.mine.mayAnswer && view.mine.answer === null) this.#closedRunning = false;
  }

  /** Forgets everything: the player left the room. */
  reset(): void {
    this.#id = null;
    this.#room = null;
    this.#endedAt = null;
    this.#closedRunning = false;
    this.#closedEnded = false;
    this.#statusOpen = false;
  }

  /**
   * The status box under the in-game bar (#1490): it opens only when the player asks (the bar's words, the key or the pad
   * button) and closes on that again, its x, the bar being put away or the check ending. Never open by itself.
   */
  toggleStatus(): void {
    this.#statusOpen = !this.#statusOpen;
  }

  closeStatus(): void {
    this.#statusOpen = false;
  }

  /** Whether the status box is asked for now: open, for this check, which has not ended. */
  statusOpen(view: ReadyCheckView | null): boolean {
    return this.#statusOpen && view !== null && view.id === this.#id && view.ended === null && !this.#closedRunning;
  }

  /** The player closed the toast (its close button, or the Close key): the running bar, or once it ended, its outcome. */
  close(): void {
    this.#statusOpen = false;
    if (this.#endedAt === null) this.#closedRunning = true;
    else this.#closedEnded = true;
  }

  /** Whether the toast is up for `view` at `now`: not closed in this phase, with content, and an ended check within its linger. */
  shows(view: ReadyCheckView | null, now: number, say: Say): boolean {
    if (view === null || this.#id !== view.id) return false;
    if (view.ended === null ? this.#closedRunning : this.#closedEnded) return false;
    return this.#contentUp(view, now, say);
  }

  #contentUp(view: ReadyCheckView, now: number, say: Say): boolean {
    if (readyToastContent(view, say) === null) return false;
    const left = this.lingerLeft(view, now);
    return left === null || left > 0;
  }

  /** What is left of an ended check's linger in ms, or null while it runs. */
  lingerLeft(view: ReadyCheckView, now: number): number | null {
    if (view.ended === null) return null;
    const linger = readyLingerMs(view) ?? 0;
    return linger - (now - (this.#endedAt ?? now));
  }

  shownMs(now: number): number {
    return now - this.#shownAt;
  }
}

/**
 * When the ready check's sound plays, once per check: for a seated guest when a new running check that asks them
 * arrives, and for the host when the check they asked ends with everyone ready.
 */
export class ReadyCheckSoundGate {
  #askedId: number | null = null;
  #doneId: number | null = null;

  take(state: RoomState, now: number): boolean {
    const view = readyCheckView(state, now);
    if (!view) return false;
    if (view.mine.mayAnswer && view.id !== this.#askedId) {
      this.#askedId = view.id;
      return true;
    }
    if (view.mine.asker && view.ended === "all-ready" && view.id !== this.#doneId) {
      this.#doneId = view.id;
      return true;
    }
    return false;
  }
}

/** How long a prompt that is over takes to fold up before its scene stops. */
export const READY_FOLD_MS = 240;

/**
 * One frame of a prompt that is over (put away, ended, cancelled): `stop` at once when nothing was drawn or motion is
 * reduced, `start` the fold on its first frame, `wait` while it folds, `stop` once `READY_FOLD_MS` has passed.
 */
export function readyFoldStep(
  drawn: { readonly still?: boolean } | null,
  foldedAt: number | null,
  now: number,
): "start" | "wait" | "stop" {
  if (!drawn || drawn.still) return "stop";
  if (foldedAt === null) return "start";
  return now - foldedAt >= READY_FOLD_MS ? "stop" : "wait";
}
