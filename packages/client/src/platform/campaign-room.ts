/**
 * A room that plays a campaign run (docs/online-campaigns.md §4.2), wired to the real room, storage and engine. The logic
 * is in `live/campaign-room-host.ts` and `live/campaign-room.ts`; this module only supplies their effects. It is the one
 * place the campaign screens reach the room from, and they import it lazily (`import("../platform/campaign-room.js")`),
 * so single player and offline play never load room code. `campaign/room-binding.ts` carries the bound run id to them
 * synchronously once this module is loaded.
 */
import { activeAttemptGamesOf } from "../campaign/unfolded-game.js";
import { createResultToRecordReader } from "../campaign/result-to-record.js";
import { issueTitleIn } from "../campaign/campaign-text.js";
import { issueStoryFor } from "../campaign/story.js";
import { onCampaignWritten } from "../campaign/campaign-writes.js";
import {
  resultToRecord,
  setCampaignCopyTooLarge,
  setResultToRecord,
  setRoomBoundRunId,
} from "../campaign/room-binding.js";
import { campaignCardsById } from "../content/campaign-pool.js";
import type { CampaignRecord } from "../engine/campaign-storage.js";
import { t } from "../i18n/translate.js";
import { watchAdmissionWith, type AdmissionView } from "../live/campaign-admission.js";
import { recordPreflight } from "../live/campaign-preflight-answer.js";
import { gidOfGame } from "../live/live-publisher.js";
import { createCopyResync } from "../live/campaign-resync.js";
import { createCopySender } from "../live/campaign-copy-sender.js";
import {
  boundCampaignRunOf,
  createLobbyReconciler,
  hostCampaignRunWith,
  startCampaignIssueWith,
  type CampaignIssueStart,
  type CampaignRoomView,
  type HostCampaignResult,
} from "../live/campaign-room-host.js";
import { syncBetweenHost } from "./campaign-between-room.js";
import { campaignRecordCanHost } from "../view/campaign-list-model.js";
import { missingMods } from "../view/room-lobby-model.js";
import { campaignCopyFits, campaignCopyOf, campaignRevOf, hydrateCampaignRecord } from "../live/campaign-room.js";
import {
  betweenResumeOf,
  createHandoverTrigger,
  handoverPhaseOf,
  promoteSuccessorRun,
  checkSuccessorRun,
  type HandoverCheck,
  refreshedHandover,
  type CampaignHandover,
  type HandoverRefusal,
  type RoomCopy,
} from "../live/campaign-handover.js";
import { staleResultOf } from "../live/campaign-between-host.js";
import { FIRST_TABLE } from "@mc/sync-worker/room-protocol";
import { announceHandBack, createHandBack, ownGenOf, type HandBackPlan } from "../view/campaign-handback.js";
import type { RoomState } from "../live/room-state.js";
import { loadedPacks, onLoadedPacksChange } from "../packs/pack-registry.js";
import { onSyncApplied } from "../sync/sync-events.js";
import { rememberCampaignSeat, syncedCampaignSeat } from "./campaign-seat-memory.js";
import { campaignSeatsHeldHere } from "./campaign-seat-mine.js";
import { askSyncForSeat } from "./seat-sync.js";
import { appSession, campaignService } from "../session.js";
import { readHostSettings } from "../view/host-settings-memory.js";
import { cardDisplayName } from "../view/hero-names.js";
import { ROOM_SEATS_DEFAULT, clampSeatCount, seatSpecsOf } from "../view/room-table-setup.js";
import { startBlock } from "../view/room-lobby-model.js";
import { stampOfRecord } from "../engine/campaign-storage.js";
import type { CampaignStamp } from "../campaign/campaign-stamp.js";
import { setHostStampReader } from "../live/campaign-host-stamp.js";
import {
  createResumeWiring,
  seatNumberOfId,
  type RoomVersion,
  type TakeRoomVersionResult,
} from "../live/campaign-resume-wiring.js";
import { divergedHoldersOf, hostIdOf, resumeOfRoom, type DivergedHolder } from "../live/campaign-resume-room.js";
import type { ResumeStatus } from "../live/campaign-resume.js";
import type { KeepReport } from "../live/campaign-copy-keeper.js";
import {
  handOffHost,
  onCampaignRequest,
  onRoomHostEvent,
  onRoomState,
  requestSeat,
  roomState,
  seatMappingAt,
  sendCampaignCopy,
  sendCampaignHave,
  sendCampaignResult,
  setLobby,
  startGame,
} from "./room.js";
import { watchGameNotAdmitted } from "./live-watch.js";

