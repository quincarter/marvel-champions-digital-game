/**
 * The door of a locked room (#1454): a self-hosted server checks a room's password once over HTTP,
 * `POST <server>/room/<roomId>/door`, and answers a short signed ticket that the `hello` carries (`roomTicket`). Shared by
 * the lobby (`room-session.ts`) and the watch link (`watch-controller.ts`, which runs in the replay worker), so both read
 * the server's answers the same way and wait the same way when the room is busy. The password goes only to this call:
 * never into a `hello`, a URL or storage, and the ticket is held in memory for as long as it lasts.
 */
import {
  isRoomTicket,
  ROOM_ID_PATTERN,
  ROOM_TICKET_LIFETIME_MS,
  type RoomDoorError,
  type RoomDoorRequest,
  type RoomDoorTicket,
} from "@mc/sync-worker/room-protocol";
import { ROOM_BLOCKED_REASON } from "@mc/sync-worker/room-access-protocol";
import { roomServerFetch, type RoomAccess } from "./room-access.js";
import { DOOR_BUDGET_MS, DOOR_CALL_TIMEOUT_MS } from "./watch-deadlines.js";

/** The most a busy answer is waited out for, however long the server says: a longer wait is the room's to end. */
export const DOOR_BUSY_WAIT_MAX_MS = 8_000;
/** The least a busy answer is waited out for, so a missing or zero hint does not become a tight loop. */
export const DOOR_BUSY_WAIT_MIN_MS = 1_000;
/** Jitter added to a busy wait, so players kept out together do not come back together. */
export const DOOR_BUSY_JITTER_MS = 1_000;
/** How many times a busy room is asked again before the join ends saying the room is busy. */
export const DOOR_BUSY_RETRIES = 3;
export { DOOR_BUDGET_MS, DOOR_CALL_TIMEOUT_MS };
/** A ticket this close to its end is not sent: it could lapse on the way, and the door is gone through again instead. */
export const TICKET_MARGIN_MS = 5_000;

/** What the door said, read from its HTTP answer. */
export type DoorAnswer =
  | { readonly kind: "ticket"; readonly ticket: string; readonly expiresAt: number }
  /** 401, or a 400 for a password the door cannot read at all: either way, ask the player again. */
  | { readonly kind: "wrong-password" }
  /** 401 `password`: the server's own bearer gate wants its password first; `refused` is the token it turned away. */
  | { readonly kind: "server-password"; readonly refused: string | null }
  /** 403 `blocked`: an admin of the server blocked this address. */
  | { readonly kind: "blocked" }
  /** 429 `rate-limited`: this address's own tries are spent; trying again would only spend more. */
  | { readonly kind: "rate-limited" }
  /** 429 `room-busy`: the room's (or the server's) tries are spent by everyone's guesses. */
  | { readonly kind: "busy"; readonly retryAfterMs: number | null }
  /** 404 (no such open room, or a server without room passwords) and 409 (a room that has no password to give). */
  | { readonly kind: "not-found" }
  | { readonly kind: "disabled" }
  /** Anything else: no answer, a proxy's error, a body this build cannot read. */
  | { readonly kind: "unavailable" };

/** A ticket is a ticket only when its shape is and its end is a time: what the server sends is not trusted blindly. */
function readTicket(body: unknown): DoorAnswer {
  const answer = body as Partial<RoomDoorTicket> | null;
  if (!answer || typeof answer !== "object") return { kind: "unavailable" };
  const { ticket, expiresAt } = answer;
  if (!isRoomTicket(ticket) || typeof expiresAt !== "number" || !Number.isFinite(expiresAt)) {
    return { kind: "unavailable" };
  }
  return { kind: "ticket", ticket, expiresAt };
}

/** The wait a 429 asks for, in ms: the body's `retryAfterMs`, else the `Retry-After` header (seconds), else null. */
function retryAfter(body: Partial<RoomDoorError> | null, header: string | null | undefined): number | null {
  if (typeof body?.retryAfterMs === "number" && Number.isFinite(body.retryAfterMs) && body.retryAfterMs >= 0) {
    return body.retryAfterMs;
  }
  const seconds = header === null || header === undefined || header.trim() === "" ? Number.NaN : Number(header);
  return Number.isFinite(seconds) && seconds >= 0 ? seconds * 1000 : null;
}

/** Reads the door's answer (status, JSON body and `Retry-After` header) into what the game does next. Pure. */
export function parseDoorAnswer(
  status: number,
  body: unknown,
  retryAfterHeader?: string | null,
  token: string | null = null,
): DoorAnswer {
  const error = body !== null && typeof body === "object" ? (body as Partial<RoomDoorError>) : null;
  // Wider than the door's own reasons: the server's bearer gate and block answers speak the access protocol's.
  const reason: string | null = typeof error?.reason === "string" ? error.reason : null;
  if (status === 200) return readTicket(body);
  if (status === 401) {
    if (reason === "wrong-password") return { kind: "wrong-password" };
    return reason === "password" ? { kind: "server-password", refused: token } : { kind: "unavailable" };
  }
  if (status === 403) return reason === ROOM_BLOCKED_REASON ? { kind: "blocked" } : { kind: "unavailable" };
  if (status === 400) return { kind: "wrong-password" };
  if (status === 429) {
    if (reason === "rate-limited") return { kind: "rate-limited" };
    if (reason === "room-busy") return { kind: "busy", retryAfterMs: retryAfter(error, retryAfterHeader) };
    return { kind: "unavailable" };
  }
  if (status === 404 || status === 409) return { kind: "not-found" };
  if (status === 503) return { kind: "disabled" };
  return { kind: "unavailable" };
}

