/**
 * The room ready check's toast, as pure data (#1490): what `ReadyCheckView` (`view/ready-check-model.ts`) becomes in the
 * chrome `mc-toast` (`ReadyToast`), where it stands per screen width, how long an ended check lingers, which keys answer
 * it and when its sound plays. `scenes/room-ready-toast.ts` draws nothing itself: it publishes these. Words are
 * translated here from codes, never in the view model. Advice only; nothing here touches a game.
 */
import type { ChromeBox, ReadyToast, ReadyToastButton, ReadyToastRow } from "@mc/ui";
import type { MessageKey, Params } from "../i18n/translate.js";
import type { ReadyCheckStatus, RoomState } from "../live/room-state.js";
import { readyCheckView, type ReadyCheckView } from "./ready-check-model.js";
import type { KeyboardHand } from "./input-shortcuts.js";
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
  "heading" | "detail" | "time" | "fraction" | "rows" | "buttons" | "closeName"
>;

/** The glyph drawn beside the first and the second button: a key or a pad button's label, or null for none (touch). */
export interface ReadyGlyphs {
  readonly first: string | null;
  readonly second: string | null;
}
export const NO_GLYPHS: ReadyGlyphs = { first: null, second: null };

/**
 * The keys. No letter is free under both keyboard hands (the board's shortcuts take them all, `view/input-shortcuts.ts`),
 * so each hand has its own pair, the pair that hand's board leaves alone: the left hand's Y / N (its T and B are Team
 * Up and the recap), the right hand's R / T (its Y and N are those). They answer the first and the second button.
 */
export const READY_KEYS: Readonly<Record<KeyboardHand, readonly [string, string]>> = {
  left: ["y", "n"],
  right: ["r", "t"],
};

/** Which button (0 first, 1 second) a lowercase `event.key` presses under `hand`, or null. */
export function readyKeySlot(key: string, hand: KeyboardHand): 0 | 1 | null {
  const keys = READY_KEYS[hand];
  return key === keys[0] ? 0 : key === keys[1] ? 1 : null;
}

const STATUS_KEY: Readonly<Record<ReadyCheckStatus, MessageKey>> = {
  waiting: "room.ready.status.waiting",
  ready: "room.ready.status.ready",
  "not-yet": "room.ready.status.notYet",
  "no-answer": "room.ready.status.noAnswer",
  away: "room.ready.status.away",
  "cannot-answer": "room.ready.status.cannotAnswer",
};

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
    status: say(STATUS_KEY[p.status]),
    tone: TONE[p.status],
  }));

const countOf = (view: ReadyCheckView, say: Say): string =>
  say("room.ready.count", { ready: view.readyCount, asked: view.askedCount });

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
): ReadyToastContent | null {
  const { mine } = view;
  if (!mine.asked && !mine.asker) return null;
  const close = say("room.ready.close");
  if (mine.asker) {
    if (view.running) {
      return {
        heading: say("room.ready.heading"),
        detail: countOf(view, say),
        time: say("room.ready.left", { seconds: view.secondsLeft }),
        fraction: fractionOf(view),
        rows: rowsOf(view, say),
        buttons: [button("cancel", say("room.ready.cancel"), false, glyphs.first)],
        closeName: null,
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
      time: say("room.ready.left", { seconds: view.secondsLeft }),
      fraction: fractionOf(view),
      rows: [],
      buttons: [
        button("ready", say("room.ready.yes"), true, glyphs.first, mine.answer === "ready"),
        button("not-yet", say("room.ready.notYet"), false, glyphs.second, mine.answer === "not-yet"),
      ],
      closeName: null,
    };
  }
  if (readyLingerMs(view) === null) return null;
  return {
    heading: say("room.ready.everyone"),
    detail: null,
    time: null,
    fraction: null,
    rows: [],
    buttons: [],
    closeName: close,
  };
}

const fractionOf = (view: ReadyCheckView): number =>
  view.durationSeconds <= 0 ? 0 : Math.min(1, Math.max(0, view.secondsLeft / view.durationSeconds));

const ROW_HEIGHT = 24;
const BUTTONS_HEIGHT = 56;
const FRAME_HEIGHT = 44;
const SCREEN_GUTTER = 8;

/**
 * Where the toast stands: in the room toasts' column (`roomToastRects`: top right on a desktop or tablet, full width
 * less the gutters on a phone), under the `stacked` room toasts up now so the two never overlap, as tall as its words
 * need but never past the foot of the screen (its rows scroll there).
 */
export function readyToastBox(width: number, height: number, stacked: number, content: ReadyToastContent): ChromeBox {
  const slot = roomToastRects(width, stacked + 1)[stacked]!;
  const phone = width < 600;
  const detailLines = content.detail === null ? 0 : phone ? 2 : 3;
  const wanted =
    FRAME_HEIGHT +
    26 +
    detailLines * 18 +
    (content.fraction === null ? 0 : 12) +
    content.rows.length * ROW_HEIGHT +
    (content.buttons.length > 0 ? BUTTONS_HEIGHT : 0);
  const room = Math.max(0, height - slot.y - SCREEN_GUTTER);
  return { x: slot.x, y: slot.y, width: slot.width, height: Math.min(wanted, room) };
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
 * player closed it. Times are on whatever clock the caller passes (`performance.now`). A new check id starts over.
 */
export class ReadyToastTracker {
  #id: number | null = null;
  #shownAt = 0;
  #endedAt: number | null = null;
  #closed = false;

  /** Syncs with the view at `now`; null (no check) forgets everything. */
  update(view: ReadyCheckView | null, now: number): void {
    if (!view) {
      this.#id = null;
      return;
    }
    if (view.id !== this.#id) {
      this.#id = view.id;
      this.#shownAt = now;
      this.#endedAt = null;
      this.#closed = false;
    }
    if (view.ended !== null && this.#endedAt === null) this.#endedAt = now;
  }

  /** The player closed the toast (its close button, or the Close key). */
  close(): void {
    this.#closed = true;
  }

  /** Whether the toast is up for `view` at `now`: not closed, with content, and an ended check still within its linger. */
  shows(view: ReadyCheckView | null, now: number, say: Say): boolean {
    return view !== null && this.#id === view.id && !this.#closed && this.#contentUp(view, now, say);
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
