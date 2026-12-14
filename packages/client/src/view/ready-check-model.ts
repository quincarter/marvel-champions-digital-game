import { everyoneReady, mayAskReady, readyCheckPeople } from "@mc/sync-worker/room-protocol";
import type {
  ReadyCheckAnswer,
  ReadyCheckEnd,
  ReadyCheckPerson,
  ReadyCheckStatus,
  RoomParticipant,
  RoomState,
} from "../live/room-state.js";

/**
 * What the screens read of a room's ready check (#1490): pure over `RoomState` and the device clock. It carries codes
 * (`ReadyCheckStatus`, `ReadyCheckEnd`), never words; the UI translates them. Advice only: nothing here gates Start.
 */

/** This device's own part in the check. */
export interface ReadyCheckMine {
  /** The check asks me: I hold a seat (the host's seats count as ready) and I am no spectator or watch-only viewer. */
  readonly asked: boolean;
  /** I am the one who asked (the host; the organizer in an Epic room). */
  readonly asker: boolean;
  /** My answer so far (`not-yet` wins over `ready` across my seats); null while I have not answered. */
  readonly answer: ReadyCheckAnswer | null;
  /** Where I stand, as everyone else sees it; null when not asked. */
  readonly status: ReadyCheckStatus | null;
  /** The Ready / Not yet buttons apply: asked, not the asker, the check still runs and my build can answer. */
  readonly mayAnswer: boolean;
}

export interface ReadyCheckView {
  readonly id: number;
  /** Still counting down: not ended by the room and not out of time on this device. */
  readonly running: boolean;
  /** Why it ended; null while running. A check whose time ran out here reads `timeout` before the room says so. */
  readonly ended: ReadyCheckEnd | null;
  /** Whole seconds left, rounded up (30 right after it starts); 0 once it has ended. */
  readonly secondsLeft: number;
  readonly durationSeconds: number;
  /** Everyone asked, in the lobby's seat order, with the asker among them. */
  readonly people: readonly ReadyCheckPerson[];
  /** How many of `askedCount` are ready (the asker counts: "2 of 3"). */
  readonly readyCount: number;
  readonly askedCount: number;
  /** Everyone asked is ready and someone besides the asker was asked. */
  readonly allReady: boolean;
  readonly mine: ReadyCheckMine;
}

const toParticipant = (p: RoomParticipant) => ({
  id: p.id,
  name: p.name,
  role: p.role,
  ...(p.organizer ? { organizer: true as const } : {}),
  ...(p.readyCheck ? { readyCheck: true as const } : {}),
});

const isEpic = (state: RoomState): boolean => state.mode === "epic";

/**
 * Whether this device may ask the table if it is ready: the room offers it, I am the host (the organizer in an Epic
 * room), and someone besides me holds a seat (the room refuses a check nobody could answer).
 */
export function mayAskReadyCheck(state: RoomState): boolean {
  if (!state.readyCheckOffered || state.connection !== "connected") return false;
  const me = state.participants.find((p) => p.me);
  if (!me || me.watchOnly || !mayAskReady(toParticipant(me), isEpic(state))) return false;
  // A seat its holder left during a game is not asked (the room skips it too).
  return state.seats.some((seat) => seat.holder !== null && seat.holder !== me.id && seat.left !== true);
}

/**
 * How long an ended check still shows its answers (the lobby's seat rows and count, the host's result), in ms. After that
 * every device reads none, as a device that joins or reconnects then does (the room sends only a running check).
 */
export const READY_CHECK_LINGER_MS = 10_000;

/** The ready check as this device shows it at `now` (device clock, ms), or null when none runs or lingers. */
export function readyCheckView(state: RoomState, now: number): ReadyCheckView | null {
  const got = state.readyCheck;
  if (!state.readyCheckOffered || !got) return null;
  const { check, receivedAt } = got;
  const left = check.ended ? 0 : check.leftMs - Math.max(0, now - receivedAt);
  const ended: ReadyCheckEnd | null = check.ended ?? (left <= 0 ? "timeout" : null);
  // When it ended on this device's clock: the room's word arrived at `receivedAt`; a local timeout at its deadline.
  const endedAt = check.ended ? receivedAt : receivedAt + check.leftMs;
  if (ended !== null && now - endedAt > READY_CHECK_LINGER_MS) return null;
  const running = ended === null;
  const participants = state.participants.map(toParticipant);
  const people = readyCheckPeople(
    { answers: check.answers, ...(ended ? { ended } : {}) },
    state.seats.map((seat) => ({
      id: seat.id,
      ...(seat.holder === null ? {} : { holder: seat.holder }),
      ...(seat.holderName === null ? {} : { holderName: seat.holderName }),
      ...(seat.left === true ? { left: true } : {}),
    })),
    participants,
    isEpic(state),
  );
  const me = state.participants.find((p) => p.me);
  const person = me && !me.watchOnly ? people.find((p) => p.holder === me.id) : undefined;
  // The asker need not hold a seat (an Epic organizer without a table, a host who sits out): they still see the result.
  const asker = me !== undefined && !me.watchOnly && mayAskReady(toParticipant(me), isEpic(state));
  const own = person ? person.seats.map((seat) => check.answers[seat]) : [];
  const answer: ReadyCheckAnswer | null = own.includes("not-yet") ? "not-yet" : own.includes("ready") ? "ready" : null;
  return {
    id: check.id,
    running,
    ended,
    secondsLeft: running ? Math.ceil(left / 1000) : 0,
    durationSeconds: Math.round(check.durationMs / 1000),
    people,
    readyCount: people.filter((p) => p.status === "ready").length,
    askedCount: people.length,
    allReady: everyoneReady(people),
    mine: {
      asked: person !== undefined,
      asker,
      answer,
      status: person?.status ?? null,
      mayAnswer: running && person !== undefined && !person.asker && person.status !== "cannot-answer",
    },
  };
}
