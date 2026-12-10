/**
 * The host's driver for the between-scenarios steps of an online campaign (docs/online-campaigns.md section 5.6 task 3).
 * While a room-bound run is between scenarios on the host's device it
 *
 * - publishes the between state (`campaign-between`) on every change, coalesced to stay inside the room's limit (a burst
 *   of 8, then one a second: a publish over it is lost, so the driver keeps its own count a little under that and sends the
 *   newest state when a send is free again);
 * - routes each guest request (`campaign-answer`, `campaign-edit`, `campaign-mark`) through the validators of
 *   `campaign-between-validate.ts`, applies an accepted one through the same `CampaignService` calls and the same fold the
 *   Aftermath uses offline (the host stays the only writer), and answers every request with a `campaign-result`, echoing
 *   its `ref`, whether it was accepted or refused;
 * - holds the host's own group proposals and Lock, and lets the host answer for a seat whose holder is away.
 *
 * The room I/O and the clock are injected, so none of this touches a socket or a timer of its own. Requests are handled one
 * at a time, in the order they arrive, so a revision check and the write it guards never interleave.
 */
import type { CardId, Deck } from "@mc/content";
import type { CampaignChoiceAnswer, CampaignPendingChoice, CardPool } from "@mc/engine";
import type { BetweenSession, BetweenSessionView } from "../campaign/between-session.js";
import type { CampaignService } from "../campaign/campaign-service.js";
import type { CampaignRecord } from "../engine/campaign-storage.js";
import { offersAnswer } from "../view/campaign-aftermath-model.js";
import {
  betweenKeyOf,
  betweenRevOf,
  buildBetweenState,
  EMPTY_BETWEEN_LOCAL,
  withLock,
  withMark,
  withProposed,
  type BetweenLocal,
  type BetweenPendingEntry,
  type BetweenSeatHolder,
} from "./campaign-between.js";
import type {
  CampaignBetweenState,
  CampaignEditMsg,
  CampaignMark,
  CampaignRefusal,
  CampaignResultMsg,
} from "./campaign-between-types.js";
import { campaignSeatId } from "./campaign-room.js";
import {
  validateBetweenAnswer,
  validateBetweenEdit,
  validateBetweenMark,
  type BetweenDeckJudge,
  type BetweenValidateContext,
  type BetweenVerdict,
} from "./campaign-between-validate.js";

/**
 * Publishes the driver keeps below the room's (burst 8, then one a second): a burst of 6, then one every 1.1 seconds, so a
 * clock that runs a little off never lets one through to be dropped.
 */
export const PUBLISH_BURST = 6;
export const PUBLISH_REFILL_MS = 1100;
/** After `stop`, a state the room would not take (no socket) is tried again this many times, then given up. */
export const STOPPED_RETRIES = 30;

/** The wire fields of a guest request as the room relays it to the host (`seat` always set); `picked` and `payload` are unchecked JSON. */
interface WireRequestBase {
  readonly runId: string;
  readonly rev: number;
  readonly ref: number;
  readonly seat: string;
}
export type BetweenWireRequest =
  | (WireRequestBase & { readonly kind: "campaign-answer"; readonly key: string; readonly picked: unknown })
  | (WireRequestBase & {
      readonly kind: "campaign-edit";
      readonly edit: CampaignEditMsg["edit"];
      readonly payload: unknown;
    })
  | (WireRequestBase & { readonly kind: "campaign-mark"; readonly proposalKey: string; readonly mark: CampaignMark });

/** What the host asks for an away seat: the same requests, the run, revision and `ref` filled in by the driver. */
export type BetweenHostRequest =
  | { readonly kind: "campaign-answer"; readonly seat: string; readonly key: string; readonly picked: unknown }
  | {
      readonly kind: "campaign-edit";
      readonly seat: string;
      readonly edit: CampaignEditMsg["edit"];
      readonly payload: unknown;
    }
  | {
      readonly kind: "campaign-mark";
      readonly seat: string;
      readonly proposalKey: string;
      readonly mark: CampaignMark;
    };

