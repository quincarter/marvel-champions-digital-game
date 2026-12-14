/**
 * What a room tells the owner of a self-hosted room server about itself (GitHub issue #1454). `GameRoomLogic.adminView`
 * builds it and only `@mc/room-server` asks for it: the Worker has no route that reaches it. It is read-only, and holds
 * no chat (`adminChat` is asked for by itself), no deck, no hand and no token.
 */

import type { LobbyMode, LobbyPlayMode, ParticipantRole, RoomBuild, RoomDevice } from "./room-protocol.js";

export interface RoomAdminPerson {
  readonly id: string;
  /** Absent only for someone in a watch room, or let in from a watch link, who gave none. */
  readonly name?: string;
  readonly role: ParticipantRole;
  /** The room is theirs, so it closes without them; the host of one table of an Epic room is not. */
  readonly organizer?: true;
  readonly table?: string;
  readonly device?: RoomDevice;
  readonly build?: RoomBuild;
  readonly ping?: number;
}

export interface RoomAdminSeat {
  readonly id: string;
  readonly table?: string;
  /** The holder's participant id; someone who dropped out is not among `people` but still holds their seat. */
  readonly holder?: string;
  readonly holderName?: string;
  /** What stops without the holder, who may have dropped out: the whole room, or one table of an Epic room. */
  readonly hosts?: "room" | "table";
}

/** Someone an admin put out of the room. */
export interface RoomPersonRemoved {
  readonly name?: string;
  /** They hosted it, so the room closed for everyone. */
  readonly closed: boolean;
}

export interface RoomAdminView {
  /** The code players type; a watch room has none. */
  readonly code?: string;
  /** The name an admin gave it (#1454); only a room with a code can have one. */
  readonly name?: string;
  /** An admin set a password on it (#1454). The password never leaves the room. */
  readonly locked: boolean;
  readonly createdAt: number;
  /** When the host last sent anything. */
  readonly lastHostAt: number;
  /** Absent for a watch room, which has no lobby. */
  readonly mode?: LobbyMode;
  readonly playMode?: LobbyPlayMode;
  readonly listed: boolean;
  /** The scenario being played, else the one the host has picked: the game's own id for it. */
  readonly scenarioId?: string;
  /**
   * What the host's game called it, in the host's language: the only name a community pack's scenario has here. Kept in
   * memory, so it is gone after a restart of the server.
   */
  readonly scenario?: string;
  readonly state: "lobby" | "playing" | "ended";
  readonly seats: readonly RoomAdminSeat[];
  readonly people: readonly RoomAdminPerson[];
}
