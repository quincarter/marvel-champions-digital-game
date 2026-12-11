/**
 * A seated guest's Concede (issue #881, Quin 2026-11-20): it is as if they disconnected. They give up their seat (the
 * host may take it over or hand it to someone else), drop to the watch view of the room's game, and the game goes on.
 * When the host turned hand-offs off the seat stays theirs and the game waits, so they only leave: the Title leaves the
 * room, and joining again restores the seat.
 */
import type Phaser from "phaser";
import type { RoomSeat } from "../live/room-state.js";
import { handoverOn } from "../view/room-prompts.js";
import { onRoomState, releaseSeat, roomState, watchRoomGame } from "../platform/room.js";
import { leaveSeatGame } from "../platform/seat-play.js";
import { goToScreen } from "../ui/transitions.js";
import { SCENES } from "./keys.js";
import { watchReplay } from "./replay-entry.js";

/** How long the room has to confirm the released seats, a reconnect on the way included. */
const RELEASE_WAIT_MS = 10_000;

/**
 * Gives the seats up and waits for the room's word that they are free, or someone else's: a watch board opened before it
 * would take them for the player's still and go back to the seat (#886). An empty `mySeats` is not that word, for it
 * empties for a moment on every reconnect; a seat the new connection still holds is released again, since what is said to
 * a closed socket is lost. False when the room has not said so in time.
 */
export function giveUpSeats(seats: readonly string[], waitMs = RELEASE_WAIT_MS): Promise<boolean> {
  return new Promise((resolve) => {
    let off: (() => void) | null = null;
    let done = false;
    // This device's participant ids: a new one on every connection.
    const mine = new Set<string>();
    const finish = (freed: boolean): void => {
      done = true;
      clearTimeout(timer);
      off?.();
      resolve(freed);
    };
    const timer = setTimeout(() => finish(false), waitMs);
    off = onRoomState((room) => {
      if (done || room.connection !== "connected" || !room.me) return;
      const me = room.me.id;
      const held = room.seats.filter((s) => seats.includes(s.id));
      const first = !mine.has(me);
      if (first && held.some((s) => s.holder === me)) {
        mine.add(me);
        for (const s of held) if (s.holder === me) releaseSeat(s.id);
        return;
      }
      const gone = (s: RoomSeat): boolean =>
        s.holder === null || (s.holder !== me && !mine.has(s.holder) && s.holderConnected);
      if (held.every(gone)) finish(true);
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
  const visit = (board as { holdForLeave?: () => AbortSignal }).holdForLeave?.();
  const freed = await giveUpSeats(room.mySeats);
  // The room made this device its host meanwhile, or the table was left: the screen is another's now.
  if (visit?.aborted) return;
  // The watch is opened first, while the seat still holds the session: the swap happens only when it is ready. With no word
  // from the room the seat may come back, so the Title leaves the room instead.
  const watched = freed ? await watchRoomGame() : null;
  if (visit?.aborted) {
    if (watched?.ok) watched.host.dispose();
    return;
  }
  leaveSeatGame();
  if (!watched?.ok) {
    goToScreen(board, SCENES.title, {});
    return;
  }
  try {
    await watchReplay(board, watched.host, SCENES.title);
  } catch {
    goToScreen(board, SCENES.title, {});
  }
}