/** The `campaign-between` message the driver sends (the room's fields plus the seat rows the guest's page needs). */
export type BetweenPublishMsg = { readonly kind: "campaign-between" } & CampaignBetweenState;
/** The `campaign-result` message the driver sends to the asking seat. */
export type BetweenResultMsg = { readonly kind: "campaign-result" } & CampaignResultMsg;
export type BetweenOutgoing = BetweenPublishMsg | BetweenResultMsg;

export type BetweenHostService = Pick<
  CampaignService,
  "load" | "setSeatDeck" | "switchSeatHero" | "setSeatRewardIncluded" | "optIntoDeckFreeze"
>;

export interface BetweenHostDeps {
  readonly session: BetweenSession;
  readonly service: BetweenHostService;
  /** Sends one message into the room (the wiring adds the envelope: `v`, `ch`). */
  /**
   * Returns false when the message could not go out (the room's socket is not up). A state that did not go out is sent again
   * (see `republish` and the retry in `flush`); a result that did not is dropped, and the guest's request times out.
   */
  readonly send: (msg: BetweenOutgoing) => boolean;
  /**
   * Subscribes to the guest requests the room relays to the host. `from` is the participant who sent it when the room says
   * (it already checked they hold `seat`); without it the driver takes the seat's current holder.
   */
  readonly onRequest: (handler: (msg: BetweenWireRequest, from?: string) => void) => () => void;
  /** The room's roster as the seats see it, read fresh at each use: who holds each seat and who the host is. */
  readonly holders: () => { readonly hostId: string | null; readonly seats: readonly BetweenSeatHolder[] };
  /** Judges a deck the campaign's way (`campaignDeckJudgeOf` over the loaded campaign and card pool) for the record as it is now. */
  readonly judge: (record: CampaignRecord) => BetweenDeckJudge;
  readonly pool?: () => CardPool;
  /** `(record) => optionalFreezeEligibleOf(definition, record)`: whether opting into the deck freeze would freeze a seat now. */
  readonly freezeEligible?: (record: CampaignRecord) => (seatNumber: number) => boolean;
  /** The seat that answers a first-player question; absent or null: the host decides it. */
  readonly firstPlayerSeat?: () => number | null;
  /**
   * Subscribes to the room refusing one of this driver's publishes as rate limited (it is lost); the driver sends the newest
   * state again after a second. Optional: without it a lost publish is only repaired by the next change.
   */
  readonly onPublishRefused?: (handler: () => void) => () => void;
  readonly now: () => number;
  readonly after: (ms: number, run: () => void) => () => void;
}

export interface BetweenHost {
  /** The state as it would be published now. */
  state(): CampaignBetweenState | null;
  /** The room's roster changed (someone joined, left or was handed a seat): publish the new statuses. */
  holdersChanged(): void;
  /** The room's connection came back: sends the newest state again whether or not it changed (the room may have lost it). */
  republish(): void;
  /** The host's pick for a group (or host-decided first-player) question, shown to everyone before it locks. */
  propose(key: string, picked: readonly string[]): BetweenVerdict;
  /** The host locks its proposal for `key` (marks are advisory): the pick goes into the fold as the answer. */
  lock(key: string): Promise<BetweenVerdict>;
  /**
   * The host acts for a seat whose holder is away (the validators allow the host only then): the same checks and the same
   * writes as the holder's own request. Nothing is sent to the seat (it has no holder to read it).
   */
  submitAsHost(request: BetweenHostRequest): Promise<BetweenVerdict>;
  /** Calls `listener` whenever the between state changed (an answer, a mark, a proposal, the roster): the host's screen redraws. */
  onChange(listener: () => void): () => void;
  stop(): void;
}

const isStringList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === "string");

const isRecordOf = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Whether `payload` has the shape of a `RoomDeck` (what the checks and `deckContentsOfRoomDeck` read). */
const isRoomDeckShape = (payload: unknown): boolean =>
  isRecordOf(payload) &&
  typeof payload.hero === "string" &&
  isStringList(payload.aspects) &&
  Array.isArray(payload.cards) &&
  payload.cards.every((line) => isRecordOf(line) && typeof line.cardId === "string" && Number.isInteger(line.quantity));

