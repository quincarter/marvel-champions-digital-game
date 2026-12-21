import { activeSeat } from "../../platform/seat-play.js";
import { roomState, setSeatShowsHand } from "../../platform/room.js";
import { t } from "../../i18n/translate.js";
import { appSession } from "../../session.js";
import { askAllowedOf } from "../../view/room-ask-policy.js";
import { showHandToggleOf } from "../../view/hand-privacy.js";
import { handoverOn, roomChatOn } from "../../view/room-prompts.js";
import { roomCheatsOf } from "../../view/room-strict.js";
import { inRoomGame } from "../../view/whose-turn.js";
import { canContinueSeat, canMoveSeat, type SeatMoveSheet } from "../../view/seat-move-model.js";
import { passwordWait } from "../../platform/room-password.js";
import { connectionWords, myPingText, participantRows, wordsText } from "../../view/room-lobby-model.js";
import { pingShort } from "../../view/connection-ping.js";
import type { RoomState } from "../../live/room-state.js";
import type { PauseRoomInput } from "../../components/pause/pause.types.js";

/** This device plays a room's game from a seat (a guest): Pause leaves instead of saving, and Concede leaves the seat. */
export const seatGame = (): boolean => activeSeat() !== null;

/** Manual adjust is offered when Settings allows it and the game is not a strict lobby room's (`view/room-strict.ts`). */
export function manualAdjustOn(): boolean {
  // A seated guest does not adjust the table: in a Host control room the same place asks the host for a change (#881).
  if (seatGame()) return askAllowedOf("adjust", roomState().settings);
  return roomCheatsOf(appSession().settings, appSession().store.state.config).manualAdjust;
}

/** The room's chat is on in this room game: Pause has a Chat entry (the stats' place) (#881). */
export function roomChatShown(): boolean {
  const room = roomState();
  return inRoomGame(room) && roomChatOn(room);
}

/** What the Concede confirm says: a guest's Concede is leaving the seat, not ending the game. */
export function concedeSentenceOf(): string {
  if (!seatGame()) return t("pause.concedeSentence");
  return handoverOn(roomState())
    ? `${t("concede.seatTitle")} ${t("concede.seatBody")}`
    : `${t("concede.seatTitle")} ${t("concede.seatStays")}`;
}

/** The "Show my hand" control's words in a room game, else null (single player, offline, every hand already open, no seat). */
export function showHandLabelOf(short: boolean): string | null {
  const toggle = showHandToggleOf(roomState());
  if (!toggle) return null;
  const key = toggle.on ? "room.showHand.hide" : "room.showHand.show";
  return t(short ? (`${key}Short` as "room.showHand.showShort" | "room.showHand.hideShort") : key);
}

/** Flips the hands this device may show; the room echoes the new lobby state, which redraws Pause. */
export function flipShowHand(): void {
  const toggle = showHandToggleOf(roomState());
  if (toggle) for (const seat of toggle.seats) setSeatShowsHand(seat, !toggle.on);
}

/** What Pause offers for the player's own seat in a room game (#886): moving it away, bringing it here, or null. */
export const seatMoveSheetOf = (room: RoomState = roomState()): SeatMoveSheet | null =>
  canMoveSeat(room) ? "code" : canContinueSeat(room) ? "notice" : null;

/** The button's words, or null: single player, no room, or a seat neither here nor on the player's other device. */
export const seatMoveLabelOf = (room: RoomState = roomState()): string | null => {
  const sheet = seatMoveSheetOf(room);
  return sheet === null ? null : t(sheet === "code" ? "seatMove.open" : "seatMove.continue");
};

/** "Enter the password" while a room server waits for it, else null. */
export const passwordLabelOf = (): string | null => (passwordWait() ? t("room.enterPassword") : null);

/** What is offered, as a string, so Pause redraws when a seat arrives or leaves. */
export const seatMoveKey = (): string => String(seatMoveSheetOf());

/** A change to the room's hand sharing or seats, as a string, so Pause redraws only when it matters. */
export const showHandKey = (): string => JSON.stringify(showHandToggleOf(roomState()));

/**
 * Pause's connection lines in a room game (#1419): this device's ping (or the reconnecting line), and everyone else at
 * the room with theirs, "Ann · Player · 40 ms · Good". Empty outside a room (Pause in a room is its game, or one it
 * is watching).
 */
export function roomConnectionOf(room: RoomState = roomState()): { readonly line: string; readonly people: string[] } {
  if (room.role === "none") return { line: "", people: [] };
  const words = connectionWords(room);
  const ping = myPingText(room);
  const line = [words ? wordsText(words) : "", ping ?? ""].filter((part) => part !== "").join(" · ");
  const people = participantRows(room)
    .filter((person) => !person.me)
    .map((person) =>
      [person.name, t(person.roleKey), person.ping === null ? "" : pingShort(person.ping)]
        .filter((part) => part !== "")
        .join(" · "),
    );
  return { line, people };
}

/** The connection lines as a string, so Pause redraws when a ping or a person changes. */
export const roomConnectionKey = (): string => JSON.stringify(roomConnectionOf());

/** The stops the section draws, in order (the focus route's). */
export function pauseRoomStops(input: PauseRoomInput): readonly string[] {
  return [
    ...(input.ready ? [input.ready.row.stop] : []),
    ...(input.people?.rows.map((row) => row.stop) ?? []),
    ...input.coHosts.rows.map((row) => row.stop),
    ...input.handOver.rows.map((row) => row.stop),
    ...(input.handOver.confirm ? [input.handOver.confirm.yes.stop, input.handOver.confirm.cancel.stop] : []),
  ];
}
