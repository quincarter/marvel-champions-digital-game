/**
 * Quick match's search (#1599), without a screen: the rooms that fit the player's picks come best first from the
 * servers (`platform/live-match.ts`), and each is tried in turn until one seats the player. A room that turns the player
 * away (full by now, started, a password, kept out) or has no free seat when they arrive is left quietly and the next is
 * tried. When none seats them the answer is `none`, and the screen offers to host a room with the same picks instead.
 * The two seams (what asks the servers, what tries one room) are passed in, so the loop is tested without a network.
 */
import type { LiveMatchAsk } from "@mc/sync-worker/room-directory-protocol";
import type { TablePlanDifficulty } from "@mc/sync-worker/room-protocol";
import type { RoomState } from "../../live/room-state.js";
import type { LiveListEntry } from "../../view/online-model.js";

/** The modes Quick match seats a player in: a campaign seat is a run's, never "any free seat", so it is not offered. */
export const QUICK_KINDS = ["standard", "epic", "competitive"] as const;
export type QuickKind = (typeof QUICK_KINDS)[number];

/** What the player picked; null is "any". */
export interface QuickPicks {
  readonly scenario: string | null;
  readonly difficulty: TablePlanDifficulty | null;
  readonly kind: QuickKind | null;
}

export const DEFAULT_QUICK_PICKS: QuickPicks = { scenario: null, difficulty: null, kind: null };

/** How one room went: the player has a seat in it, it did not work out (and was left), or the search was cancelled. */
export type RoomTry = "seated" | "failed" | "cancelled";

export interface QuickDeps {
  /** The best rooms for the ask, over every listed server. */
  readonly candidates: (ask: Omit<LiveMatchAsk, "build" | "lang">) => Promise<readonly LiveListEntry[]>;
  /** Joins the room and takes a free seat; leaves the room again on anything but `seated`. */
  readonly tryRoom: (room: LiveListEntry) => Promise<RoomTry>;
}

export type QuickResult =
  | { readonly result: "seated"; readonly room: LiveListEntry }
  | { readonly result: "none" }
  | { readonly result: "cancelled" };

export interface QuickRun {
  readonly done: Promise<QuickResult>;
  /** Stops the search (and the room being tried). */
  cancel(): void;
}

/** The most rooms one search tries (each costs a code lookup, which the server limits per IP). */
export const MAX_ROOMS_TRIED = 4;

/** Runs the search. `cancel()` ends it at once: no further room is tried, and the answer is `cancelled`. */
export function runQuickMatch(deps: QuickDeps, picks: QuickPicks): QuickRun {
  let cancelled = false;
  let wake: (() => void) | null = null;
  const stopped = new Promise<"cancelled">((resolve) => (wake = () => resolve("cancelled")));
  const search = async (): Promise<QuickResult> => {
    const ask = { scenario: picks.scenario, difficulty: picks.difficulty, kind: picks.kind };
    const rooms = await deps.candidates(ask);
    // Each room tried costs a code lookup (`GET /room/code/:code`, 60 an hour per IP), and the match answer carries only
    // the code, never a room id, so the join cannot skip it: the rooms tried per search are capped instead.
    for (const room of rooms.slice(0, MAX_ROOMS_TRIED)) {
      if (cancelled) return { result: "cancelled" };
      const tried = await deps.tryRoom(room);
      if (tried === "seated") return { result: "seated", room };
      if (tried === "cancelled" || cancelled) return { result: "cancelled" };
    }
    return cancelled ? { result: "cancelled" } : { result: "none" };
  };
  const done = Promise.race([search(), stopped.then((): QuickResult => ({ result: "cancelled" }))]);
  return {
    done,
    cancel: () => {
      cancelled = true;
      wake?.();
    },
  };
}

/** How long a room gets to seat the player once they are in it (the room answers a seat request at once). */
export const SEAT_WAIT_MS = 8_000;

/** The parts of the room session `seatInRoom` uses. */
export interface SeatDeps {
  /** Starts joining `code` on `server` (null: the server in use). */
  readonly join: (code: string, server: string | null) => void;
  readonly onState: (listener: (state: RoomState) => void) => () => void;
  readonly requestSeat: (seat: string) => void;
  /** Gives the room up. */
  readonly leave: () => void;
  readonly setTimer: (run: () => void, ms: number) => unknown;
  readonly clearTimer: (handle: unknown) => void;
}

export interface SeatTry {
  readonly done: Promise<RoomTry>;
  cancel(): void;
}

/**
 * Joins a room and takes a free seat in it. A room that ends (full, not found, kept out, closed), asks for a password,
 * has started, has no free seat, or does not seat the player in time is left and counts as `failed`.
 */
export function seatInRoom(code: string, server: string | null, deps: SeatDeps, waitMs = SEAT_WAIT_MS): SeatTry {
  let settle: (result: RoomTry) => void = () => undefined;
  const done = new Promise<RoomTry>((resolve) => (settle = resolve));
  let finished = false;
  let timer: unknown = null;
  const asked = new Set<string>();
  /** The seat whose request is out, and the refusal count when it went out: the next seat waits for this one's answer. */
  let waiting: { readonly seat: string; readonly refusals: number } | null = null;
  let off: () => void = () => undefined;
  const finish = (result: RoomTry): void => {
    if (finished) return;
    finished = true;
    off();
    if (timer !== null) deps.clearTimer(timer);
    if (result !== "seated") deps.leave();
    settle(result);
  };
  deps.join(code, server);
  // A join stuck connecting or reconnecting never reaches the lobby: the seat wait runs from the join.
  timer = deps.setTimer(() => finish("failed"), waitMs);
  off = deps.onState((state) => {
    if (finished) return;
    if (state.connection === "ended" || state.locked || state.roomPasswordAsk || state.roomHasPassword)
      return finish("failed");
    if (state.connection !== "connected" || !state.settings) return;
    if (state.mySeats.length > 0) return finish("seated");
    if (state.started) return finish("failed");
    const open = state.seats.filter((seat) => seat.holder === null);
    if (open.length === 0) return finish("failed");
    // A host that has guests ask first never seats a stranger on their own: leave rather than send a request.
    if (state.settings.askToSit === true) return finish("failed");
    if (waiting) {
      const taken = !open.some((seat) => seat.id === waiting!.seat);
      const refused = (state.refusal?.seq ?? 0) > waiting.refusals;
      if (!taken && !refused) return;
      waiting = null;
    }
    const next = open.find((seat) => !asked.has(seat.id));
    if (next) {
      asked.add(next.id);
      waiting = { seat: next.id, refusals: state.refusal?.seq ?? 0 };
      deps.requestSeat(next.id);
    } else if (!waiting) {
      // Every open seat has been asked and refused (or taken): nothing is left to wait for.
      finish("failed");
    }
  });
  // The listener ran once at once: it may have finished already (a stale state), so `off` was not set yet.
  if (finished) off();
  return { done, cancel: () => finish("cancelled") };
}