export interface DoorDeps {
  readonly fetch: typeof fetch;
  /** This device's tokens for self-hosted servers: the door answers behind the server's own password like `POST /room`. */
  readonly access: RoomAccess;
}

/** `POST <server>/room/<roomId>/door` with the password: what the door said. Never throws. */
export async function knockAtDoor(
  deps: DoorDeps,
  server: string,
  roomId: string,
  password: string,
): Promise<DoorAnswer> {
  if (!ROOM_ID_PATTERN.test(roomId)) return { kind: "not-found" };
  const request: RoomDoorRequest = { password };
  let response: Response;
  let token: string | null;
  try {
    ({ response, token } = await roomServerFetch(deps, server, `/room/${roomId}/door`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(DOOR_CALL_TIMEOUT_MS),
      // A password goes to the server the player named and nowhere a redirect might send it.
      redirect: "error",
      credentials: "omit",
    }));
  } catch {
    return { kind: "unavailable" };
  }
  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    // A body that is not JSON says nothing beyond its status.
  }
  return parseDoorAnswer(response.status, body, response.headers.get("Retry-After"), token);
}

/** How the door was passed, or why not: the lobby and the watch link each end their own way on these. */
export type DoorOutcome =
  | { readonly kind: "ticket"; readonly ticket: string; readonly expiresAt: number }
  | { readonly kind: "wrong-password" }
  | { readonly kind: "server-password"; readonly refused: string | null }
  | { readonly kind: "blocked" }
  | { readonly kind: "rate-limited" }
  /** The room stayed busy through every retry (or the budget): the join ends saying so. */
  | { readonly kind: "room-busy" }
  | { readonly kind: "not-found" }
  | { readonly kind: "disabled" }
  | { readonly kind: "unavailable" }
  /** `alive` went false while the door was being passed: whoever asked has left, and nothing more is to be done. */
  | { readonly kind: "cancelled" };

export interface DoorWalk {
  /** One knock with the password in hand. */
  readonly knock: () => Promise<DoorAnswer>;
  /** Waits `ms` (cancellable by the caller, which then reports `alive` false). */
  readonly wait: (ms: number) => Promise<void>;
  /** Told true when a busy answer starts a wait, false when the waiting is over. */
  readonly onBusy?: (busy: boolean) => void;
  /** Whether whoever asked is still there; checked after every await. Absent: always. */
  readonly alive?: () => boolean;
  /** Wall clock in ms, for the budget; `Date.now` when absent. */
  readonly now?: () => number;
  readonly random?: () => number;
}

/** How long to wait after a busy answer that asked for `retryAfterMs`. */
export function busyWaitMs(retryAfterMs: number | null, random: () => number = Math.random): number {
  const asked = retryAfterMs ?? DOOR_BUSY_WAIT_MAX_MS;
  const wait = Math.min(DOOR_BUSY_WAIT_MAX_MS, Math.max(DOOR_BUSY_WAIT_MIN_MS, asked));
  return wait + Math.round(DOOR_BUSY_JITTER_MS * random());
}

/**
 * Knocks, and when the room says it is busy waits out what it asks (bounded: `DOOR_BUSY_RETRIES` times and
 * `DOOR_BUDGET_MS` in all) and knocks again. Every other answer ends it at once. Reports busy while it waits.
 */
export async function passDoor(walk: DoorWalk): Promise<DoorOutcome> {
  const alive = walk.alive ?? (() => true);
  const now = walk.now ?? (() => Date.now());
  const started = now();
  let retries = 0;
  let told = false;
  try {
    for (;;) {
      const answer = await walk.knock();
      if (!alive()) return { kind: "cancelled" };
      if (answer.kind === "busy") {
        const wait = busyWaitMs(answer.retryAfterMs, walk.random);
        if (retries >= DOOR_BUSY_RETRIES || now() - started + wait > DOOR_BUDGET_MS) return { kind: "room-busy" };
        retries++;
        told = true;
        walk.onBusy?.(true);
        await walk.wait(wait);
        if (!alive()) return { kind: "cancelled" };
        continue;
      }
      return answer.kind === "ticket" || answer.kind === "server-password" ? answer : { kind: answer.kind };
    }
  } finally {
    if (told) walk.onBusy?.(false);
  }
}

/**
 * The ticket a session holds, in memory only. `current` answers null once it is too close to its end to be sent, so a
 * `hello` without one is refused and the door is gone through again with the remembered password. The end is kept on
 * this device's own clock (when the ticket arrived plus its lifetime), never the server's absolute `expiresAt`: a device
 * clock an hour off would otherwise never hold a current ticket.
 */
export class DoorTicket {
  #held: { readonly ticket: string; readonly localEnd: number } | null = null;
  readonly #now: () => number;

  constructor(now: () => number = () => Date.now()) {
    this.#now = now;
  }

  hold(ticket: string): void {
    this.#held = { ticket, localEnd: this.#now() + ROOM_TICKET_LIFETIME_MS };
  }

  /** The ticket to send, or null when none is held or it is about to lapse. */
  current(): string | null {
    return this.#held && this.#held.localEnd - this.#now() > TICKET_MARGIN_MS ? this.#held.ticket : null;
  }

  /** Whether a ticket is held at all, valid or not: a refusal while holding one means the password changed. */
  get held(): boolean {
    return this.#held !== null;
  }

  clear(): void {
    this.#held = null;
  }
}
