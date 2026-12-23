/**
 * Who may act on a room game's board (issue #881): the board is read-only while the decision belongs to a seat this
 * device does not act for, the same on the host as on a guest. The engine still refuses what the room's rules forbid;
 * this only keeps the screen from offering what is not this device's to do.
 */
import { seatOfPlayerIn, seatsOfMyTable, type RoomState } from "../live/room-state.js";
import type { PlayerId } from "@mc/engine";
import { followsHost } from "./villain-pacing.js";

/**
 * True when the hero who must act sits behind a seat this device does not act for (another person's, or one the host
 * has not taken over). `seatGame`: this device plays from a seat (a guest), where a hero with no seat at all is also
 * not its to act for. A game with no room, or no hero to act, is never held: nothing changes for single player.
 */
export function heldElsewhere(room: RoomState, playerId: string | null, seatGame: boolean): boolean {
  if (playerId === null) return false;
  const found = seatOfPlayerIn(room, playerId);
  if (found) return !found.mine;
  return seatGame && room.role === "guest";
}

/**
 * Those of `seats` this device acts for: in a room, only heroes it holds as the room stands now. Asked for the off-turn
 * seats it may press Act for (#1019 review), so a seat taken over or given back during the same turn gains or loses its
 * Act without an engine update, and for whose option notices it shows (#1655).
 */
export function seatsHere(seats: readonly PlayerId[], room: RoomState | null, seatGame: boolean): readonly PlayerId[] {
  return room ? seats.filter((playerId) => !heldElsewhere(room, playerId, seatGame)) : seats;
}

/**
 * Whose eyes a room game's narration reads through (issue #1017): the hero on the screen, unless that hero sits behind
 * a seat this device does not act for, in which case the first hero this device does hold (or nobody). On every
 * device the store's perspective follows whoever must act, so without this a guest's villain phase screen called the
 * host's defend "Rhino attacks you · Declare your defender", and the host's screen did the same for a guest's.
 * Outside a room the perspective is returned as it is: nothing changes for single player.
 */
export function narrationViewer(
  room: RoomState | null,
  perspectiveId: PlayerId | null,
  seatGame: boolean,
): PlayerId | null {
  if (!room || perspectiveId === null || !heldElsewhere(room, perspectiveId, seatGame)) return perspectiveId;
  const own = seatsOfMyTable(room).find((seat) => seat.player !== null && seatOfPlayerIn(room, seat.player)?.mine);
  return (own?.player as PlayerId | undefined) ?? null;
}

/**
 * Whether the scene of a card `user` used (#1655) plays on this device. Everyone sees it, except that a guest whose
 * screen follows the host's pacing sees only its own heroes': the host is not waiting on it, and a decision of the
 * guest's must not wait under another seat's scene. Someone watching live is on a replay, which plays no such scene: the
 * Board asks that first.
 */
export function tableScenePlaysHere(
  seat: { readonly room: RoomState; readonly seatGame: boolean } | null,
  user: PlayerId,
): boolean {
  return seat === null || !followsHost(seat) || !heldElsewhere(seat.room, user, seat.seatGame);
}