import { currentBetweenHost } from "./campaign-between-room.js";
export { currentBetweenHost };
export type { CampaignIssueStart, HostCampaignResult };

const heroName = (identityCardId: string): string => {
  const card = campaignCardsById().get(identityCardId);
  return card ? cardDisplayName(card) : identityCardId;
};

const issueName = (record: Pick<CampaignRecord, "campaignId">, nodeId: string): string | undefined => {
  const story = issueStoryFor(record.campaignId as string, nodeId);
  return story ? issueTitleIn(record.campaignId as string, nodeId, story.title) : undefined;
};

const viewOf = (state: RoomState): CampaignRoomView => ({
  role: state.role,
  connection: state.connection,
  seats: state.seats,
  refusalSeq: state.refusal?.seq ?? null,
  roomId: state.roomId,
  rev: state.rev,
  campaign: state.settings?.campaign ?? null,
  mods: state.settings?.mods ?? [],
  modsAllowed: state.modsAllowed,
  mode: state.mode,
  // A room that ended or never came up binds nothing: the Aftermath goes on to the opener, the Briefing starts offline.
  boundRunId: boundCampaignRunOf(state),
});

/** Runs this device has folded to a win: the campaign is over, so the room no longer plays it (the copy was still sent). */
const finished = new Set<string>();

/** The room's binding as the campaign screens see it: null once the run is won. */
function visibleBound(state: RoomState): string | null {
  const bound = viewOf(state).boundRunId;
  return bound !== null && finished.has(bound) ? null : bound;
}

/** The run the room is bound to (the host's view of the room's settings), or null. */
export const boundCampaignRunId = (): string | null => visibleBound(roomState());

/** The newest run published for the bound room, sent again whenever the room connects (an equal revision is ignored). */
let latest: CampaignRecord | null = null;

/**
 * Keeps this device's copy of the bound run and says which copy it holds (`live/campaign-resume-wiring.ts`): a seat holder
 * stores the room's copy once the room is quiet and again on leaving, the host and every seat holder send `campaign-have`,
 * and a device asks for the hero its player last held, on this device or (with sync on) on any of theirs.
 */
const resumeWiring = createResumeWiring({
  store: (record, mark) => campaignService().storeCopy(record, mark),
  replaceCopy: (runId, expected, record, mark) => campaignService().replaceCopy(runId, expected, record, mark),
  // One storage transaction: the expected stamp and "the room's line is ahead" are both checked inside it.
  replaceRun: (runId, expected, record, mark) => campaignService().replaceRun(runId, expected, record, mark),
  stored: async (runId) => {
    const record = await campaignService().load(runId);
    return record
      ? { stamp: stampOfRecord(record), ...(record.online ? { online: record.online } : {}) }
      : { stamp: null };
  },
  sendHave: sendCampaignHave,
  requestSeat,
  missesMods: (settings) => missingMods(settings?.mods ?? [], loadedPacks()).length > 0,
  syncedSeat: syncedCampaignSeat,
  rememberSeat: (runId, seatNumber) => rememberCampaignSeat(runId, seatNumber),
  freshSeats: () => askSyncForSeat(Date.now, () => resumeWiring.caughtUp()),
  now: () => Date.now(),
  after: (ms, run) => {
    const timer = setTimeout(run, ms);
    return () => clearTimeout(timer);
  },
});

// The lobby's Start gate reads the host's stamp through this reader, so it agrees with the hard gate below.
setHostStampReader((runId) => resumeWiring.hostStamp(runId));

/** The Resume panel's input for the bound run: per seat standing, the Start blocks, who to hand the table to. Null: no run. */
export function campaignResume(state: RoomState = roomState()): ResumeStatus | null {
  const bound = state.settings?.campaign?.runId;
  return resumeOfRoom(state, state.role === "host" && bound ? resumeWiring.hostStamp(bound) : undefined);
}

