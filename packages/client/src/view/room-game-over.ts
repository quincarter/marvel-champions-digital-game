/**
 * What a seated guest's Game Over does in a room (issue #1391): a plain model, so the scene stays thin.
 *
 * A guest who played from a seat has no game of their own to run again, so the finished game offers "Back to the room"
 * instead: the seat is put away and the room's lobby opens, where the guest waits for the host's next start and joins it
 * the normal way (`openGame`). The scene also follows the host into the next game by itself (`followsNextGame`), the
 * same move the lobby makes, so a guest who stayed on the result is not stranded.
 */
import type { RoomState } from "../live/room-state.js";

/** The room's lobby is where the finished game's guest goes: a seated guest in a room, with the room still up. */
export function backToRoomOffered(state: Pick<RoomState, "role" | "roomId" | "connection">, seatUp: boolean): boolean {
  return seatUp && state.role === "guest" && state.roomId !== null && state.connection !== "ended";
}

/**
 * The game the guest is looking at the result of: the room's table admission id (`RoomState.gid`), null until the room
 * has told it. A later non-null value stands in once known, so a Game Over opened before the room said keeps its id.
 */
export function finishedGidOf(known: string | null, state: Pick<RoomState, "gid">): string | null {
  return known ?? state.gid;
}

/**
 * The host started another game in this room (a new admission id, streaming and not over): the guest on the finished
 * game's result moves on to the lobby, which opens it. False while the id is unknown, so nothing fires on a guess.
 */
export function followsNextGame(
  finishedGid: string | null,
  state: Pick<RoomState, "role" | "started" | "gameOver" | "gid">,
): boolean {
  return (
    state.role === "guest" &&
    state.started &&
    !state.gameOver &&
    finishedGid !== null &&
    state.gid !== null &&
    state.gid !== finishedGid
  );
}

/**
 * A guest in the lobby opens the room's game only while it is running. A finished game (its table ended) is not opened
 * again: that is what a guest who left it, or reloaded on its result, waits out in the lobby for the host's next start.
 */
export function lobbyOpensGame(
  state: Pick<RoomState, "role" | "started" | "gameOver"> & { readonly seatMove?: { readonly claiming: boolean } },
): boolean {
  // The player's seat is on its way here from their other device (#886): opened before it arrives, the game is a watch.
  return state.role === "guest" && state.started && !state.gameOver && state.seatMove?.claiming !== true;
}
