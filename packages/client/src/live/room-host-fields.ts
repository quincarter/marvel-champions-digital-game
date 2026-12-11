/**
 * The room fields a host's `SessionConfig` carries that the live header drops (`live-game.ts`), built from the lobby by
 * one function so a room's first start (`platform/room.ts` `startGame` and the Competitive start) and a successor's
 * takeover (`room-continue.ts` `roomHostSave`) cannot drift apart. `roomHandsHidden` is not here: the header keeps it.
 */
import { lobbyUndoFor } from "@mc/sync-worker/room-protocol";
import type { RoomHostFields } from "./room-continue.js";
import { localPlayersOf, roomTeamsOf } from "./competitive-start.js";
import type { RoomState } from "./room-state.js";

/**
 * A standard room sets the play mode, Undo (Strict forces Off; a lobby without the setting reads as its mode's default)
 * and Cheats. A Competitive room sets the play mode, the teams and this device's seats, and no Undo or Cheats.
 * `localSeats` are this device's own seats (`mine`), so a successor gets its own, not the old host's.
 */
export function roomHostFieldsOf(
  state: Pick<RoomState, "settings" | "seats">,
  kind: "standard" | "competitive",
): RoomHostFields {
  const playMode = state.settings?.playMode;
  if (kind === "competitive") {
    return {
      ...(playMode ? { roomPlayMode: playMode } : {}),
      roomTeams: roomTeamsOf(state),
      localSeats: localPlayersOf(state),
    };
  }
  return {
    ...(playMode ? { roomPlayMode: playMode } : {}),
    ...(playMode ? { roomUndo: lobbyUndoFor(playMode, state.settings?.undo) } : {}),
    ...(state.settings?.cheats === true ? { roomCheats: true } : {}),
  };
}
