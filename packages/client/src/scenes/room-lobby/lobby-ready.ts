/**
 * The lobby's part of the room's ready check (#1490): the host's button, the footer's count and each person's answer in
 * words. Pure over `RoomState` and the clock; advice only, nothing here gates Start.
 */
import { mayAskReady } from "@mc/sync-worker/room-protocol";
import type { LobbyButtonModel } from "../../components/room-lobby/room-lobby.types.js";
import { LOBBY_STOP } from "../../components/room-lobby/room-lobby.stops.js";
import { t } from "../../i18n/translate.js";
import type { ReadyCheckStatus, RoomState } from "../../live/room-state.js";
import { mayAskReadyCheck, readyCheckView, type ReadyCheckView } from "../../view/ready-check-model.js";
import { button } from "./lobby-buttons.js";

const STATUS_KEY = {
  waiting: "room.ready.status.waiting",
  ready: "room.ready.status.ready",
  "not-yet": "room.ready.status.notYet",
  "no-answer": "room.ready.status.noAnswer",
  away: "room.ready.status.away",
  "cannot-answer": "room.ready.status.cannotAnswer",
} as const satisfies Record<ReadyCheckStatus, string>;

/** An answer in words: "Ready", "Not yet", "Waiting", "No answer", "Away", "Can't answer (older version)". */
export const readyStatusWords = (status: ReadyCheckStatus): string => t(STATUS_KEY[status]);

/** This device asks the table in a room that offers it (the host; the organizer in Epic), whoever is seated. */
export function isReadyAsker(room: RoomState): boolean {
  if (!room.readyCheckOffered || room.connection !== "connected") return false;
  const me = room.participants.find((p) => p.me);
  if (!me || me.watchOnly) return false;
  return mayAskReady({ role: me.role, ...(me.organizer ? { organizer: true as const } : {}) }, room.mode === "epic");
}

/** The running (or just ended) check, or null. */
export const readyViewOf = (room: RoomState, now: number = Date.now()): ReadyCheckView | null =>
  readyCheckView(room, now);

/** "2 of 3 ready · 18 s left" while it runs, "2 of 3 ready" once it has ended, else null. */
export function readyCountWords(room: RoomState, now: number = Date.now()): string | null {
  const view = readyViewOf(room, now);
  if (!view) return null;
  const count = t("room.ready.count", { ready: String(view.readyCount), asked: String(view.askedCount) });
  return view.running ? `${count} · ${t("room.ready.left", { seconds: String(view.secondsLeft) })}` : count;
}

/**
 * The host's "Ready check" (or "Ask again" while one runs) beside Start; null for anyone who may not ask. Its label is the
 * display face Start's is, so the two read as one pair of buttons (#1544); the ink fill keeps Start the call to action.
 */
export function readyButtonModel(room: RoomState, now: number = Date.now()): LobbyButtonModel | null {
  if (!isReadyAsker(room)) return null;
  const running = readyViewOf(room, now)?.running === true;
  const may = mayAskReadyCheck(room);
  return button(
    LOBBY_STOP.readyCheck,
    t(running ? "room.ready.askAgain" : "room.ready.button"),
    "onInk",
    { type: "footer", action: "ready-check" },
    { enabled: may, ...(may ? {} : { reason: t("room.ready.nobody") }), display: true },
  );
}

/** What the footer's line says about the check: the count while one runs, the Competitive note when idle. */
export function readyFooterWords(room: RoomState, now: number = Date.now()): string | null {
  if (!isReadyAsker(room)) return null;
  const count = readyCountWords(room, now);
  if (count) return count;
  return room.competitive !== null ? t("room.ready.noteCompetitive") : null;
}

/** Each person's answer in words by participant id, empty when no check runs or lingers. */
export function readyAnswersOf(room: RoomState, now: number = Date.now()): ReadonlyMap<string, string> {
  const view = readyViewOf(room, now);
  return new Map((view?.people ?? []).map((p) => [p.holder, readyStatusWords(p.status)]));
}

/** The answer a seat's holder gave, in words, or null. */
export function readyAnswerForSeat(room: RoomState, seat: string, now: number = Date.now()): string | null {
  const view = readyViewOf(room, now);
  const person = view?.people.find((p) => p.seats.includes(seat));
  return person ? readyStatusWords(person.status) : null;
}