/** The holders whose copy is another line than the table's (the conflict prompt's inputs, host side), or none. */
export function divergedHolders(state: RoomState = roomState()): readonly DivergedHolder[] {
  return divergedHoldersOf(campaignResume(state), state);
}

/** What came of the latest store of the room's copy on this device, or null before one (guest side). */
export const copyKeepReport = (): KeepReport | null => resumeWiring.keepReport();
/** The latest store that kept no copy (`cap`, `diverged`, `newer`, `own-run`, `too-big`, `failed`): the "no copy is kept" line. */
export const copyNotKept = (): KeepReport | null => resumeWiring.notKept();
/** Calls `listener` whenever the keeper reports; returns the unsubscribe. */
export const onCopyKeep = (listener: (report: KeepReport | null) => void): (() => void) =>
  resumeWiring.onKeep(listener);
/**
 * The conflict prompt's Replace (guest side): swaps this device's diverged copy for the table's in one storage transaction.
 * `expected` is the stamp of the copy the player agreed to discard (the lobby's own row); without it the copy stored when
 * Replace is pressed is the one meant. True only once the table's copy is committed; false leaves the old copy as it was.
 */
export const replaceCopyWithTable = (runId: string, expected?: CampaignStamp): Promise<boolean> =>
  resumeWiring.replaceWithTable(runId, expected);

/**
 * The original host's own run when the room changed hands and the room's line is ahead of it (docs/host-migration.md 2.14,
 * owner's answer 5A), or null. The screen shows "the room's version is newer" for `kind: "newer"`, with an explicit confirm
 * that calls `takeRoomVersion`; `kind: "diverged"` is never offered as a swap.
 */
export const roomVersion = (): RoomVersion | null => resumeWiring.roomVersion();
/** Calls `listener` whenever `roomVersion` changes; returns the unsubscribe. */
export const onRoomVersion = (listener: (version: RoomVersion | null) => void): (() => void) =>
  resumeWiring.onRoomVersion(listener);
/**
 * "Take the room's version", only after the player's explicit confirm: replaces this device's own run with the room's version
 * atomically. `expected` is the offer's `mine`; a run that changed since is left alone (`changed`).
 */
export const takeRoomVersion = (runId: string, expected?: CampaignStamp): Promise<TakeRoomVersionResult> =>
  resumeWiring.takeRoomVersion(runId, expected);

const lobbyNames = {
  heroName,
  issueName,
  get choiceLabel(): string {
    return t("briefing.room.issueChosen");
  },
  // The room's summary carries it too, so every seat's lobby says the result waits to be recorded (issue #1568).
  toRecord: (runId: string) => {
    const pending = resultToRecord();
    return pending && pending.runId === runId ? pending.result : null;
  },
};

const reconciler = createLobbyReconciler({
  room: () => viewOf(roomState()),
  latest: () => latest,
  names: lobbyNames,
  setLobby,
});

const sender = createCopySender({
  send: (record) => {
    const room = roomState();
    // The run may have been unbound while this waited: nothing to send, nothing to keep.
    if (viewOf(room).boundRunId !== record.id) return "dropped";
    // The room's socket drops a message sent while it is not connected: keep the record and send it on reconnect.
    if (room.connection !== "connected") return "wait";
    const copy = campaignCopyOf(record);
    // Over the room's one-message limit: never sent (it would be refused, and again on every write). The lobby says so.
    const fits = campaignCopyFits(copy);
    setCampaignCopyTooLarge(!fits);
    if (!fits) return "dropped";
    sendCampaignCopy(copy.runId, copy.rev, copy.record);
    // Delivered only once the room echoes it (`onRoomState` below tells the sender); until then it is sent again.
    return "sent";
  },
  now: () => Date.now(),
  after: (ms, run) => {
    const timer = setTimeout(run, ms);
    return () => clearTimeout(timer);
  },
});

