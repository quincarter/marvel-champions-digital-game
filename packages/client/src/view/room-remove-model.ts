/**
 * The host's Remove (#1598), shared by the room lobby's people list and Pause's: who may be removed and what the confirm
 * says, so the two screens cannot disagree. Pure: `RoomState` in, plain data out.
 */
import { t } from "../i18n/translate.js";
import type { RoomState } from "../live/room-state.js";
import { participantRows, type ParticipantRow } from "./room-lobby-model.js";

/** This device hosts a connected room that offers `remove` (the organizer, in an Epic room). */
export function mayRemoveIn(room: RoomState): boolean {
  return (
    room.role === "host" &&
    room.canRemove &&
    room.connection === "connected" &&
    (room.epic === null || room.epic.organizer)
  );
}

/** The people the host may remove: never themselves, an Epic organizer, or (outside Epic) the host. */
export function removablePeople(room: RoomState): readonly ParticipantRow[] {
  if (!mayRemoveIn(room)) return [];
  return participantRows(room).filter(
    (person) => !person.me && !person.organizer && (room.epic !== null || person.role !== "host"),
  );
}

/** The words of the Remove confirm: Cancel, Remove (`confirm`) and Remove and keep out (`keepOut`). */
export interface RemoveConfirm {
  readonly title: string;
  readonly body: string;
  readonly confirm: string;
  readonly keepOut: string;
}

export function removeConfirmOf(name: string): RemoveConfirm {
  return {
    title: t("room.remove.title", { name }),
    body: `${t("room.remove.body", { name })}\n\n${t("room.remove.keepOutNote")}`,
    confirm: t("room.remove.confirm"),
    keepOut: t("room.remove.keepOut"),
  };
}
