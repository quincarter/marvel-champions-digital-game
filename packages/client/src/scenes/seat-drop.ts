/**
 * A seated guest's Concede (issue #881, Quin 2026-11-20): it is as if they disconnected. They give up their seat (the
 * host may take it over or hand it to someone else), drop to the watch view of the room's game, and the game goes on.
 * When the host turned hand-offs off the seat stays theirs and the game waits, so they only leave: the Title leaves the
 * room, and joining again restores the seat.
 */
import type Phaser from "phaser";
import { handoverOn } from "../view/room-prompts.js";
import { onRoomState, releaseSeat, roomState, watchRoomGame } from "../platform/room.js";
import { leaveSeatGame } from "../platform/seat-play.js";
import { goToScreen } from "../ui/transitions.js";
import { SCENES } from "./keys.js";
import { watchReplay } from "./replay-entry.js";

/** How long the room has to confirm the released seats: past it the watch opens anyway. */
const RELEASE_WAIT_MS = 5000;

export function seatsGone(seats: readonly string[], waitMs = RELEASE_WAIT_MS): Promise<void> {
  return new Promise((resolve) => {
    let off: (() => void) | null = null;
    let done = false;
    const finish = (): void => {
      done = true;
      clearTimeout(timer);
      off?.();
      resolve();
    };
    const timer = setTimeout(finish, waitMs);
    off = onRoomState((room) => {
      if (!done && !room.mySeats.some((id) => seats.includes(id))) finish();
    });
    // (The first state comes at once, before there is anything to unsubscribe.)
    if (done) off();
  });
}

/** Leaves the seat and shows the room's game as a watch; the Title if the watch cannot open. */
export async function leaveSeatForWatch(board: Phaser.Scene): Promise<void> {
  const room = roomState();
  if (!handoverOn(room)) {
    // The seat stays theirs and the game waits for them: leaving is going to the Title, which leaves the room.
    goToScreen(board, SCENES.title, {});
    return;
  }
  // The table takes no more input from here on: nothing may reach the device's own store once the seat is put away.
  (board as { holdForLeave?: () => void }).holdForLeave?.();
  for (const id of room.mySeats) releaseSeat(id);
  // The room's word that they are free: a watch board opened before it would take the seat for the player's still (#886).
  await seatsGone(room.mySeats);
  // The watch is opened first, while the seat still holds the session: the swap happens only when it is ready.
  const watched = await watchRoomGame();
  leaveSeatGame();
  if (!watched.ok) {
    goToScreen(board, SCENES.title, {});
    return;
  }
  try {
    await watchReplay(board, watched.host, SCENES.title);
  } catch {
    goToScreen(board, SCENES.title, {});
  }
}