/** Compares the saved run with what the room keeps whenever this device is the connected host of a bound room. */
const resync = createCopyResync({
  room: () => {
    const state = roomState();
    return { ...viewOf(state), copy: state.campaignCopy };
  },
  load: async (id) => campaignService().load(id),
  newest: () => latest,
  publish: (record) => publishCampaignCopy(record),
  adopt: (record) => {
    if (latest && latest.id === record.id && (latest.revision ?? 0) > (record.revision ?? 0)) return;
    // The room's copy is current; only the lobby summary may be stale (a fold, a deck edit, a composed issue).
    latest = record;
    if (record.status === "won") {
      finished.add(record.id);
      setRoomBoundRunId(visibleBound(roomState()));
    }
    // A host back in its room with the copy already current (a reload or app close at Game over, a handed-back room): the
    // result to record is read here, since nothing is published. Before the reconcile, which a stale result would join.
    void refreshResultToRecord(record);
    reconciler.reconcile();
  },
  after: (ms, run) => {
    const timer = setTimeout(run, ms);
    return () => clearTimeout(timer);
  },
});

/**
 * Host only: sends the run to the room (after a short wait for more writes, within the room's rate limit). Does nothing
 * unless this device hosts a room bound to `record.id`.
 */
export function publishCampaignCopy(record: CampaignRecord): void {
  if (viewOf(roomState()).boundRunId !== record.id) return;
  // An older copy (a slow load, a write that arrived out of order) never replaces a newer one this device holds.
  if (latest && latest.id === record.id && (latest.revision ?? 0) > (record.revision ?? 0)) return;
  latest = record;
  sender.push(record);
  resumeWiring.hostHave(record.id, stampOfRecord(record));
  // A won run is the campaign's end: its last copy goes out, then the room no longer counts as playing it.
  if (record.status === "won") {
    finished.add(record.id);
    setRoomBoundRunId(visibleBound(roomState()));
  }
  // Before the reconcile: a fold clears the played issue's result at once, so the next issue is never sent as won.
  void refreshResultToRecord(record);
  // The lobby names the run's issue, heroes and mods: keep them current (a fold, a deck edit, a composed issue).
  reconciler.reconcile();
}

/**
 * Host only (issue #1568): whether the bound run's issue was already played to the end and waits to be folded (the table left
 * Game over by Back to title, or the app closed there). The lobby then says so instead of naming that issue as the next one;
 * Open the Briefing folds it (`scenes/campaign/unfolded-game-route.ts`). Read again with every record the room is sent or
 * adopts as current, so a fold clears it.
 */
const resultReader = createResultToRecordReader({
  listSaves: () => appSession().store.listSaves(),
  boundRunId: () => viewOf(roomState()).boundRunId ?? null,
  current: () => resultToRecord(),
  set: (next) => {
    setResultToRecord(next);
    // The lobby summary names it for the guests too: send the change.
    reconciler.reconcile();
  },
});
const refreshResultToRecord = (record: CampaignRecord): Promise<void> => resultReader.refresh(record);

// ---- A campaign room changed hands (docs/host-migration.md 2.14) ------------------------------------------------------

let handover: CampaignHandover = { status: "idle" };
const handoverListeners = new Set<(state: CampaignHandover) => void>();
function setHandover(next: CampaignHandover): void {
  handover = next;
  for (const listener of [...handoverListeners]) listener(next);
}
/** What this device found when it became the host of a campaign room: the run it hosts and what the room was doing. */
export const campaignHandover = (): CampaignHandover => handover;
/** Calls `listener` whenever `campaignHandover` changes; returns the unsubscribe. */
export function onCampaignHandover(listener: (state: CampaignHandover) => void): () => void {
  handoverListeners.add(listener);
  return () => void handoverListeners.delete(listener);
}

/** The newest the guest saw of what the new host needs once its session is swapped (the swap starts a fresh state). */
const lastGuest: { roomId: string | null; copy: RoomCopy | null; seatNumber: number | null; hostName: string } = {
  roomId: null,
  copy: null,
  seatNumber: null,
  hostName: "",
};
/** True while `hostCampaignRun` binds a run itself: it promotes its own copy, so the hand-over leaves it alone. */
let hostingRun = 0;

