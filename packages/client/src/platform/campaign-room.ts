/**
 * A room that plays a campaign run (docs/online-campaigns.md §4.2), wired to the real room, storage and engine. The logic
 * is in `live/campaign-room-host.ts` and `live/campaign-room.ts`; this module only supplies their effects. It is the one
 * place the campaign screens reach the room from, and they import it lazily (`import("../platform/campaign-room.js")`),
 * so single player and offline play never load room code. `campaign/room-binding.ts` carries the bound run id to them
 * synchronously once this module is loaded.
 */
import { activeAttemptGamesOf } from "../campaign/unfolded-game.js";
import { issueTitleIn } from "../campaign/campaign-text.js";
import { issueStoryFor } from "../campaign/story.js";
import { onCampaignWritten } from "../campaign/campaign-writes.js";
import { setCampaignCopyTooLarge, setRoomBoundRunId } from "../campaign/room-binding.js";
import { campaignCardsById } from "../content/campaign-pool.js";
import type { CampaignRecord } from "../engine/campaign-storage.js";
import { t } from "../i18n/translate.js";
import { watchAdmissionWith, type AdmissionView } from "../live/campaign-admission.js";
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
import { campaignCopyFits, campaignCopyOf } from "../live/campaign-room.js";
import type { RoomState } from "../live/room-state.js";
import { loadedPacks } from "../packs/pack-registry.js";
import { appSession, campaignService } from "../session.js";
import { readHostSettings } from "../view/host-settings-memory.js";
import { cardDisplayName } from "../view/hero-names.js";
import { ROOM_SEATS_DEFAULT, clampSeatCount, seatSpecsOf } from "../view/room-table-setup.js";
import { startBlock } from "../view/room-lobby-model.js";
import { legacyLineSeed } from "../campaign/campaign-stamp.js";
import { stampOfRecord } from "../engine/campaign-storage.js";
import { setHostStampReader } from "../live/campaign-host-stamp.js";
import { createResumeWiring } from "../live/campaign-resume-wiring.js";
import { divergedHoldersOf, resumeOfRoom, type DivergedHolder } from "../live/campaign-resume-room.js";
import type { ResumeStatus } from "../live/campaign-resume.js";
import type { KeepReport } from "../live/campaign-copy-keeper.js";
import {
  onRoomState,
  requestSeat,
  roomState,
  seatMappingAt,
  sendCampaignCopy,
  sendCampaignHave,
  setLobby,
  startGame,
} from "./room.js";
import { watchGameNotAdmitted } from "./live-watch.js";

export { currentBetweenHost } from "./campaign-between-room.js";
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
 * and a device asks for the seat its copy remembers.
 */
const resumeWiring = createResumeWiring({
  store: (record, mark) => campaignService().storeCopy(record, mark),
  deleteCopy: (runId) => campaignService().deleteCopy(runId),
  stored: async (runId) => {
    const record = await campaignService().load(runId);
    return record
      ? { stamp: stampOfRecord(record), ...(record.online ? { online: record.online } : {}) }
      : { stamp: null };
  },
  sendHave: sendCampaignHave,
  requestSeat,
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
/** The conflict prompt's Replace (guest side): swaps this device's diverged copy for the table's. */
export const replaceCopyWithTable = (runId: string): Promise<boolean> => resumeWiring.replaceWithTable(runId);

const lobbyNames = {
  heroName,
  issueName,
  get choiceLabel(): string {
    return t("briefing.room.issueChosen");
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
  // The lobby names the run's issue, heroes and mods: keep them current (a fold, a deck edit, a composed issue).
  reconciler.reconcile();
}

const seeding = new Set<string>();
/**
 * Host only: a bound run with no portable `line` (written before it existed) is stamped by this device's local
 * `revision`, which means nothing next to copies stamped on another device the run moved from (docs/online-campaigns.md
 * 6.2). When a known same-branch stamp (a guest's `campaign-have`, the room's kept copy) is ahead of it or disagrees at its
 * revision, writes the line first, seeded from that stamp, so the table sits above every copy the room knows. A run that
 * has a line, or a room that knows nothing disagreeing, writes nothing.
 */
async function seedLegacyLine(state: RoomState): Promise<void> {
  const runId = state.role === "host" ? viewOf(state).boundRunId : null;
  if (runId === null || seeding.has(runId)) return;
  const known = state.campaignHaves.flatMap((have) => (have.stamp ? [have.stamp] : []));
  const copy = state.campaignCopy?.runId === runId ? state.campaignCopy.rev : undefined;
  if (known.length === 0 && copy === undefined) return;
  seeding.add(runId);
  try {
    const record = await campaignService().load(runId);
    if (!record || record.line || record.online) return;
    const source = { id: record.id, revision: record.revision ?? 0, writeId: record.writeId ?? "" };
    const seed = legacyLineSeed(source, known, copy);
    if (seed === null) return;
    // The write is observed like any other: it publishes the run (and says the host's new stamp) on its own.
    await campaignService().putIfUnchanged(record, {
      ...record,
      line: { rev: seed, writeId: record.writeId ?? "legacy" },
    });
  } catch {
    // The run is read-only or gone: the next room state looks again.
  } finally {
    seeding.delete(runId);
  }
}

let subscribed = false;
/** Keeps the synchronous binding and the copy sender in step with the room, and sends the run after each write. */
function subscribe(): void {
  if (subscribed) return;
  subscribed = true;
  setRoomBoundRunId(boundCampaignRunId());
  let connected = roomState().connection === "connected";
  onRoomState((state) => {
    setRoomBoundRunId(visibleBound(state));
    syncBetweenHost(state, visibleBound(state));
    const raw = viewOf(state).boundRunId;
    if (raw === null) {
      sender.cancel();
      reconciler.reset();
      latest = null;
      finished.clear();
      setCampaignCopyTooLarge(false);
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
    void seedLegacyLine(state);
  });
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
  let loaded: CampaignRecord | null = null;
  const result = await hostCampaignRunWith(
    {
      room: () => viewOf(roomState()),
      load: async (id) => (loaded = await campaignService().load(id)),
      ...lobbyNames,
      installed: loadedPacks,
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
    }
    // The guests read the run's log from this copy, so it goes out as soon as the room is bound.
    publishCampaignCopy(record);
  }
  return result;
}

/** Host only: the room plays no campaign again, with the seats and mods a plain host lobby has. */
export function clearCampaignRun(): void {
  sender.cancel();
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
      launchConfig: (run) => campaignService().launchConfig(run),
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
