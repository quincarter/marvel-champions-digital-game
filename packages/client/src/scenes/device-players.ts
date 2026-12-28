/**
 * The engine players (`p1`..) this device holds in the room it is in, host or guest; none with no room. Only the host's
 * config carries `localSeats`: a guest's is built from the live header, which leaves them out.
 */
import type { PlayerId } from "@mc/engine";
import { localPlayersOf } from "../live/competitive-start.js";
import { seatContext } from "../view/seat-context.js";

export function devicePlayers(): readonly PlayerId[] {
  const room = seatContext()?.room;
  return room ? (localPlayersOf(room) as readonly PlayerId[]) : [];
}