function noteGuest(state: RoomState): void {
  // Another room than the one these were seen in: never carried over (the swap within one room keeps them).
  if (state.roomId !== null && lastGuest.roomId !== null && state.roomId !== lastGuest.roomId) {
    lastGuest.copy = null;
    lastGuest.seatNumber = null;
    lastGuest.hostName = "";
  }
  if (state.roomId !== null) lastGuest.roomId = state.roomId;
  if (state.role !== "guest") return;
  const copy = state.campaignCopy;
  if (copy && (lastGuest.copy === null || copy.runId !== lastGuest.copy.runId || copy.rev >= lastGuest.copy.rev)) {
    lastGuest.copy = copy;
  }
  const seat = state.mySeats[0];
  if (seat !== undefined) lastGuest.seatNumber = seatNumberOfId(seat);
  lastGuest.hostName = state.participants.find((p) => p.id === hostIdOf(state))?.name ?? lastGuest.hostName;
}

/**
 * Read-only: can this device host the campaign run bound to the room, judged against the room's relayed copy (docs/host-migration.md
 * 2.14)? The controller calls it BEFORE it claims the host token / revokes the old host. Writes nothing. Null when the room is
 * not bound to a campaign run (not a campaign room: nothing to judge, claim as usual).
 */
export async function campaignHostPreflight(state: RoomState = roomState()): Promise<HandoverCheck | null> {
  const runId = state.settings?.campaign?.runId;
  if (!runId) return null;
  const service = campaignService();
  return checkSuccessorRun(
    {
      load: (id) => service.load(id),
      hydrate: (record) => hydrateCampaignRecord(record, loadedPacks()),
      hostable: (record) => campaignRecordCanHost(record),
      copyCount: async () => (await service.storage.list()).filter((row) => row.online?.role === "copy").length,
    },
    { runId, roomCopy: state.campaignCopy ?? lastGuest.copy },
  );
}

/**
 * What the live-room worker's claim asks main (`room-campaign-preflight`): the read-only preflight, and a refusal is recorded as
 * the hand-over's own so the campaign screens show why this device did not take the room over. A failing check (a store that
 * cannot be read) is no answer: the worker's claim then does not go out.
 */
export async function campaignHostPreflightRecorded(state: RoomState): Promise<HandoverCheck | null> {
  const check = await campaignHostPreflight(state);
  recordPreflight(check, state.settings?.campaign?.runId, handover, setHandover);
  return check;
}

/**
 * The successor's run: the newest of its own copy and the room's relayed one, promoted now that the room's token has arrived and
 * this device is the host (docs/online-campaigns.md 6.2: promoted when the room is bound, not before), then sent to the room as
 * the host's own copy so the `rev` counter carries on. A scenario in play changes nothing more; between scenarios the room's
 * stored `campaign-between` row says where the steps stood (`campaignHandover().between`), and the Aftermath's driver numbers
 * its publishes above it.
 */
async function handOver(state: RoomState, last: boolean): Promise<HandoverRefusal | null> {
  const runId = state.settings?.campaign?.runId;
  if (!runId) return null;
  setHandover({ status: "promoting", runId });
  const service = campaignService();
  const roomCopy = state.campaignCopy ?? lastGuest.copy;
  const result = await promoteSuccessorRun(
    {
      load: (id) => service.load(id),
      store: (record, mark) => service.storeCopy(record, mark),
      promote: (id, expected) => service.promoteCopy(id, undefined, expected),
      hydrate: (record) => hydrateCampaignRecord(record, loadedPacks()),
      hostable: (record) => campaignRecordCanHost(record),
      now: () => Date.now(),
    },
    {
      runId,
      roomCopy,
      ...(lastGuest.hostName ? { hostName: lastGuest.hostName } : {}),
      ...(lastGuest.seatNumber === null ? {} : { seatNumber: lastGuest.seatNumber }),
    },
  );
  if (!result.ok) {
    // `changed` is tried once more before the screen hears of it.
    if (result.reason !== "changed" || last) setHandover({ status: "refused", runId, reason: result.reason });
    return result.reason;
  }
  const now = roomState();
  const between = betweenResumeOf(now.campaignBetween, runId, campaignRevOf(result.record));
  publishCampaignCopy(result.record);
  // A promotion that succeeds ends any lasting "stay host" note, even at the generation it was shown for.
  if (strandedGen !== null) {
    strandedGen = null;
    announceHandBack("clear");
  }
  setHandover({
    status: "ready",
    runId,
    phase: handoverPhaseOf(now, between),
    source: result.source,
    promoted: result.promoted,
    stamp: result.stamp,
    between,
  });
  return null;
}