/** The edit as the validators' typed message, or null when the unchecked JSON is not shaped like one. */
function editMsgOf(msg: Extract<BetweenWireRequest, { kind: "campaign-edit" }>): CampaignEditMsg | null {
  const base = { runId: msg.runId, rev: msg.rev, seat: msg.seat, ref: msg.ref };
  switch (msg.edit) {
    case "deck":
    case "switch":
      return isRoomDeckShape(msg.payload)
        ? ({ ...base, edit: msg.edit, payload: msg.payload } as CampaignEditMsg)
        : null;
    case "reward":
      return isRecordOf(msg.payload) &&
        typeof msg.payload.cardId === "string" &&
        typeof msg.payload.included === "boolean"
        ? { ...base, edit: "reward", payload: { cardId: msg.payload.cardId, included: msg.payload.included } }
        : null;
    case "freeze":
      return { ...base, edit: "freeze" };
    default:
      return null;
  }
}

/** Whether `picked` is a legal answer to `choice`: each option once, inside its bounds, and offered. */
function legalPick(choice: CampaignPendingChoice, picked: readonly string[]): boolean {
  if (new Set(picked).size !== picked.length) return false;
  const max = choice.maxSelections ?? Math.min(choice.count, choice.options.length);
  const min = choice.minSelections ?? (choice.optional ? 0 : Math.min(choice.count, choice.options.length));
  if (picked.length < min || picked.length > max) return false;
  return offersAnswer(choice, {
    instructionId: choice.instructionId,
    slot: choice.slot,
    seatNumber: choice.seatNumber,
    picked: [...picked],
  });
}

const groupOf = (choice: Pick<CampaignPendingChoice, "instructionId" | "slot">): string =>
  `${choice.instructionId}\u0000${choice.slot}`;

