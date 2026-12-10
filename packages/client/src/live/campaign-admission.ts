/**
 * Whether the Worker took the game a host just started (or resumed) in a room (docs/online-campaigns.md §4.2). The engine's
 * `start` resolves on the local game alone; the room's own answer is in its state: the table's admission id (`gid`, set by
 * the Worker's `started` acknowledgement) becomes the id this very game derives (`gidOfGame`), or a definitive refusal of this very game
 * arrives. Pure but for the injected room and timers; `platform/campaign-room.ts` supplies the real ones.
 */

/** `aborted`: the visit that asked ended while this waited. */
export type RoomAdmission = "accepted" | "refused" | "timeout" | "aborted";

/** The parts of the room's state an admission is read from. */
export interface AdmissionView {
  /** The room this state is of: a waiter is scoped to the room it was asked in. */
  readonly roomId: string | null;
  readonly gid: string | null;
  /** `gid`: the admission id of the game start the Worker says it refused (null when the refusal names none). */
  readonly refusal: { readonly seq: number; readonly reason: string; readonly gid?: string | null } | null;
}

/** How long the Worker has to admit a started game before the start is called unconfirmed. */
export const ADMISSION_TIMEOUT_MS = 8000;

/**
 * The refusals that end a start for good: the lobby moved on (`lobby-changed`: the live publisher gives up on it) or the
 * room will not take the game (`not-allowed`). `not-saved` is not one: it is a transient storage failure the publisher
 * retries, so the same game can still be admitted after it. Any other (a command out of order, a rate limit on chat or on
 * the campaign copy) is about something else and says nothing of the start.
 */
const DEFINITIVE_START_REFUSALS: ReadonlySet<string> = new Set(["lobby-changed", "not-allowed"]);

/**
 * The answer `now` gives for the game whose admission id is `expected`, given the newest refusal already seen
 * (`seenSeq`); null while the room has said nothing about it. The game's own id wins: it is admitted whatever else came.
 * A refusal answers only when it is definitive and names this very game (its `gid` is `expected`): one with no id, or
 * another game's, cannot be told from a stale or unrelated one, so it is waited past. With no id to expect (the game's
 * identity is unknown) nothing is admitted or refused: the timeout answers.
 */
export function admissionAnswer(
  seenSeq: number | null,
  now: AdmissionView,
  expected: string | null,
): "accepted" | "refused" | null {
  if (expected !== null && now.gid === expected) return "accepted";
  const refusal = now.refusal;
  if (
    expected !== null &&
    refusal &&
    refusal.seq !== seenSeq &&
    refusal.gid === expected &&
    DEFINITIVE_START_REFUSALS.has(refusal.reason)
  ) {
    return "refused";
  }
  return null;
}

export interface AdmissionDeps {
  readonly roomState: () => AdmissionView;
  /** Calls the listener now and at every change; answers the unsubscribe. */
  readonly onRoomState: (listener: (state: AdmissionView) => void) => () => void;
  readonly setTimeout: (run: () => void, ms: number) => unknown;
  readonly clearTimeout: (timer: unknown) => void;
}

/**
 * Snapshots the room's newest refusal now (call it before the start or resume) and answers a waiter for the admission of
 * the game with id `gid` (null: none can be told, so only a refusal or the timeout answers): `accepted` at once if the
 * room already shows it, `refused` on a start refusal after the snapshot (unless `ignoreRefusals`: a resume sends no
 * start, so a refusal says nothing of it), `timeout` after `ADMISSION_TIMEOUT_MS`, `aborted` when `signal` fires or
 * the room is not (or is no longer) `roomId`, the one the start was made in. It never leaves a listener or timer.
 */
export function watchAdmissionWith(
  deps: AdmissionDeps,
  roomId: string | null,
): (gid: string | null, signal?: AbortSignal, options?: { readonly ignoreRefusals?: true }) => Promise<RoomAdmission> {
  // The room the start was made in, handed in by the caller (captured before its awaits), not read here: a snapshot taken
  // after a room switch would be of the new room, and would validate it.
  const before = deps.roomState();
  let seen = before.refusal?.seq ?? null;
  return (gid, signal, options) =>
    new Promise((resolve) => {
      if (signal?.aborted) return resolve("aborted");
      let done = false;
      let stop: (() => void) | null = null;
      let timer: unknown;
      const finish = (answer: RoomAdmission): void => {
        if (done) return;
        done = true;
        deps.clearTimeout(timer);
        signal?.removeEventListener("abort", onAbort);
        // The listener can answer while subscribing, before `stop` exists: the line after the subscribe stops it.
        stop?.();
        resolve(answer);
      };
      const onAbort = (): void => finish("aborted");
      signal?.addEventListener("abort", onAbort);
      timer = deps.setTimeout(() => finish("timeout"), ADMISSION_TIMEOUT_MS);
      stop = deps.onRoomState((state) => {
        if (done) return;
        // Another room's state says nothing of this start.
        if (roomId !== null && state.roomId !== roomId) return finish("aborted");
        const answer = admissionAnswer(seen, state, gid);
        if (answer === "accepted" || (answer && options?.ignoreRefusals !== true)) return finish(answer);
        // An unrelated refusal is seen once and never counts again.
        seen = state.refusal?.seq ?? seen;
      });
      if (done) stop();
    });
}