/** Promotes the successor's run from the room's state (`createHandoverTrigger`): survives a reload, a retry and a late module. */
const handoverTrigger = createHandoverTrigger<
  RoomState & { readonly runId: string | null; readonly hostGen?: number | null }
>({
  stored: async (runId) => {
    const record = await campaignService().load(runId);
    return record ? (record.online?.role === "copy" ? "copy" : "run") : "missing";
  },
  handOver: (state, last) => handOver(state, last),
  roomCopyKey: (state) => {
    const copy = state.campaignCopy ?? lastGuest.copy;
    return copy ? `${copy.runId}@${copy.rev}#${copy.record.length}` : null;
  },
  checkOwnRun: async (state) => {
    const runId = state.settings?.campaign?.runId;
    const check = await campaignHostPreflight(state);
    // No copy known yet is no verdict: the trigger asks again when one arrives (its `roomCopyKey` changes).
    if (!runId || !check || check.ok || check.reason === "no-copy") return null;
    setHandover({ status: "refused", runId, reason: check.reason });
    return check.reason;
  },
  hosting: () => hostingRun > 0,
  now: () => Date.now(),
  // The run cannot be promoted and waiting will not change it: the table goes to another seat (or this device says it stays).
  onFinalRefusal: () => handBackTable(),
});

/** What this device has handed on or been refused, per room and run (`view/campaign-handback.ts`). */
const handBack = createHandBack();
/** The generation at which this device announced it was left hosting a table it cannot promote, while it is. */
let strandedGen: number | null = null;

/** Runs a hand-back plan: the room's planned hand-over to the next seat, or the lasting "stay host" note. */
function applyHandBack(plan: HandBackPlan): void {
  if (plan.kind === "skip") return;
  if (plan.kind === "stay") {
    strandedGen = ownGenOf(roomState());
    announceHandBack("stay");
    return;
  }
  handOffHost(plan.slot, plan.to);
  announceHandBack("offered");
  // An offer the room never acknowledged counts as refused once its window passes, with no state change to say so.
  watchOffer();
}

let offerWatch: ReturnType<typeof setInterval> | null = null;
/** Looks at the offer once a second while it is out (its window starts at the first look, so a slow link is not skipped). */
function watchOffer(): void {
  if (offerWatch !== null) return;
  offerWatch = setInterval(() => {
    observeHandBack(roomState());
    if (!handBack.waiting() && offerWatch !== null) {
      clearInterval(offerWatch);
      offerWatch = null;
    }
  }, 1000);
}

/**
 * A new host whose run could not be promoted hands the table on with the room's planned hand-over (`room-host-handoff`), to the
 * next present seat after its own in the successor order, once per room, run and generation. An offer that is refused, declined
 * or lapses moves on to the following seat (`observeHandBack`); with every seat tried the device stays host and the note stays.
 */
function handBackTable(): void {
  const room = roomState();
  applyHandBack(handBack.refused(room, room.settings?.campaign?.runId ?? "", Date.now()));
}

/** Each room state while an offer from this device is out: the next seat when it ended unanswered; clears a lasting note. */
function observeHandBack(state: RoomState): void {
  if (state.role === "none") handBack.reset();
  const plan = handBack.observe(state, Date.now());
  if (plan) applyHandBack(plan);
  if (strandedGen !== null && ownGenOf(state) !== strandedGen) {
    strandedGen = null;
    announceHandBack("clear");
  }
}
const checkHandover = (state: RoomState): void =>
  handoverTrigger.observe({ ...state, runId: state.settings?.campaign?.runId ?? null, hostGen: ownGenOf(state) });

/** A `campaign-between` row that arrives after the promotion corrects what the ready hand-over says of the steps. */
function refreshHandover(state: RoomState): void {
  if (handover.status !== "ready") return;
  const runRev = latest && String(latest.id) === handover.runId ? campaignRevOf(latest) : (handover.between?.rev ?? 0);
  const next = refreshedHandover(handover, state, runRev);
  if (next !== handover) setHandover(next);
}

/**
 * Guest requests that reach a host with no between-scenarios driver (a new host before its Aftermath opens, or a table in a
 * scenario) were made against a driver that is gone: the guest is told `stale` and asks again from the state the room shows.
 */
