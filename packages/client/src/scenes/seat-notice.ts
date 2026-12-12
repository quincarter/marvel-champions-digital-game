/**
 * The notice about the player's seat on another device (#886, docs/seat-moves.md), over whichever screen of a running
 * game is up: the board and the opening hand both call `showSeatNotices`, and the sheet itself is `scenes/seat-move.ts`.
 */
import type Phaser from "phaser";
import { onRoomState, type RoomState } from "../platform/room.js";
import { seatMoveNoticeKey, seatNoticeOpens, type SeatMoveSheetData } from "../view/seat-move-model.js";
import { SCENES } from "./keys.js";

/** The notice last shown: it outlives a scene, since the board starts over when the seat moves. */
let shown: string | null = null;

/**
 * Opens the sheet over `scene` once for each new notice, until the scene ends. `leaving` says the room calls for another
 * view of the game: the notice waits for that one. Call it from `create()`.
 */
export function showSeatNotices(scene: Phaser.Scene, leaving: (room: RoomState) => boolean): void {
  const off = onRoomState((room) => {
    const key = seatMoveNoticeKey(room);
    if (key === shown || leaving(room)) return;
    const opens = seatNoticeOpens(shown, key);
    shown = key;
    if (opens && !scene.scene.isActive(SCENES.seatMove))
      scene.scene.launch(SCENES.seatMove, { sheet: "notice" } satisfies SeatMoveSheetData);
  });
  scene.events.once("shutdown", () => {
    off();
    if (!scene.scene.isActive(SCENES.seatMove)) return;
    // Not answered yet: the game's next screen opens it again, if there is still something to say.
    scene.scene.stop(SCENES.seatMove);
    shown = null;
  });
}
