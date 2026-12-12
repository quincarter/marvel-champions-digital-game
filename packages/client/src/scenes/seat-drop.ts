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
 * a closed socket is lost. False when the room has not said so in time, or there is nobody left to ask: the room is over,
 * this device left it, or `signal` (the visit to the table) aborted.
 */
export function giveUpSeats(
  seats: readonly string[],
  signal?: AbortSignal,
  waitMs = RELEASE_WAIT_MS,
): Promise<boolean> {
  return new Promise((resolve) => {
    let off: (() => void) | null = null;
    let done = false;
    // This device's participant ids, a new one on every connection, and those a release went out under.
    const mine = new Set<string>();
    const asked = new Set<string>();
    let roomId: string | null = null;
    const abort = (): void => finish(false);
    const finish = (freed: boolean): void => {
      done = true;
      clearTimeout(timer);
      signal?.removeEventListener("abort", abort);
      off?.();
      resolve(freed);
    };
    const timer = setTimeout(() => finish(false), waitMs);
    if (signal?.aborted) return finish(false);
    signal?.addEventListener("abort", abort);
    off = onRoomState((room) => {
      if (done) return;
      roomId ??= room.roomId;
      // (Seat ids repeat between rooms: a seat taken in another one is not this one's to give up.)
      if (room.role === "none" || room.roomId !== roomId || room.connection === "ended") return finish(false);
      // (Made the host meanwhile: the take-over, whose word comes right after this, ends the visit and opens the game.)
      if (room.role === "host" || !room.me) return;
      const me = room.me.id;
      mine.add(me);
      if (room.connection !== "connected") return;
      const held = room.seats.filter((s) => seats.includes(s.id));
      if (!asked.has(me) && held.some((s) => s.holder === me)) {
        asked.add(me);
        for (const s of held) if (s.holder === me) releaseSeat(s.id);
        return;
      }
      const gone = (s: RoomSeat): boolean => s.holder === null || (!mine.has(s.holder) && s.holderConnected);
      if (held.every(gone)) finish(true);
    });
    // (The first state comes at once, before there is anything to unsubscribe.)
    if (done) off();
  });
}

/** A Concede is waiting for the room: Pause can still be opened over the table, and a second one would race it. */
let leaving = false;

/** Leaves the seat and shows the room's game as a watch; the Title if the watch cannot open. */
export async function leaveSeatForWatch(board: Phaser.Scene): Promise<void> {
  if (leaving) return;
  leaving = true;
  try {
    await leaveSeat(board);
  } finally {
    leaving = false;
  }
}

async function leaveSeat(board: Phaser.Scene): Promise<void> {
  const room = roomState();
  if (!handoverOn(room)) {
    // The seat stays theirs and the game waits for them: leaving is going to the Title, which leaves the room.
    goToScreen(board, SCENES.title, {});
    return;
  }
  // The table takes no more input from here on: nothing may reach the device's own store once the seat is put away.
  const visit = (board as { holdForLeave?: () => AbortSignal }).holdForLeave?.();
  const freed = await giveUpSeats(room.mySeats, visit);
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