function answerStale(message: { readonly runId: string; readonly ref: number; readonly seat: string }): void {
  const state = roomState();
  if (state.role !== "host" || currentBetweenHost() !== null) return;
  const from = (message as { from?: string }).from;
  const rev = latest && latest.id === message.runId ? campaignRevOf(latest) : (state.campaignBetween?.rev ?? 0);
  const result = staleResultOf(message, from, rev);
  if (!result) return;
  const { kind: _kind, ...body } = result;
  sendCampaignResult(body);
}

let subscribed = false;
/** Keeps the synchronous binding and the copy sender in step with the room, and sends the run after each write. */
function subscribe(): void {
  if (subscribed) return;
  subscribed = true;
  setRoomBoundRunId(boundCampaignRunId());
  let connected = roomState().connection === "connected";
  onRoomHostEvent((event) => {
    if (event.slot === FIRST_TABLE && (event.kind === "room-host-token" || event.mine))
      handoverTrigger.arm(roomState().roomId);
  });
  onCampaignRequest(answerStale);
  onRoomState((state) => {
    noteGuest(state);
    checkHandover(state);
    observeHandBack(state);
    refreshHandover(state);
    if (state.role === "none" && handover.status !== "idle") setHandover({ status: "idle" });
    setRoomBoundRunId(visibleBound(state));
    syncBetweenHost(state, visibleBound(state));
    const raw = viewOf(state).boundRunId;
    if (raw === null) {
      sender.cancel();
      reconciler.reset();
      latest = null;
      finished.clear();
      setCampaignCopyTooLarge(false);
      // The run's result to record belongs to this binding: a later room for the run reads it again.
      resultReader.clear();
    }
    // Back from a drop: whatever was lost or kept waiting goes out again, the lobby summary included.
    const now = state.connection === "connected";
    if (now && !connected) reconciler.reset();
    if (now && !connected && raw !== null && latest?.id === raw) sender.push(latest);
    connected = now;
    // The room relays every accepted copy back to the host: that echo is the delivery.
    if (state.campaignCopy) sender.ack(state.campaignCopy.runId, state.campaignCopy.rev);
    reconciler.reconcile();
    resync.observe();
    resumeWiring.observe(state);
  });
  onSyncApplied(() => resumeWiring.syncApplied());
  // A hero may be waiting for the room's mods, which load after a join link opens and can be installed from the lobby.
  onLoadedPacksChange(() => resumeWiring.observe(roomState()));
  // A guest that rejoins already seated has no state change to wait for: observe the state it joined with.
  resumeWiring.observe(roomState());
  resync.observe();
  onCampaignWritten(publishCampaignCopy);
}
subscribe();

function settled(done: (room: CampaignRoomView) => boolean, ms: number): Promise<boolean> {
  if (done(viewOf(roomState()))) return Promise.resolve(true);
  return new Promise((resolve) => {
    const finish = (ok: boolean): void => {
      clearTimeout(timer);
      stop();
      resolve(ok);
    };
    const stop = onRoomState((state) => {
      if (done(viewOf(state))) finish(true);
    });
    const timer = setTimeout(() => finish(false), ms);
  });
}

/**
 * Host only: binds one of this device's runs to the room: the lobby shows the run and its heroes as the seats, and the
 * room allows the run's mods (which must be installed and loaded here). `mods`: one is missing; `lobby`: the room is not
 * connected or refused the change.
 */
export async function hostCampaignRun(runId: string): Promise<HostCampaignResult> {
  hostingRun += 1;
  try {
    return await hostCampaignRunInner(runId);
  } finally {
    hostingRun -= 1;
  }
}