/** Starts the driver on a session. The host's screen keeps running as it does offline; this only listens and publishes. */
export function startBetweenHost(deps: BetweenHostDeps): BetweenHost {
  const { session, service } = deps;
  let stopped = false;
  let record: CampaignRecord | null = null;
  let step = session.view().step;
  /** The question the fold is blocked on now, plus the seats' answers to the printed choice it belongs to. */
  let entries: BetweenPendingEntry[] = [];
  let answered: BetweenPendingEntry[] = [];
  let local: BetweenLocal = EMPTY_BETWEEN_LOCAL;

  // ----- Publishing -------------------------------------------------------------------------------------------------
  let tokens = PUBLISH_BURST;
  let refilledAt = deps.now();
  let dirty = false;
  let cancelTimer: (() => void) | null = null;
  let lastSent: string | null = null;
  let unsentRetries = 0;

  const buildState = (): CampaignBetweenState | null => {
    if (!record) return null;
    const roster = deps.holders();
    return buildBetweenState({
      record,
      step,
      pending: entries,
      holders: roster.seats,
      local,
      ...(deps.pool ? { pool: deps.pool() } : {}),
      firstPlayerSeat: deps.firstPlayerSeat?.() ?? null,
      ...(deps.freezeEligible ? { freezeEligible: deps.freezeEligible(record) } : {}),
    });
  };

  const refill = (): void => {
    const now = deps.now();
    if (tokens >= PUBLISH_BURST) {
      refilledAt = now;
      return;
    }
    const earned = Math.floor((now - refilledAt) / PUBLISH_REFILL_MS);
    if (earned <= 0) return;
    tokens = Math.min(PUBLISH_BURST, tokens + earned);
    refilledAt += earned * PUBLISH_REFILL_MS;
  };

  // The room's own bucket is per room and outlives this driver (a new visit starts a new driver with a full local budget while
  // the room may have little left), so a publish the room refused as rate limited (`onPublishRefused`) is sent again, as the
  // newest state, after one refill.
  const resendAfterRefusal = (): void => {
    if (stopped && !dirty) return;
    lastSent = null;
    dirty = true;
    tokens = 0;
    refilledAt = deps.now();
    clearTimer();
    cancelTimer = deps.after(PUBLISH_REFILL_MS, flush);
  };

  /** Sends the newest state if a send is free, else waits until one is: only the latest is ever sent. */
  function flush(): void {
    cancelTimer = null;
    // After `stop` this still runs once more for a state waiting to go out (the run's `done`): its timer is left alive.
    if (!dirty) return;
    refill();
    if (tokens < 1) {
      cancelTimer = deps.after(Math.max(0, refilledAt + PUBLISH_REFILL_MS - deps.now()), flush);
      return;
    }
    const state = buildState();
    dirty = false;
    if (!state) return;
    const msg: BetweenPublishMsg = { kind: "campaign-between", ...state };
    const text = JSON.stringify(msg);
    // The room keeps the latest and sends it to anyone who joins: an unchanged state costs a send and says nothing.
    if (text === lastSent) return;
    tokens -= 1;
    lastSent = text;
    if (deps.send(msg) === false) {
      // Never reached the room: the send costs nothing, the state stays owed, and it goes again after a refill (or at once on
      // `republish`). After `stop` the retries are bounded, so a room that never returns does not keep a timer alive forever.
      tokens += 1;
      lastSent = null;
      dirty = true;
      unsentRetries += 1;
      if (!stopped || unsentRetries <= STOPPED_RETRIES) cancelTimer = deps.after(PUBLISH_REFILL_MS, flush);
      return;
    }
    unsentRetries = 0;
  }

  const clearTimer = (): void => {
    cancelTimer?.();
    cancelTimer = null;
  };

  const changeListeners = new Set<() => void>();
  const publish = (): void => {
    if (stopped) return;
    for (const listener of [...changeListeners]) listener();
    dirty = true;
    if (!cancelTimer) flush();
  };

  // ----- Following the host's screen -----------------------------------------------------------------------------------
  const revOf = (value: CampaignRecord): number => betweenRevOf(value);

  function follow(view: BetweenSessionView): void {
    step = view.step;
    // A record the screen still holds from before one of the driver's own writes is older: keep the newer one.
    if (view.record && (!record || view.record.id !== record.id || revOf(view.record) >= revOf(record))) {
      record = view.record;
    }
    if (view.pending) {
      const group = groupOf(view.pending);
      answered = answered.filter((entry) => groupOf(entry.choice) === group);
      entries = [...answered, { choice: view.pending }];
    } else {
      answered = [];
      entries = [];
    }
    // Proposals, marks and locks belong to the questions still open; a question that has moved on takes its own away.
    const open = new Set(entries.map((entry) => betweenKeyOf(entry.choice)));
    const keep = <T>(by: Readonly<Record<string, T>>): Record<string, T> =>
      Object.fromEntries(Object.entries(by).filter(([key]) => open.has(key)));
    local = {
      proposed: keep(local.proposed),
      marks: keep(local.marks),
      locked: local.locked.filter((key) => open.has(key)),
    };
    publish();
  }

  // ----- Requests -------------------------------------------------------------------------------------------------------
  const contextOf = (current: CampaignRecord): BetweenValidateContext => ({
    runId: current.id as string,
    record: current,
    pending: entries,
    lockedProposals: local.locked,
    holders: deps.holders().seats,
    hostId: deps.holders().hostId,
    firstPlayerSeat: deps.firstPlayerSeat?.() ?? null,
    ...(deps.pool ? { pool: deps.pool() } : {}),
    judge: deps.judge(current),
    ...(deps.freezeEligible ? { freezeEligible: deps.freezeEligible(current) } : {}),
  });

  const refused = (why: CampaignRefusal, reason: string): BetweenVerdict => ({ ok: false, refused: why, reason });
  const accepted: BetweenVerdict = { ok: true };

  /** Writes an accepted edit through the service. A failed write reloads the run, so the next request sees the truth. */
  async function applyEdit(current: CampaignRecord, edit: ValidatedEdit): Promise<BetweenVerdict> {
    try {
      const next = await writeEdit(current, edit);
      record = next;
      session.adoptRecord(next);
      publish();
      return accepted;
    } catch (error) {
      const latest = await service.load(current.id as string).catch(() => null);
      if (latest) record = latest;
      publish();
      const moved = latest !== null && revOf(latest) !== revOf(current);
      const detail = error instanceof Error ? error.message : String(error);
      return moved ? refused("stale", "The campaign changed; reloading its state.") : refused("illegal", detail);
    }
  }

  async function writeEdit(current: CampaignRecord, edit: ValidatedEdit): Promise<CampaignRecord> {
    switch (edit.kind) {
      case "deck":
        return service.setSeatDeck(current, edit.seatNumber, edit.deck as unknown as Deck);
      case "switch":
        return service.switchSeatHero(current, edit.seatNumber, edit.deck as unknown as Deck);
      case "reward":
        return service.setSeatRewardIncluded(current, edit.seatNumber, edit.cardId as CardId, edit.included);
      case "freeze":
        return service.optIntoDeckFreeze(current, edit.seatNumber);
    }
  }

  /** Feeds a checked answer into the fold; the seat's pick stays visible to everyone until its printed choice is done. */
  async function applyAnswer(choice: CampaignPendingChoice, answer: CampaignChoiceAnswer): Promise<BetweenVerdict> {
    const before = answered;
    if (choice.chooser === "eachSeat") answered = [...answered, { choice, picked: answer.picked }];
    const took = await session.answer(answer);
    if (!took) {
      answered = before;
      return refused("stale", "The host is busy with another step; try again.");
    }
    return accepted;
  }

  async function run(msg: BetweenWireRequest, sender: string): Promise<BetweenVerdict> {
    const current = record;
    if (!current || stopped) return refused("stale", "The campaign is not between scenarios.");
    if (step === "done") return refused("stale", "The between-scenarios steps are over.");
    const ctx = contextOf(current);
    switch (msg.kind) {
      case "campaign-answer": {
        if (!isStringList(msg.picked)) return refused("illegal", "That pick is not a list of options.");
        const verdict = validateBetweenAnswer(ctx, sender, { ...msg, picked: msg.picked });
        if (!verdict.ok) return verdict;
        if (verdict.choice.chooser === "firstPlayer") {
          // The first player's pick is its holder's call, so it locks as it goes in.
          const key = betweenKeyOf(verdict.choice);
          const unlocked = local;
          local = withLock(withProposed(local, key, verdict.answer.picked), key);
          publish();
          const took = await applyAnswer(verdict.choice, verdict.answer);
          // A refused answer takes its lock (and the proposal) back, so the seat can answer again.
          if (!took.ok) {
            local = unlocked;
            publish();
          }
          return took;
        }
        return applyAnswer(verdict.choice, verdict.answer);
      }
      case "campaign-edit": {
        const typed = editMsgOf(msg);
        if (!typed) return refused("illegal", "That edit is not shaped like one.");
        const verdict = validateBetweenEdit(ctx, sender, typed);
        if (!verdict.ok) return verdict;
        return applyEdit(current, verdict.apply);
      }
      case "campaign-mark": {
        const verdict = validateBetweenMark(ctx, sender, msg);
        if (!verdict.ok) return verdict;
        local = withMark(local, msg.proposalKey, verdict.seatNumber, msg.mark);
        publish();
        return accepted;
      }
    }
  }

  const resultOf = (msg: { runId: string; ref: number; seat: string }, verdict: BetweenVerdict): BetweenResultMsg => ({
    kind: "campaign-result",
    runId: msg.runId,
    rev: record ? revOf(record) : 0,
    ref: msg.ref,
    seat: msg.seat,
    ...(verdict.ok ? {} : { refused: verdict.refused, reason: verdict.reason }),
  });

  /** One request at a time: a revision check and the write it guards never interleave with the next request. */
  let queue: Promise<unknown> = Promise.resolve();
  const enqueue = <T>(work: () => Promise<T>): Promise<T> => {
    const next = queue.then(work, work);
    queue = next.catch(() => undefined);
    return next;
  };

  const handle = (msg: BetweenWireRequest, from?: string): Promise<BetweenVerdict> =>
    enqueue(async () => {
      const sender =
        from ?? deps.holders().seats.find((seat) => campaignSeatId(seat.seatNumber) === msg.seat)?.holder ?? "";
      let verdict: BetweenVerdict;
      try {
        verdict = await run(msg, sender);
      } catch (error) {
        verdict = refused("illegal", error instanceof Error ? error.message : "That request failed.");
      }
      // Every request is answered; a `ref` the room would drop as malformed has nobody to answer.
      if (!stopped && Number.isInteger(msg.ref) && msg.ref >= 0) deps.send(resultOf(msg, verdict));
      return verdict;
    });

  const unsubscribeRequests = deps.onRequest((msg, from) => void handle(msg, from));
  const unsubscribeSession = session.onChange(follow);
  const unsubscribeRefused = deps.onPublishRefused?.(resendAfterRefusal);
  follow(session.view());

  return {
    state: buildState,
    holdersChanged: publish,
    republish() {
      if (stopped) return;
      lastSent = null;
      unsentRetries = 0;
      dirty = true;
      clearTimer();
      flush();
    },
    onChange(listener) {
      changeListeners.add(listener);
      return () => void changeListeners.delete(listener);
    },
    propose(key, picked) {
      const entry = entries.find((candidate) => betweenKeyOf(candidate.choice) === key);
      if (!entry || entry.choice.chooser === "eachSeat") return refused("not-offered", "That is not a group proposal.");
      if (local.locked.includes(key)) return refused("stale", "That proposal is already locked.");
      if (!legalPick(entry.choice, picked)) return refused("illegal", "That pick is not one of the options offered.");
      local = withProposed(local, key, picked);
      publish();
      return accepted;
    },
    lock: (key) =>
      enqueue(async () => {
        const entry = entries.find((candidate) => betweenKeyOf(candidate.choice) === key);
        if (!entry || entry.choice.chooser === "eachSeat")
          return refused("not-offered", "That is not a group proposal.");
        if (local.locked.includes(key)) return refused("stale", "That proposal is already locked.");
        const picked = local.proposed[key];
        if (!picked) return refused("illegal", "Propose an answer before locking.");
        if (!legalPick(entry.choice, picked)) return refused("illegal", "That pick is not one of the options offered.");
        local = withLock(local, key);
        publish();
        const verdict = await applyAnswer(entry.choice, {
          instructionId: entry.choice.instructionId,
          slot: entry.choice.slot,
          seatNumber: entry.choice.seatNumber,
          picked: [...picked],
        });
        if (!verdict.ok) {
          local = { ...local, locked: local.locked.filter((locked) => locked !== key) };
          publish();
        }
        return verdict;
      }),
    submitAsHost: (request) =>
      enqueue(async () => {
        const current = record;
        const hostId = deps.holders().hostId;
        if (!current || !hostId) return refused("stale", "The campaign is not between scenarios.");
        const base = { runId: current.id as string, rev: revOf(current), ref: 0 };
        const msg = { ...request, ...base } as BetweenWireRequest;
        try {
          return await run(msg, hostId);
        } catch (error) {
          return refused("illegal", error instanceof Error ? error.message : "That request failed.");
        }
      }),
    stop() {
      if (stopped) return;
      // A last state still waiting (the run's `done`) goes out now if a send is free; the room keeps it for later joiners.
      unsubscribeRequests();
      unsubscribeSession();
      unsubscribeRefused?.();
      // The last state (the run's `done`) always goes out: now if a send is free, else when the pending timer fires, which is
      // left alive on purpose. Requests still queued or in flight at stop get no `campaign-result` (the guest's page is
      // leaving the step with the `done` state).
      stopped = true;
      if (dirty && !cancelTimer) flush();
    },
  };
}

type ValidatedEdit = Extract<ReturnType<typeof validateBetweenEdit>, { ok: true }>["apply"];