async function hostCampaignRunInner(runId: string): Promise<HostCampaignResult> {
  let loaded: CampaignRecord | null = null;
  const result = await hostCampaignRunWith(
    {
      room: () => viewOf(roomState()),
      load: async (id) => (loaded = await campaignService().load(id)),
      ...lobbyNames,
      installed: loadedPacks,
      hostable: (record) => campaignRecordCanHost(record),
      setLobby,
      settled,
    },
    runId,
  );
  // `loaded` is assigned inside the dependency above, which the compiler's flow analysis cannot see.
  const bound = loaded as CampaignRecord | null;
  if (result.ok && bound) {
    let record = bound;
    // A copy this device holds becomes the run it writes once a room is bound to it (not before): the promotion is the
    // host's only write until the table plays on, and its stamp stays the copy's own (docs/online-campaigns.md 6.2).
    if (record.online?.role === "copy") {
      const promoted = await campaignService().promoteCopy(runId);
      if (promoted.status === "ok") record = promoted.record;
      // Flagged since the check before the bind (sync kept it against the player's own run in the cloud): the room is let go.
      else if (promoted.status === "cloud-run") {
        clearCampaignRun();
        return { ok: false, reason: "cloud-run" };
      }
    }
    // The guests read the run's log from this copy, so it goes out as soon as the room is bound.
    publishCampaignCopy(record);
  }
  return result;
}

/** Host only: the room plays no campaign again, with the seats and mods a plain host lobby has. */
export function clearCampaignRun(): void {
  sender.cancel();
  resultReader.clear();
  setLobby({
    settings: { campaign: null, mods: [] },
    seats: seatSpecsOf(clampSeatCount(readHostSettings().seats ?? ROOM_SEATS_DEFAULT)),
    keep: false,
  });
}

const admissionViewOf = (state: RoomState): AdmissionView => ({
  roomId: state.roomId,
  gid: state.gid,
  refusal: state.refusal
    ? { seq: state.refusal.seq, reason: state.refusal.reason, gid: state.refusal.gid ?? null }
    : null,
});

/** Snapshots the room's refusals now; see `watchAdmissionWith`. */
const watchAdmission = (roomId: string | null): ReturnType<typeof watchAdmissionWith> =>
  watchAdmissionWith(
    {
      roomState: () => admissionViewOf(roomState()),
      onRoomState: (listener) => onRoomState((state) => listener(admissionViewOf(state))),
      setTimeout: (run, ms) => setTimeout(run, ms),
      clearTimeout: (timer) => clearTimeout(timer as ReturnType<typeof setTimeout>),
    },
    roomId,
  );

/**
 * Host only: starts the composed issue as the room's game: the checks first (the host, a composed issue, the room's
 * seats still the run's heroes, every hero held), then `startGame(launchConfig(record))`, or picks up the issue's game
 * already on the table. `replaySeed` deals the issue again on that seed (Rewind's "Same hands").
 */
export function startCampaignIssue(
  record: CampaignRecord,
  options: { readonly replaySeed?: number; readonly signal?: AbortSignal } = {},
): Promise<CampaignIssueStart> {
  const { store } = appSession();
  return startCampaignIssueWith(
    {
      room: () => viewOf(roomState()),
      // A seat the local player does not hold plays with its own holder's lifts, never this device's.
      launchConfig: (run) => campaignService().launchConfig(run, campaignSeatsHeldHere(run.id as string)),
      ready: () => {
        const room = roomState();
        // A seat holder's copy is newer than or another line from the table's: the host chooses first (docs 6.5).
        if (campaignResume(room)?.blocked) return { key: "room.start.resumeBlocked" };
        // A finished game of the table's last issue is over: the next issue may start (`startGame` allows it too).
        return startBlock({ ...room, started: room.started && !room.gameOver }, { tableReady: true, packsUsed: [] });
      },
      mapSeats: seatMappingAt,
      attemptGames: async (run) =>
        activeAttemptGamesOf(run, await store.listSaves()).map((save) => ({
          id: save.id,
          room: save.config.room ?? null,
        })),
      retire: (gameId) => store.retireSave(gameId),
      resume: (gameId, signal) => store.resume(gameId, signal ? { signal } : undefined),
      start: (config, signal) => startGame(config, signal ? { signal } : undefined),
      watchAdmission,
      watchNotAdmitted: watchGameNotAdmitted,
      gidOf: async (gameId) => {
        const save = (await store.listSaves()).find((one) => one.id === gameId);
        return save ? gidOfGame(save.id, save.createdAt) : null;
      },
      storeState: () => ({
        status: store.state.status,
        gameId: store.state.gameId,
        liveGid: store.state.liveGid,
        error: store.state.error ?? null,
        illegalDecks: store.state.setupError?.illegalDecks.length ?? 0,
      }),
    },
    record,
    options,
  );
}
