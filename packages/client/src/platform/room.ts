/**
 * Rooms and the lobby (issue #880, docs/live-game-rooms.md section 8): the main thread's whole part, and the API the
 * screens call. One room connection per device, owned by the live-room worker; this module only posts events to it and
 * keeps the last `RoomState` it posts back. The host's game streams over the same socket as its lobby.
 *
 * Every call is fire-and-forget: its effect arrives as a new `RoomState` through `onRoomState`. A refusal by the room
 * (seat taken, build mismatch, ...) shows as `state.refusal`.
 */
import { forgetRoom, keepHostedRoom, roomIsOver } from "./recent-rooms.js";
import { clearPopoutToken, PopoutRearm, savePopoutToken } from "./chat-popout-token.js";
import { syncRoomAddress } from "./room-address.js";
import { clearRoomBranding, notifyRoomBranding } from "./room-branding.js";
import { syncGameAddress } from "./game-address.js";
import type { EngineHost, SessionConfig } from "../engine/host.js";
import type { CampaignStamp, HostActivityStep, LobbyMod, VillainCursorState } from "@mc/sync-worker/room-protocol";
import { roomDraft, setRoomDraftListener } from "../view/room-table-setup.js";
import type { SetupDraft } from "../view/setup-draft.js";
import { tablePlanOf } from "../view/room-table-plan.js";
import type { ReadyCheckAnswer, TablePlan } from "../live/room-state.js";
import { t, type MessageKey } from "../i18n/translate.js";
import { currentScenarios } from "../content/pool.js";
import { loadedPacks } from "../packs/pack-registry.js";
import { startupPacksLoaded, startupPacksPending } from "../packs/startup-packs.js";
import type { ReplayHost } from "../replay/replay-host.js";
import { ReplayHost as ReplayHostClass, WorkerReplayBackend } from "../replay/replay-host.js";
import { roomServerAnswers, roomServerLeave, roomServiceUrl } from "./room-server.js";
import { appSession } from "../session.js";
import { type PendingChoice, type PlayerId, tableRulesOn } from "@mc/engine";
import { undoOf } from "../view/undo.js";
import { cleanOnlineName } from "../settings.js";
import { parseJoinTarget } from "../live/room-socket.js";
import { loadLiveWatch, type WatchOpenDeps } from "../live/watch-open.js";
import {
  NO_ROOM,
  seatOfPlayerIn,
  type LobbyPod,
  type LobbySeatSpec,
  type LobbySettingsPatch,
  type LobbyTableSpec,
  type RemoteTarget,
  isShutOut,
  type RoomProblem,
  type RoomState,
  type SeatDeckEntry,
  type SeatOfPlayer,
  type TeamId,
} from "../live/room-state.js";
import type { CampaignBetweenState, CampaignEditMsg, CampaignMark } from "../live/campaign-between-types.js";
import { CampaignRequestTracker, type CampaignRequestOutcome } from "../live/campaign-requests.js";
import { nextFeedId } from "./feed-id.js";
import { SeatBeaconWriter, seatMaster } from "./seat-identity.js";
import { observeSeatedGame } from "./watch-history.js";
import { RoomPlayBindings } from "./room-play-binding.js";
import { RoomPlayWriter } from "./room-play-writer.js";
import {
  gameKeyOf,
  progressOf,
  tapRoomHostEvents,
  trackChatSent,
  trackHostChange,
  trackDemotedWithoutGame,
  trackLogCount,
  trackRoomState,
  type RoomPlayTracker,
} from "../live/room-play-tracker.js";
import type { RoomPlayRecord } from "../engine/room-play.js";
import { epicTableConfig } from "../live/epic-start.js";
import { currentDeckLifts } from "../packs/deck-availability.js";
import { RoomDeckWorker } from "../live/room-deck-check-client.js";
import { withRequiredPacks } from "../packs/pack-runtime.js";
import {
  startRoomGame as runRoomStart,
  type RoomGameBase,
  type RoomStartDeps,
  type RoomStartResult,
} from "../live/room-start.js";
import { currentCardsById, POOL_SCENARIOS } from "../content/pool.js";
import type { DeckOption } from "../view/deck-list-model.js";
import {
  onCampaignRelay,
  postRoomCommand,
  postToRunningRoomWorker,
  setRoomHostListener,
  setRoomResumeGameListener,
  setChatPopoutListener,
  setChatSentListener,
  setRoomDecksListener,
  setRoomStateListener,
  setSealedListener,
} from "./live-watch.js";
import {
  buildCompetitiveConfig,
  leaderClashRefusals,
  competitiveSeatOrder,
  type SealedScenarios,
} from "../live/competitive-start.js";
import { type LobbyRules, rulesOnTopOf, rulesStillSent } from "../live/lobby-rules-patch.js";
import { setSeatContextSource } from "../view/seat-context.js";
import { cursorToSend, someoneArrived } from "../view/villain-pacing.js";
import { selfAnswered } from "../view/room-notices.js";
import type { LiveRoomHostOut, LiveRoomIn, LiveRoomOut, UndoBinding } from "../live/live-room-protocol.js";
import { boundUndoMatches } from "../view/undo-binding.js";
import { keepHostSettings, keptFromRoom } from "../view/host-settings-memory.js";
import { askAllowedOf } from "../view/room-ask-policy.js";
import {
  answerTalkOnce,
  lastPhaseKey,
  noteChatLines,
  noteChatSent,
  PHASE_CLOCK_START,
  playerPhaseKey,
  talkedAnswerOf,
  tickPhaseClock,
  type TalkAnswered,
  type TalkTracker,
} from "../view/talked-online.js";

export type {
  CompetitiveState,
  CompetitiveTeam,
  TeamId,
  EpicPod,
  EpicShared,
  EpicStart,
  EpicState,
  EpicTable,
  EpicTableRole,
  EpicTableStatus,
  LobbyPod,
  LobbyTableSpec,
  RemoteTarget,
  RoomAsk,
  RoomRequest,
  RoomState,
  SeatOfPlayer,
} from "../live/room-state.js";
export type { CompetitiveSetup, SealedScenarios } from "../live/competitive-start.js";

let state: RoomState = NO_ROOM;
const listeners = new Set<(state: RoomState) => void>();

/** The room game this device is playing (#909), gathered from the states below; null outside a game. */
let playTracker: RoomPlayTracker | null = null;
const playFinished = new Set<(record: RoomPlayRecord) => void>();

/**
 * Calls `listener` with how this device played each room game, when the game ends (a seat holder only: a guest with no
 * seat makes none). The host's record is also written to its own save by this module; a guest's is for its own finished
 * row (#909 R3). Returns the unsubscribe.
 */
export function onRoomPlayFinished(listener: (record: RoomPlayRecord) => void): () => void {
  playFinished.add(listener);
  return () => playFinished.delete(listener);
}

/**
 * Writes the running game's room play to its save, confirmed and retried (`room-play-writer.ts`): a record is not
 * counted as written before the write resolved, so a failed one is tried again with the next state or a backoff.
 */
const playWriter = new RoomPlayWriter<EngineHost>({
  // The host captured when the record was submitted, not the app's current one (it may be a seat or replay host by the
  // time of a retry); one that cannot record rejects, so the record stays dirty instead of reading as written.
  write: (gameId, record, host) => {
    if (!host.recordRoomPlay) return Promise.reject(new Error("this host cannot record room play"));
    return host.recordRoomPlay(gameId, record);
  },
  load: async (gameId, host) => (await host.listSaves()).find((save) => save.id === gameId)?.roomPlay ?? null,
});

/** Which save and host each tracked room game writes to, fixed when it starts (`room-play-binding.ts`). */
const playBindings = new RoomPlayBindings<EngineHost>();

/**
 * Writes a room game's record to the save it was bound to when it started, through the host that ran it: a late update
 * of room game A after the app moved to a local game B goes to A's save, never B's. `table` is the game's table.
 */
function writeRoomPlay(record: RoomPlayRecord, table: string): void {
  const bound = playBindings.resolve(
    record.roomId,
    table,
    () => ({ gameId: appSession().store.state.gameId, owner: appSession().host }),
    record.gid ?? null,
  );
  if (!bound) return;
  playWriter.submit(bound.gameId, record, bound.owner);
}

/**
 * What each tracked game's save already holds of its room play (loaded once per game, by `gameKey`), so a reload of a
 * game that changed hands resumes its hosted stretches (`trackRoomState`'s `persisted`, docs/host-migration.md 2.13).
 * An entry is null until the load answers, or for a game whose save has none.
 */
const persistedPlay = new Map<string, RoomPlayRecord | null>();

/** Starts the one load of the running game's persisted room play; when it answers, a tracker that missed it is seeded. */
function primePersisted(next: RoomState): void {
  if (next.roomId === null || !next.started || next.gameOver) return;
  const key = gameKeyOf(next, null);
  if (persistedPlay.has(key)) return;
  try {
    const { store, host } = appSession();
    const gameId = store.state.gameId;
    // Not marked as loaded before the save is known (a reloading successor's session resumes it a moment after the first
    // state): the next state asks again.
    if (gameId === null || gameId === undefined || typeof host?.listSaves !== "function") return;
    persistedPlay.set(key, null);
    void host
      .listSaves()
      .then((saves) => {
        const record = saves.find((save) => save.id === gameId)?.roomPlay;
        if (!record || (!record.hosted && !record.handedOver && !record.handedOverTo)) return;
        persistedPlay.set(key, record);
        const tracker = playTracker;
        if (!tracker || tracker.gameKey !== record.gameKey || tracker.handover) return;
        const seeded = trackRoomState(null, state, record).tracker;
        if (seeded?.handover) playTracker = { ...tracker, handover: seeded.handover };
      })
      .catch(() => {});
  } catch {
    // A session that cannot list saves has nothing persisted to resume from.
  }
}

/**
 * The save id the room worker said this device's successor session resumes (`room-resume-game`, heard on main whether or
 * not a screen listens); null until it comes, and again when this device is made the host of another hand-over.
 */
let resumedSave: string | null = null;
let rejoinGameListener: ((gameId: string) => void) | null = null;
let resumeHooked = false;
/** Hooks the worker link's one resume listener (this module's), the first time a hand-over or a screen needs it. */
function hookResumeGame(): void {
  if (resumeHooked) return;
  resumeHooked = true;
  setRoomResumeGameListener((gameId) => {
    resumedSave = gameId;
    rejoinGameListener?.(gameId);
  });
}

/**
 * Writes the room play of a game that changed hands, from a host event or a state. A successor's save only exists once
 * the swap resumed the game: until the app's host can record room play, its records wait for the next state.
 */
function writeHandoverPlay(tracker: RoomPlayTracker, record: RoomPlayRecord): void {
  if (tracker.role === "host" && tracker.handover?.handedOver && playBindings.current === null) {
    const { store, host } = appSession();
    // Only the save the swap resumed (the id `#becomeHost` passed to `onResumeGame`): between the swap and the resume the
    // app may hold no game, or another one, and the first write would bind there for good.
    if (typeof host?.recordRoomPlay !== "function" || !store.state.gameId || store.state.gameId !== resumedSave) return;
  }
  writeRoomPlay(record, tracker.table);
}

/**
 * Host hand-over events (#884), heard on main whether or not a screen listens (`tapRoomHostEvents`, fed by
 * `live-watch.ts`): the log count grew, or this device's hosting changed hands at `count` commands.
 */
tapRoomHostEvents((event) => {
  // Campaign requests sent before the commit were judged against the old host's view: they are stale now, not a 15 s timeout.
  if (event.kind === "room-host-changed") campaignRequests.settleAll("stale");
  const tracker = playTracker;
  if (!tracker) {
    // A host that reloaded and was demoted by the welcome has no tracker (no started state seen yet): its stretch is
    // [0, count), the commands the room already held.
    if (event.kind === "room-host-changed" && !event.mine && state.role === "host" && state.roomId !== null) {
      const demoted = trackDemotedWithoutGame(state, event.count ?? 0);
      const record = demoted ? progressOf(demoted) : null;
      playTracker = demoted;
      if (demoted && record) writeHandoverPlay(demoted, record);
    }
    return;
  }
  if (event.kind === "room-log-count") {
    playTracker = trackLogCount(tracker, event.count);
    return;
  }
  if (event.kind !== "room-host-changed" || event.slot !== tracker.table) return;
  const atCount = event.count ?? tracker.handover?.logCount ?? 0;
  if (event.mine) {
    // The successor: nothing is written yet, its save comes with the swap (the next state with this device as host).
    // A device taking the game back drops its old binding and the old resume id: its writes go to the save it imports now.
    hookResumeGame();
    if (tracker.role !== "host") {
      playBindings.release();
      resumedSave = null;
    }
    playTracker = trackHostChange(tracker, { to: "host", atCount, from: event.host });
    return;
  }
  if (tracker.role !== "host") return;
  const demoted = trackHostChange(tracker, { to: "guest", atCount });
  playTracker = demoted;
  // The old host's save says its game moved on (`handedOverTo`), with the stretch it hosted.
  const record = demoted ? progressOf(demoted) : null;
  if (demoted && record) writeHandoverPlay(demoted, record);
});

function trackPlay(next: RoomState): void {
  // A game that starts with this device seated is one it played, not watched: a lobby claim that was released before
  // Start never counts (`observeSeatedGame`).
  observeSeatedGame({
    roomId: next.roomId,
    tableId: next.tableId,
    gid: next.gid,
    started: next.started && !next.gameOver,
    seated: next.seats.some((s) => s.mine || (next.role === "host" && s.takenOver)),
  });
  const previous = playTracker;
  if (!previous || !previous.handover) primePersisted(next);
  const step = trackRoomState(previous, next, persistedPlay.get(gameKeyOf(next, null)) ?? null);
  playTracker = step.tracker;
  playBindings.advance(previous, step.tracker);
  const table = (step.tracker ?? previous)?.table ?? next.tableId ?? "main";
  // As soon as the game starts, not only at its end: a refresh or a drop in between still finds it a room game.
  if (step.progress) {
    if (step.tracker?.handover) writeHandoverPlay(step.tracker, step.progress);
    else writeRoomPlay(step.progress, table);
  }
  const record = step.finished;
  if (!record) {
    if (!step.tracker) playBindings.release();
    return;
  }
  // A device whose game changed hands writes its finished record to its own save too (`handedOverTo` marks it stale).
  if (record.role === "host" || record.handedOverTo !== undefined) writeRoomPlay(record, table);
  playBindings.release();
  persistedPlay.delete(record.gameKey);
  for (const listener of [...playFinished]) listener(record);
}

/** The last host activity sent to the room (step and scenario), forgotten on leaving it. */
let lastActivity: { readonly step: HostActivityStep; readonly scenario?: string } | null = null;
/** A dropped socket cleared the room's copy of it: it is sent again once the room is back. */
let resendActivity = false;
/** The last villain phase cursor sent to the room (host only), forgotten on leaving it, and sent again after a drop. */
let lastCursor: { readonly key: string; readonly at: number; readonly state: VillainCursorState } | null = null;
/** The table plan the host last published (null when none), sent again when the room socket comes back. */
let lastPlan: TablePlan | null = null;
/**
 * The host changed this room's settings or seats itself: the room's own answer is kept for the next room
 * (`view/host-settings-memory.ts`), never the change as sent (the room may normalize or refuse it).
 */
let hostEdited = false;
/** The table rules this device last sent, until the room shows them (`live/lobby-rules-patch.ts`). */
let sentRules: LobbyRules | null = null;
/** Guests' Undo requests this host's device already answered by itself (`selfAnswered`). */
const selfAnsweredIds = new Set<string>();
let resendPlan = false;

/** The chat lines this device sent in the room, by the player phase they were sent in (Merc with the Mouth, Q50). */
let talk: TalkTracker | null = null;
/** The player phases seen begin (`tickPhaseClock`), so two in one round are told apart. */
let phaseClock = PHASE_CLOCK_START;
/** The talked question last answered for the player, so a line is never counted for two player phases. */
let talkAnswered: TalkAnswered | null = null;

/** The table as it is now, after counting a player phase that began since it was last seen. */
function seenTable() {
  const game = appSession().store.state.game;
  phaseClock = tickPhaseClock(phaseClock, game);
  return game;
}

/** The Board shows each table state: a player phase that begins is counted then, chat or none (`tickPhaseClock`). */
export function observeTablePhase(): void {
  if (state.role !== "none") seenTable();
}

function trackTalk(next: RoomState): void {
  if (next.role === "none" || next.connection === "idle") {
    talk = null;
    phaseClock = PHASE_CLOCK_START;
    talkAnswered = null;
    return;
  }
  talk = noteChatLines(talk, next.chat);
}

/**
 * The Merc with the Mouth's "did you talk this phase?" answered for the player (docs/phase7-wave7.md §4.1 Q50): "yes"
 * when this device plays the seat asked (`local`) in a room's game and sent a chat line during this round's player
 * phase, else null (the player is asked). With several seats on this device, one line answers for each of them
 * (#1320, option A).
 */
export function talkedAnswer(choice: PendingChoice, local: boolean): string | null {
  const online = state.role !== "none" && state.connection === "connected" && state.started;
  const key = lastPhaseKey(state.gid, seenTable(), phaseClock);
  const once = answerTalkOnce(talkAnswered, choice, key, talkedAnswerOf(choice, local, online, talk, key));
  talkAnswered = once.answered;
  return once.answer;
}

/** The packs last sent to the worker for a takeover (#884); null while none went. */
let takeoverPacksSent: string | null = null;

/**
 * A room with `succession` gets the installed packs it may need sent to the worker once; any other room sends nothing.
 * The helpers load on the first such room, so single player and offline play never fetch them.
 */
function syncTakeoverPacks(next: RoomState): void {
  if (!next.succession || next.role === "none") {
    takeoverPacksSent = null;
    return;
  }
  void import("../live/room-takeover-deps.js").then(({ packsForTakeover, takeoverPacksKey }) => {
    // The room may have moved on while the module loaded: judge the latest state.
    if (!state.succession || state.role === "none") return;
    const packs = packsForTakeover(state, loadedPacks());
    const key = takeoverPacksKey(packs);
    if (key === takeoverPacksSent || (packs.length === 0 && takeoverPacksSent === null)) return;
    if (postRoomCommand({ kind: "room-packs", packs })) takeoverPacksSent = key;
  });
}

function publish(next: RoomState): void {
  const prev = state;
  state = next;
  sentRules = rulesStillSent(sentRules, {
    shown: next.settings?.tableRules,
    refused: next.refusal != null && next.refusal.seq !== prev.refusal?.seq,
    connected: next.connection === "connected",
  });
  syncTakeoverPacks(next);
  trackPlay(next);
  trackTalk(next);
  if (next.role === "host" && next.connection === "connected" && lastPlan) {
    // The room cleared the plan (the game started): the host's copy of what it sent is stale, so a rematch's lobby sends
    // the kept draft again (`resyncTablePlan`).
    if (prev.tablePlan && !next.tablePlan) lastPlan = null;
    // The room refused something as over the limit, so the plan may not have gone out: forget it and try again shortly.
    else if (next.refusal?.reason === "rate-limited" && next.refusal.seq !== prev.refusal?.seq) {
      lastPlan = null;
      setTimeout(resyncTablePlan, PLAN_RETRY_MS);
    }
  }
  // The room turned a between-scenarios request down: it echoes the request's `ref`, which is the one that settles. A refusal
  // without a ref is some other message's (lobby chatter, a seat claim, a table command) and settles nothing.
  const refusal = next.refusal;
  if (refusal?.ref !== undefined && refusal.seq !== prev.refusal?.seq) {
    if (
      refusal.reason === "campaign" ||
      refusal.reason === "rate-limited" ||
      refusal.reason === "out-of-order" ||
      refusal.reason === "not-allowed"
    ) {
      campaignRequests.refuse(refusal.ref, refusal.reason);
    }
  }
  if (
    next.role === "none" ||
    next.connection === "idle" ||
    next.connection === "connecting" ||
    next.connection === "ended"
  ) {
    lastActivity = null;
    resendActivity = false;
    lastCursor = null;
    lastPlan = null;
    resendPlan = false;
    // A guest's unanswered requests end with its room session.
    campaignRequests.clear();
  } else if (next.connection === "reconnecting") {
    resendActivity = true;
    resendPlan = true;
  } else if (next.connection === "connected" && resendPlan) {
    resendPlan = false;
    if (next.role === "host" && lastPlan) postRoomCommand({ kind: "room-table-plan", plan: lastPlan });
  }
  if (next.connection === "connected" && resendActivity) {
    resendActivity = false;
    if (next.role === "host" && lastActivity) {
      const { step, scenario } = lastActivity;
      postRoomCommand({ kind: "room-activity", step, ...(scenario ? { scenario } : {}) });
    }
    if (next.role === "host" && lastCursor) postRoomCommand({ kind: "room-villain-cursor", ...lastCursor });
  } else if (
    next.role === "host" &&
    next.connection === "connected" &&
    lastCursor &&
    someoneArrived(prev.participants, next.participants)
  ) {
    // A guest joined or reconnected: the room may have forgotten the cursor while it sat idle, closed included (#1017).
    postRoomCommand({ kind: "room-villain-cursor", ...lastCursor });
  }
  seatBeacon.onState(next);
  // Continue here found no seat of the player's: their other devices stop offering it too.
  if (next.code && next.seatMove.problem?.reason === "none" && next.seatMove.problem.seq !== prev.seatMove.problem?.seq)
    seatBeacon.forget(next.code);
  // The room it named is gone altogether: there is no room in the state to read that from.
  if (continuing && next.connection === "ended") {
    if (roomIsOver(next.problem)) seatBeacon.forget(continuing);
    continuing = null;
  } else if (next.connection === "connected") continuing = null;
  if (next.connection === "ended" && next.code && roomIsOver(next.problem))
    forgetRoom(next.code, Date.now(), next.server);
  // `?room=<CODE>` follows the room, whichever way it was entered (hosted, typed code, link, recent room, reload).
  syncRoomAddress(next);
  // This tab's open pop-out window finds its way back to the new worker after a reload (`chat-popout-token.ts`).
  popoutRearm.onState(next);
  // A host whose room closed under a game in progress keeps playing it alone: the game takes the address at once.
  if (next.connection === "ended" && prev.role === "host" && prev.started) {
    const session = appSession();
    const store = session?.store;
    if (store) syncGameAddress(store.state, session.guidedRun);
  }
  if (next.role !== "host" || prev.roomId !== next.roomId) hostEdited = false;
  else {
    const kept = keptFromRoom(prev, next, hostEdited);
    if (kept) keepHostSettings(kept);
  }
  // A guest's own Undo, where the room lets each player take back their own moves: done here at once (GarethMagis).
  // Each request once, whenever it shows up (an Undo asked before the host switched the setting included).
  for (const request of next.requests ?? []) {
    if (!selfAnswered(next, request) || selfAnsweredIds.has(request.id)) continue;
    selfAnsweredIds.add(request.id);
    void answerRequest(request.id, true);
  }
  if (next.role !== "host") selfAnsweredIds.clear();
  for (const listener of [...listeners]) listener(state);
}

setRoomStateListener(publish);

const seatBeacon = new SeatBeaconWriter();
/** The room Continue here is opening, until it answers. */
let continuing: string | null = null;

const popoutRearm = new PopoutRearm((token) => void postRoomCommand({ kind: "chat-popout-arm", token }));

let chatPopout = false;
const popoutListeners = new Set<(open: boolean) => void>();

setChatSentListener((cid) => {
  playTracker = trackChatSent(playTracker);
  noteSent(cid);
});

setChatPopoutListener((open) => {
  // A window that closed (or was brought back) no longer needs its token kept for a reload.
  if (chatPopout && !open) clearPopoutToken();
  chatPopout = open;
  for (const listener of [...popoutListeners]) listener(open);
});

/** Whether the chat is open in its own window (`live/chat-popout-protocol.ts`). */
export const chatPopoutOpen = (): boolean => chatPopout;

/** Calls `listener` with the pop-out's state at once, then whenever its window opens or goes away. Returns the unsubscribe. */
export function onChatPopout(listener: (open: boolean) => void): () => void {
  popoutListeners.add(listener);
  listener(chatPopout);
  return () => popoutListeners.delete(listener);
}

/** Arms this tab's room worker for a pop-out window that carries `token` (call before opening the window). */
export function armChatPopout(token: string): void {
  // Kept for this tab (sessionStorage) so the window survives a reload of this page.
  if (state.roomId) savePopoutToken(state.roomId, token);
  postRoomCommand({ kind: "chat-popout-arm", token });
}

/** Brings the chat back from its window: the window closes and the lobby shows the chat again. */
export function recallChatPopout(): void {
  clearPopoutToken();
  postRoomCommand({ kind: "chat-popout-recall" });
}

/**
 * Host only: publishes the table the host picked (null clears it) so the lobby shows it to everyone. Memory only in the
 * room; a dropped socket makes `publish` send the last plan again.
 */
export function reportTablePlan(plan: TablePlan | null): void {
  if (state.role !== "host" || state.connection === "idle") return;
  if (JSON.stringify(plan) === JSON.stringify(lastPlan)) return;
  if (postRoomCommand({ kind: "room-table-plan", plan })) lastPlan = plan;
}

/** Host only (the organizer in an Epic room): asks everyone seated whether they are ready (#1490). Advice, never a gate. */
export function startReadyCheck(): void {
  if (state.role !== "host" || state.connection !== "connected") return;
  postRoomCommand({ kind: "room-ready-check-start" });
}

/** The host (the organizer in an Epic room) of a connected room that offers `remove`. */
function mayRemoveFromRoom(): boolean {
  if (state.role !== "host" || state.connection !== "connected" || !state.canRemove) return false;
  return state.epic === null || state.epic.organizer;
}

/**
 * Host only, in a room that offers `remove`: puts a participant out of the room (a roster id, never the host or yourself).
 * With `block` the room also keeps them out, whatever name they come back under. The room answers by roster, or refuses.
 */
export function removeParticipant(participant: string, block: boolean): void {
  if (!mayRemoveFromRoom()) return;
  postRoomCommand({ kind: "room-participant-remove", participant, block });
}

/** Host only, in a room that offers `remove`: lets everyone the room kept out come back in. */
export function unblockParticipants(): void {
  if (!mayRemoveFromRoom()) return;
  postRoomCommand({ kind: "room-participants-unblock" });
}

/** A seat holder's answer to the running ready check `id`; they may change it until it ends. */
export function answerReadyCheck(id: number, answer: ReadyCheckAnswer): void {
  if (state.connection !== "connected") return;
  postRoomCommand({ kind: "room-ready-check-answer", id, answer });
}

/** Host only: ends the running ready check `id`. */
export function cancelReadyCheck(id: number): void {
  if (state.role !== "host" || state.connection !== "connected") return;
  postRoomCommand({ kind: "room-ready-check-cancel", id });
}

/** Host only: sends the campaign run (JSON) at revision `rev`; the room keeps the newest and relays it to everyone. */
export function sendCampaignCopy(runId: string, rev: number, record: string): void {
  if (state.role !== "host" || state.connection === "idle") return;
  postRoomCommand({ kind: "room-campaign-copy", runId, rev, record });
}

/**
 * The host or a seat holder: which copy of the bound run this device holds (`stamp: null`: none), with the seat its copy
 * remembers. The room keeps the newest per participant and relays it (`RoomState.campaignHaves`).
 */
export function sendCampaignHave(runId: string, stamp: CampaignStamp | null, seatHint?: string): void {
  if (state.connection === "idle") return;
  postRoomCommand({ kind: "room-campaign-have", runId, stamp, ...(seatHint === undefined ? {} : { seatHint }) });
}

/** What the host's between-scenarios driver sends (`BetweenPublishMsg` without its `kind`). */
export type CampaignBetweenOut = Omit<Extract<LiveRoomIn, { kind: "room-campaign-between" }>, "kind">;
/** The result of a request, as the host sends it (`campaign-result` without its `kind`). */
export type CampaignResultOut = Omit<Extract<LiveRoomIn, { kind: "room-campaign-result" }>, "kind">;
type CampaignRequestRelay = Extract<
  Extract<LiveRoomOut, { kind: "room-campaign" }>["message"],
  { kind: "campaign-answer" | "campaign-edit" | "campaign-mark" }
>;

/**
 * Host only: sends the between-scenarios state; the room keeps the latest and relays it to everyone. False when it could not
 * be sent (not the host, or the room's socket is not up), so the driver's own retry applies.
 */
export function sendCampaignBetween(between: CampaignBetweenOut): boolean {
  if (state.role !== "host" || state.connection !== "connected") return false;
  return postRoomCommand({ kind: "room-campaign-between", ...between });
}

/**
 * Host only: calls `handler` with the room's echo of this host's own `campaign-between` (the `seq` it sent, relayed back once
 * the room stored the state) each time a new one arrives; returns the unsubscribe. This is the driver's `onPublishAcked`.
 */
export function onCampaignBetweenAck(
  handler: (ack: { runId: string; rev: number; seq: number; content: CampaignBetweenState }) => void,
): () => void {
  let seen: string | null = null;
  const look = (room: RoomState): void => {
    const between = room.campaignBetween;
    if (!between || between.seq === undefined) return;
    const key = `${between.runId}|${between.rev}|${between.seq}`;
    if (key === seen) return;
    seen = key;
    handler({ runId: between.runId, rev: between.rev, seq: between.seq, content: between });
  };
  look(state);
  return onRoomState(look);
}

/** Host only: the answer to a guest's request `ref` (`refused` absent means accepted). */
export function sendCampaignResult(result: CampaignResultOut): boolean {
  if (state.role !== "host" || state.connection !== "connected") return false;
  return postRoomCommand({ kind: "room-campaign-result", ...result });
}

const campaignRequests = new CampaignRequestTracker({
  after: (ms, run) => {
    const timer = setTimeout(run, ms);
    return () => clearTimeout(timer);
  },
});
const campaignRequestListeners = new Set<(message: CampaignRequestRelay) => void>();

/** Listens to the room worker's between-scenarios relay, once, the first time a campaign request or listener needs it. */
let campaignRelayOn = false;
function listenToCampaignRelay(): void {
  if (campaignRelayOn) return;
  campaignRelayOn = true;
  onCampaignRelay((message) => {
    if (message.kind === "campaign-result") {
      // The room sends a result to the requester alone; one addressed to someone else is never ours, whatever its ref.
      if (state.me && message.to !== undefined && message.to !== state.me.id) return;
      campaignRequests.result(message);
      return;
    }
    for (const listener of [...campaignRequestListeners]) listener(message);
  });
}

/** Host only: calls `listener` with each guest request the room relays (`seat` stamped by the room); returns the unsubscribe. */
export function onCampaignRequest(listener: (message: CampaignRequestRelay) => void): () => void {
  listenToCampaignRelay();
  campaignRequestListeners.add(listener);
  return () => void campaignRequestListeners.delete(listener);
}

/** Guest requests are for the sender's own seat; the room stamps `seat` when it is left out and the sender holds one. */
const guestRequest = (runId: string, send: (ref: number) => boolean): Promise<CampaignRequestOutcome> =>
  // A guest with no seat has nothing to answer for: the room would refuse it (`campaign`), so do not wait for that.
  state.role !== "guest" || state.connection !== "connected" || !state.seats.some((seat) => seat.mine)
    ? Promise.resolve({ ok: false, refused: "unsent" })
    : (listenToCampaignRelay(), campaignRequests.start(runId, send));

/**
 * Guest: answers the pending choice `key` of the bound run (`rev` is the record revision the page last saw). Resolves with
 * the host's `campaign-result` (accepted, or refused with its reason), or `timeout` / `unsent` / `dropped`.
 */
export function sendCampaignAnswer(request: {
  readonly runId: string;
  readonly rev: number;
  readonly seat?: string;
  readonly key: string;
  readonly picked: unknown;
}): Promise<CampaignRequestOutcome> {
  return guestRequest(request.runId, (ref) => postRoomCommand({ kind: "room-campaign-answer", ...request, ref }));
}

/** Guest: a deck, reward, switch or freeze request for my own seat; resolves like `sendCampaignAnswer`. */
export function sendCampaignEdit(request: {
  readonly runId: string;
  readonly rev: number;
  readonly seat?: string;
  readonly edit: CampaignEditMsg["edit"];
  readonly payload?: unknown;
}): Promise<CampaignRequestOutcome> {
  return guestRequest(request.runId, (ref) => postRoomCommand({ kind: "room-campaign-edit", ...request, ref }));
}

/** Guest: my advisory mark on a group proposal; resolves like `sendCampaignAnswer`. */
export function sendCampaignMark(request: {
  readonly runId: string;
  readonly rev: number;
  readonly seat?: string;
  readonly proposalKey: string;
  readonly mark: CampaignMark;
}): Promise<CampaignRequestOutcome> {
  return guestRequest(request.runId, (ref) => postRoomCommand({ kind: "room-campaign-mark", ...request, ref }));
}

/** The room's plan limit refills one send every two seconds. */
const PLAN_RETRY_MS = 2500;

const planOfDraft = (draft: SetupDraft | null): TablePlan | null => {
  if (!draft) return null;
  const scenario = currentScenarios().find((s) => (s.id as string) === (draft.scenarioId as string));
  return tablePlanOf(draft, scenario);
};

setRoomDraftListener((draft) => reportTablePlan(planOfDraft(draft)));

/**
 * Host only: sends the kept draft's plan when the room is not showing it (a rematch's lobby after the room cleared it at
 * game start, or a send the room refused). Does nothing when there is no kept draft or the room already has the plan.
 */
export function resyncTablePlan(): void {
  if (state.role !== "host" || state.connection !== "connected" || lastPlan !== null) return;
  const plan = planOfDraft(roomDraft());
  if (plan && JSON.stringify(plan) !== JSON.stringify(state.tablePlan)) reportTablePlan(plan);
}

/** Answers to the host's requests for the seats' full decks, by request id (the room worker posts them back). */
const deckRequests = new Map<number, (decks: readonly SeatDeckEntry[] | null) => void>();
let nextDeckRequest = 0;
setRoomDecksListener((id, decks) => {
  const answer = deckRequests.get(id);
  deckRequests.delete(id);
  answer?.(decks);
});

/** The room worker answers in 8 seconds and a history read at most; this is for the worker itself being gone. */
const DECKS_WAIT_MS = 12_000;

function requestSeatDecks(): Promise<readonly SeatDeckEntry[] | null> {
  return new Promise((resolve) => {
    const id = ++nextDeckRequest;
    const timer = setTimeout(() => {
      deckRequests.delete(id);
      resolve(null);
    }, DECKS_WAIT_MS);
    deckRequests.set(id, (decks) => {
      clearTimeout(timer);
      resolve(decks);
    });
    if (!postRoomCommand({ kind: "room-decks-request", id })) {
      deckRequests.delete(id);
      clearTimeout(timer);
      resolve(null);
    }
  });
}

export const roomState = (): RoomState => state;

/** Dev only (`scenes/boot-dev-jump.ts`): shows a made-up room to the screens, as if the room worker had sent it. */
export function previewRoomState(next: RoomState): void {
  if (__MC_TEST_HOOKS__) publish(next);
}
setSeatContextSource(() => state);

/** Calls `listener` with the current state at once, then on every change. Returns the unsubscribe. */
export function onRoomState(listener: (state: RoomState) => void): () => void {
  listeners.add(listener);
  listener(state);
  return () => listeners.delete(listener);
}

/** The engine players behind the seats a participant holds. */
function playersOfParticipant(participantId: string): string[] {
  return state.seats.filter((s) => s.holder === participantId && s.player !== null).map((s) => s.player as string);
}

/**
 * The board's Undo (`view/undo.ts`) for the asker's own hero: takes back the last move of one of the heroes the asker
 * holds, when it is that hero's turn and the move can be taken back without a reveal. Past a reveal (a draw, a shuffle)
 * Undo needs the host's own acknowledgement at the board, so such a request is declined here. True when a move was taken
 * back. The rewind carries the version the target was worked out from, so a command that landed meanwhile refuses it.
 */
async function undoMoveOf(
  participantId: string,
  bound: { readonly base?: number; readonly target?: number; readonly moves?: string } = {},
): Promise<boolean> {
  const { store } = appSession();
  const { game, commandTrail, version } = store.state;
  if (!game) return false;
  // A bound Undo (Each player) takes back only the move the guest saw: the table must still be the one it was asked
  // on, and its Undo must go back to the same count. A move of the guest's that reached this table since, or a rewind,
  // makes it a different Undo, which is declined rather than done (#1019 review).
  if (bound.base !== undefined && bound.base !== version) return false;
  for (const player of playersOfParticipant(participantId)) {
    const offer = undoOf(commandTrail, game, player as PlayerId, { pastReveals: false });
    if (offer?.kind !== "available" || offer.revealed === true) continue;
    // A bound Undo (Each player): the very history the guest saw, the same count, target and moves (#1019 review).
    if (bound.base !== undefined && bound.target !== undefined && bound.moves !== undefined) {
      const asked = { base: bound.base, target: bound.target, moves: bound.moves };
      if (!boundUndoMatches(commandTrail, version, offer.target, asked)) continue;
    } else if (bound.target !== undefined && offer.target !== bound.target) continue;
    try {
      return await store.rewindTo(offer.target, { fromVersion: version });
    } catch {
      return false;
    }
  }
  return false;
}

/** The "Online name" setting: empty until the player has been asked. */
export function onlineName(): string {
  return appSession().settings.onlineName;
}

/** Saves the "Online name" setting (trimmed, at most 24 characters) and returns what was kept. */
export function setOnlineName(name: string): string {
  const kept = cleanOnlineName(name);
  const session = appSession();
  if (session.settings.onlineName !== kept) session.settings = { ...session.settings, onlineName: kept };
  return kept;
}

/** The name a call uses: the one given (saved as the setting) or the saved one. */
function nameFor(name: string | undefined): string {
  return name === undefined ? onlineName() : setOnlineName(name);
}

/** The worker could not start (no engine worker host here): the room is unavailable. */
function unavailable(role: "host" | "guest"): void {
  publish({ ...NO_ROOM, role, connection: "ended", problem: "unavailable" });
}

/** Rises with each room entered or left, so an entry still waiting for its seat master gives up when a newer call came. */
let entry = 0;

/**
 * Posts a command that enters a room, after the player's seat master where there is a sync identity (#886): the room is
 * shown the player's key in the first hello. Without one it posts at once.
 */
async function enterRoom(
  role: "host" | "guest",
  message: Extract<LiveRoomIn, { kind: "room-host" | "room-join" | "room-rejoin" }>,
): Promise<void> {
  const mine = ++entry;
  publish({ ...NO_ROOM, role, connection: "connecting" });
  const server = message.syncUrl ?? null;
  const leave = roomServerLeave(server);
  if (leave && server) {
    // The player refused the app their own network, which the server is on. One reached through a VPN answers all the same;
    // any other never will, and a host on the way back would be kept trying for minutes.
    const silent = !(await leave) && !(await roomServerAnswers(server));
    if (mine !== entry) return;
    if (silent) return publish({ ...NO_ROOM, role, server, connection: "ended", problem: "local-network" });
  }
  const pending = seatMaster();
  if (pending) {
    const master = await pending;
    if (mine !== entry) return;
    if (!postRoomCommand({ kind: "seat-master", master })) return unavailable(role);
  } else {
    // Signed out, or never on sync: the worker may still hold a master from before (its own start gives it one too).
    postRoomCommand({ kind: "seat-master", master: null });
  }
  if (!postRoomCommand(message)) unavailable(role);
}

/** This device's mods, which a claim on a seat is checked against: all of them, even ones still loading at startup. */
async function modsHere(): Promise<LobbyMod[]> {
  if (startupPacksPending()) await startupPacksLoaded();
  return loadedPacks().map(({ id, version }) => ({ id, version }));
}

/**
 * Makes a lobby room and connects as its host. `name` (when given) is saved as the online name; empty: `problem: "no-name"`.
 * `server`: where to make it, when that is not the room server in use (a LAN game's own, #956); the session stays on it.
 */
export async function hostRoom(name?: string, server: string | null = roomServiceUrl()): Promise<void> {
  await enterRoom("host", { kind: "room-host", name: nameFor(name), syncUrl: server });
}

/**
 * Joins a room by its 6-character code (any case, dashes and spaces ignored) or by room id (from a `#join=` link).
 * `name` (when given) is saved as the online name; empty: `problem: "no-name"`. `server`: the room server this room is
 * on, when it is not the one in use (a Live now row of the other server, #1456); the session stays on it. A code that
 * carries a claim code (`ABC123-7K4PQ2`), or `continueSeat`, takes the player's seats over from their other device once
 * in the room (#886).
 */
export async function joinRoom(
  codeOrId: string,
  name?: string,
  server: string | null = roomServiceUrl(),
  options: { readonly continueSeat?: boolean } = {},
): Promise<void> {
  const target = parseJoinTarget(codeOrId);
  const moves = options.continueSeat === true || (target !== null && "code" in target && target.seatCode !== undefined);
  const message = { kind: "room-join", target: codeOrId, name: nameFor(name), syncUrl: server } as const;
  if (!moves) return enterRoom("guest", message);
  const asked = ++entry;
  continuing = options.continueSeat && target !== null && "code" in target ? target.code : null;
  publish({ ...NO_ROOM, role: "guest", connection: "connecting" });
  const mods = await modsHere();
  if (asked !== entry) return;
  return enterRoom("guest", { ...message, mods, ...(options.continueSeat ? { continueSeat: true } : {}) });
}

/** A seat holder asks for a code that moves its seats to another device: it comes back as `RoomState.seatMove.code`. */
export function requestSeatCode(): void {
  postRoomCommand({ kind: "room-seat-code" });
}

/** In a room: takes my seats over from my other device, with the `code` it shows or (none given) the sync identity both share. */
export async function claimSeats(code?: string): Promise<void> {
  const asked = entry;
  const mods = await modsHere();
  if (asked === entry) postRoomCommand({ kind: "room-seat-claim", ...(code === undefined ? {} : { code }), mods });
}

/** The player has read why a seat did not move (`RoomState.seatMove.problem`). */
export function dismissSeatMove(): void {
  postRoomCommand({ kind: "room-seat-move-dismiss" });
}

/**
 * Back into the room the address names (`?room=<CODE>`, see `room-address.ts`) after a reload: the host with its saved
 * host token, otherwise a guest with its seat tokens. `name` and `server` as for `joinRoom`.
 */
export async function rejoinRoom(code: string, name?: string, server: string | null = roomServiceUrl()): Promise<void> {
  await enterRoom("guest", { kind: "room-rejoin", code, name: nameFor(name), syncUrl: server });
}

/**
 * Host, after `rejoinRoom`: calls `listener` with the local save id of the game that was in progress in the room, as soon as
 * the worker has found it (before the room answers). The screen resumes that save, which reattaches to the same room.
 * Returns the unsubscribe.
 */
export function onRejoinGame(listener: (gameId: string) => void): () => void {
  rejoinGameListener = listener;
  hookResumeGame();
  return () => {
    if (rejoinGameListener === listener) rejoinGameListener = null;
  };
}

/**
 * Host hand-over (#884): `slot` changed hands (`room-host-changed`; `mine` says this device is the new host) or this device
 * was minted a host token (`room-host-token`, which carries no token here). The session swap itself happens in the room
 * worker; this is for the screens. Returns the unsubscribe.
 */
const hostListeners = new Set<(event: LiveRoomHostOut) => void>();
export function onRoomHostEvent(listener: (event: LiveRoomHostOut) => void): () => void {
  hostListeners.add(listener);
  // Hooked on the first listener, so a screen that never asks costs the worker link nothing.
  setRoomHostListener((event) => {
    for (const each of [...hostListeners]) each(event);
  });
  return () => {
    hostListeners.delete(listener);
    if (hostListeners.size === 0) setRoomHostListener(null);
  };
}

/** Host only: the successors of `slot` (seat ids); the room ignores it unless it advertises `succession`. */
export function orderHosts(slot: string, order: readonly string[]): void {
  postRoomCommand({ kind: "room-host-order", slot, order });
}

/** Host only: starts a planned hand-over of `slot` to the holder of seat `to`. */
export function handOffHost(slot: string, to: string): void {
  postRoomCommand({ kind: "room-host-handoff", slot, to });
}

/** A seat holder takes over a vacant `slot` (`RoomState.hostSlots[slot].gen`); the worker judges the claim from its own copy of the game. */
export function claimHost(slot: string, gen: number): void {
  postRoomCommand({ kind: "room-host-claim", slot, gen });
}

/** The offered seat will not host `slot`; `why` is a short lowercase code. */
export function declineHost(slot: string, gen: number, why?: string): void {
  postRoomCommand({ kind: "room-host-decline", slot, gen, ...(why === undefined ? {} : { why }) });
}

/**
 * The player's answer to a locked room's password question (#1454): what they typed, or null when they backed out. The
 * session keeps it in memory for its own life and gives it only to the room's door; nothing here stores it.
 */
export function answerRoomPassword(password: string | null): void {
  postRoomCommand({ kind: "room-password", password });
}

/**
 * Host only (#1454, a server with room passwords): names the room or takes its name away (null), and sets, changes or
 * takes away (null) its password. A field left out stays as it is.
 */
export function setRoomDetails(change: { readonly name?: string | null; readonly password?: string | null }): void {
  postRoomCommand({
    kind: "room-set",
    ...(change.name !== undefined ? { name: change.name } : {}),
    ...(change.password !== undefined ? { password: change.password } : {}),
  });
}

/**
 * Leaves the room (a host closes its lobby for everyone). Seat tokens are kept, so joining again restores the seats.
 * `keepRoom`: only gives up getting in for now, so a host can still Rejoin as the host.
 */
export function leaveRoom(options: { readonly closeRoom?: boolean; readonly keepRoom?: boolean } = {}): void {
  lastActivity = null;
  entry++;
  continuing = null;
  if (state.role === "none") return;
  postRoomCommand({
    kind: "room-leave",
    ...(options.closeRoom ? { closeRoom: true } : {}),
    ...(options.keepRoom ? { keepRoom: true } : {}),
  });
  // A real leave, not the session swap's blip: a game that changed hands is not carried across it (`trackRoomState`).
  playTracker = null;
  persistedPlay.clear();
  deckWorker.destroy();
  publish(NO_ROOM);
}

/**
 * Leaves a room that ended under this player. A host the server's admin blocked is still the host: the room stands, so
 * this device keeps what lets it back in once it is unblocked, with a row in the recent rooms to come back by.
 */
export function leaveEndedRoom(problem: RoomProblem): void {
  const keepRoom = isShutOut(problem);
  if (keepRoom && state.role === "host" && state.code) keepHostedRoom(state.code, Date.now(), state.server);
  leaveRoom({ keepRoom });
}

/** Host only: changes the room's settings and/or replaces the seat list (a kept seat id keeps its holder). */
export function setLobby(change: {
  readonly settings?: LobbySettingsPatch;
  readonly seats?: readonly LobbySeatSpec[];
  /** Compare and swap: the lobby revision this change was worked out against (the room refuses it if it moved on). */
  readonly ifRev?: number;
  /** A room with `list-pass`: the account's pass for turning `settings.listed` on (#1598). */
  readonly listPass?: string;
  /** Not a choice of the host's (a new lobby's own defaults): not kept for the next room. */
  readonly keep?: false;
}): void {
  const { keep, ...sent } = change;
  const wanted = sent.settings?.tableRules;
  if (wanted) {
    sentRules = rulesOnTopOf(sentRules, state.settings?.tableRules ?? {}, wanted);
    postRoomCommand({ kind: "room-lobby", ...sent, settings: { ...sent.settings, tableRules: sentRules } });
  } else postRoomCommand({ kind: "room-lobby", ...sent });
  // The host's own choice: what the room makes of it (normalized, or refused) is kept once it comes back (`publish`).
  if (state.role === "host" && keep !== false) hostEdited = true;
}

/**
 * The lobby says whether the room worker may read the room server's branding (#1454): when it opens, with the setting as it
 * is, and `false` when it closes, so a room entered later never reads with no lobby open. Pictures already read stay for
 * the same room's lobby.
 */
export function wantServerBranding(on: boolean = appSession().settings.serverBranding): void {
  postRoomCommand({ kind: "room-branding", on });
}

/** The setting changed outside the lobby (Settings): off drops what was read and withdraws the request. */
export function serverBrandingChanged(on: boolean): void {
  if (!on) {
    clearRoomBranding();
    postToRunningRoomWorker({ kind: "room-branding", on: false, forget: true });
  }
}

/** The lobby's Hide / Show server branding: saves the setting and lets the lobby redraw at once, whatever then comes. */
export function setServerBranding(on: boolean): void {
  const session = appSession();
  session.settings = { ...session.settings, serverBranding: on };
  if (on) postRoomCommand({ kind: "room-branding", on: true });
  else serverBrandingChanged(false);
  // Off has cleared the pictures (which tells the listeners); on has nothing to show until they are read: redraw either way.
  notifyRoomBranding();
}

/** Asks for a seat (the host's own request is granted at once). */
export function requestSeat(seat: string): void {
  postRoomCommand({ kind: "room-seat", op: "request", seat });
}

/** Gives up a seat I hold, or withdraws my request for it. */
export function releaseSeat(seat: string): void {
  postRoomCommand({ kind: "room-seat", op: "release", seat });
}

/** Host only: gives a seat to a connected participant. */
export function assignSeat(seat: string, participant: string): void {
  postRoomCommand({ kind: "room-seat", op: "assign", seat, participant });
}

/** Host only: turns down a request for a seat, or takes it from its holder. */
export function denySeat(seat: string, participant: string): void {
  postRoomCommand({ kind: "room-seat", op: "deny", seat, participant });
}

/**
 * Host only: answers a seat holder's request (`RoomState.requests`). Accepted `undo`: the host performs its usual Undo,
 * then answers; accepted `adjust`: answers yes and the host uses Manual adjust itself; declined: answers no.
 * (Stub in the API commit: the behavior follows.)
 */
export async function answerRequest(id: string, accepted: boolean): Promise<void> {
  const request = state.requests.find((r) => r.id === id);
  if (state.role !== "host" || !request) return;
  let answer = accepted;
  // The room's policy decides what may be asked: an undo only under "ask", a change only with cheats on (#904).
  if (!askAllowedOf(request.what, state.settings)) answer = false;
  // An accepted undo is the host's usual Undo; if it cannot be done now (nothing to take back, Strict) the answer is no.
  if (answer && request.what === "undo") answer = await undoMoveOf(request.from, request);
  postRoomCommand({ kind: "room-answer", id, accepted: answer });
}

/** Guest only (Host control rooms): asks the host to undo, or to change something, with a short note (at most 140 characters). */
export function askHost(what: "undo" | "adjust", note = "", bind?: UndoBinding): void {
  postRoomCommand({ kind: "room-ask", what, note: note.trim().slice(0, 140), ...(bind ? { bind } : {}) });
}

/** Guest only: dismisses the host's answer to my last request. */
export function dismissAsk(): void {
  postRoomCommand({ kind: "room-ask-clear" });
}

/** Host only: acts for a held seat whose holder is away (`RoomSeat.away`), until `giveBackSeat`. */
export function takeOverSeat(seat: string): void {
  postRoomCommand({ kind: "room-seat", op: "take-over", seat });
}

/** Host only: hands a taken-over seat back to its holder. */
export function giveBackSeat(seat: string): void {
  postRoomCommand({ kind: "room-seat", op: "give-back", seat });
}

/** Shows (`on`) or hides a seat's hand to the table, for a seat this device holds (the host: also one it runs). */
export function setSeatShowsHand(seat: string, on: boolean): void {
  postRoomCommand({ kind: "room-show-hand", seat, on });
}

/** The seat that plays this engine player (`p1`..), who holds it and whether this device acts for it; null with no seat. */
export function seatOfPlayer(playerId: string): SeatOfPlayer | null {
  return seatOfPlayerIn(state, playerId);
}

/**
 * Why a deck could not be put in a seat: `not-seatable` (illegal or not ready on this device, `option.blockedReason` says
 * why: the host would refuse it too), `too-large` (a list over the room's size cap), `not-allowed` (a seat that is not
 * mine, or a preset by a guest), `no-seat`.
 */
export type ChooseDeckResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly reason: "not-seatable" | "too-large" | "not-allowed" | "no-seat" | "no-worker" };

/** Builds decks and judges them off the main thread; lives while the room is used and ends after a quiet minute. */
const deckWorker = new RoomDeckWorker();

/** Gets the deck worker ready (booted, packs sent) while a player is still choosing a deck. */
export function warmDeckWorker(): void {
  deckWorker.warm(loadedPacks());
}

async function sendDeck(seat: string, option: DeckOption, preset: boolean): Promise<ChooseDeckResult> {
  const mine = state.seats.find((s) => s.id === seat);
  if (!mine) return { ok: false, reason: "no-seat" };
  if (preset ? state.role !== "host" : !mine.mine) return { ok: false, reason: "not-allowed" };
  if (!option.seatable) return { ok: false, reason: "not-seatable" };
  // My own deck builder availability travels with my deck; a deck the host presets for a guest carries none (it is
  // the guest's own setting, not the host's).
  const built = await deckWorker.deck(
    option.deck,
    option.identityName ?? (option.deck.identityCardId as string),
    loadedPacks(),
    preset && !mine.mine ? undefined : currentDeckLifts(),
  );
  if (!built.ok) return { ok: false, reason: built.reason === "too-large" ? "too-large" : "no-worker" };
  postRoomCommand({ kind: "room-deck", seat, deck: built.deck });
  return { ok: true };
}

/**
 * Puts my deck in a seat I hold: a saved, imported or precon deck from this device's own list (`DeckOption`s, the way the
 * Decks screen and Table setup list them). Everyone sees only a summary (hero, aspect, name, card count, mods); the full
 * list goes to the host alone. The room rate limits it; a refusal shows as `state.refusal`.
 */
export function chooseDeck(seat: string, option: DeckOption): Promise<ChooseDeckResult> {
  return sendDeck(seat, option, false);
}

/**
 * A guest's deck for an online campaign's seat between scenarios (docs/online-campaigns.md section 5.3): built like the table deck,
 * but sent as a `campaign-edit` the host judges (`deck`: the same hero, legal; `switch`: a hero the box offers). `campaign` carries
 * the host's refusal or a lost request; the other reasons are the table deck's.
 */
export type CampaignDeckResult =
  | ChooseDeckResult
  | { readonly ok: false; readonly reason: "campaign"; readonly outcome: CampaignRequestOutcome };

export async function sendCampaignDeck(
  seat: string,
  option: DeckOption,
  edit: "deck" | "switch",
): Promise<CampaignDeckResult> {
  const mine = state.seats.find((s) => s.id === seat);
  const between = state.campaignBetween;
  if (!mine || !between) return { ok: false, reason: "no-seat" };
  if (!mine.mine) return { ok: false, reason: "not-allowed" };
  if (!option.seatable) return { ok: false, reason: "not-seatable" };
  const built = await deckWorker.deck(
    option.deck,
    option.identityName ?? (option.deck.identityCardId as string),
    loadedPacks(),
    // My own deck builder availability travels with my deck; the host judges it and keeps what a pack could grant.
    currentDeckLifts(),
  );
  if (!built.ok) return { ok: false, reason: built.reason === "too-large" ? "too-large" : "no-worker" };
  const outcome = await sendCampaignEdit({ runId: between.runId, rev: between.rev, seat, edit, payload: built.deck });
  return outcome.ok ? { ok: true } : { ok: false, reason: "campaign", outcome };
}

/** Host only: presets a deck for any seat; the holder may replace it with their own, and it stays through a change of holder. */
export function presetDeck(seat: string, option: DeckOption): Promise<ChooseDeckResult> {
  return sendDeck(seat, option, true);
}

/**
 * Host only: tells the room which setup step this device is in (picking a scenario, setting the table, ...), so the
 * lobby can say so to everyone. Does nothing unless this device hosts a room; `idle` clears it. The room keeps it in
 * memory only, so this is cheap and never touches the lobby.
 */
export function reportHostActivity(step: HostActivityStep, scenario?: string): void {
  if (state.role !== "host" || state.connection === "idle") return;
  // The same step and scenario as the last one sent says nothing new (and would only spend the room's limit).
  if (lastActivity && lastActivity.step === step && lastActivity.scenario === scenario) return;
  const sent = postRoomCommand({ kind: "room-activity", step, ...(scenario ? { scenario } : {}) });
  if (sent) lastActivity = { step, ...(scenario ? { scenario } : {}) };
}

/**
 * Host only: where this device's villain phase screen is (`key` names the phase, `at` the beats shown), so the guests'
 * screens can follow it when the lobby says the host leads. Does nothing unless this device hosts a room. The room keeps
 * it in memory only and rate limits it; the same cursor as the last one sent is not sent again, unless `again` (a
 * heartbeat, for a room that woke and forgot).
 */
export function reportVillainCursor(key: string, at: number, phase: VillainCursorState, again = false): void {
  if (state.role !== "host" || state.connection === "idle") return;
  if (!again && cursorToSend(lastCursor, { key, at, state: phase }) === null) return;
  const sent = postRoomCommand({ kind: "room-villain-cursor", key, at, state: phase });
  if (sent) lastCursor = { key, at, state: phase };
}

/** A scenario's printed name for the status line, or undefined when it is not in the pool. */
function scenarioName(id: string | undefined): string | undefined {
  return id ? currentScenarios().find((s) => (s.id as string) === id)?.name : undefined;
}

/**
 * Posts a chat line to the room worker (the room trims, caps and rate limits it). True means the worker took the command:
 * local acceptance only. Whether the socket then delivered it is not reported, so callers guard on the connection first
 * (`view/room-chat-send.ts`) and do not claim delivery.
 */
export function say(text: string): boolean {
  const cid = crypto.randomUUID();
  const posted = postRoomCommand({ kind: "room-say", text, cid });
  if (posted && text.trim() !== "") {
    playTracker = trackChatSent(playTracker);
    noteSent(cid);
  }
  return posted;
}

/** A line this device sent (here or from the chat's pop-out), by its id, keyed by the player phase it was sent in (Q50). */
function noteSent(cid: string): void {
  if (state.role === "none") return;
  talk = noteChatSent(talk, cid, playerPhaseKey(state.gid, seenTable(), phaseClock));
}

/**
 * Host only: Start for a room where each player brought their own hero and deck. `base` is the host's game without its
 * players (scenario, difficulty, rules, modular sets, ...). Fetches every seat's deck from the room, judges all of them
 * in a worker (`live/room-deck.ts`), tells only each failing seat's holder why through `deck-refused`, and otherwise
 * starts the game from the seats' decks (in seat order). Nothing starts unless every seat is held and every deck passes.
 * The result says what stopped it, for the host's own words; a deck refused for a seat the host holds is in
 * `refused` but not sent to the room (the host reads it there).
 */
export async function startRoomGame(base: RoomGameBase): Promise<RoomStartResult> {
  return withHostActivity(base, () =>
    runRoomStart(
      base,
      roomStartDeps(async (config) => startGame(config), base),
    ),
  );
}

/**
 * Epic table host only, once `RoomState.epic.start` is set: the same deck path as `startRoomGame` for this table's seats
 * (their decks fetched from the room, judged in a worker, refusals told to each holder), then `startEpicTable`.
 */
export function startEpicTableRoomGame(base: RoomGameBase, seatIds: readonly string[]): Promise<RoomStartResult> {
  return withHostActivity(base, () => runRoomStart(base, { ...roomStartDeps(startEpicTable, base), seatIds }));
}

/** A start that did not deal the game leaves the host in the lobby: the status line is over (a game that started
 * already cleared it in the room). */
async function withHostActivity(base: RoomGameBase, run: () => Promise<RoomStartResult>): Promise<RoomStartResult> {
  const result = await run();
  if (!result.ok) reportHostActivity("idle");
  return result;
}

function roomStartDeps(begin: (config: SessionConfig) => Promise<boolean>, base: RoomGameBase): RoomStartDeps {
  const scenario = base.scenarioId as string | undefined;
  return {
    state: roomState,
    requestDecks: requestSeatDecks,
    refuse: (refusal) => {
      postRoomCommand({ kind: "room-deck-refuse", ...refusal });
    },
    check: (input) => {
      reportHostActivity("decks", scenarioName(scenario));
      const loaded = loadedPacks();
      const allowedPacks = loaded.filter((p) => input.allowed.some((m) => m.id === p.id && m.version === p.version));
      return deckWorker.check(input, loaded, withRequiredPacks(allowedPacks, loaded));
    },
    mapSeats: seatMappingAt,
    start: async (config) => {
      reportHostActivity("starting", scenarioName(scenario));
      let opened: boolean;
      try {
        opened = await begin(config);
      } catch (cause) {
        return cause instanceof Error ? cause.message : String(cause);
      }
      // The session holds another request's game (a newer open took it first, #1106 review): never read its status
      // as this start's. The reason is shown in the lobby's start result, in the player's language.
      if (!opened) return t("room.startResult.anotherGameOpened");
      const { store } = appSession();
      return store.state.status === "failed" ? (store.state.error ?? "failed") : null;
    },
  };
}

/** Seat n plays engine player p<n> (setup's player order is the lobby's seat order). */
const seatMappingOf = (now: RoomState): LobbySeatSpec[] =>
  now.seats.map((s, index) => ({ id: s.id, label: s.label, player: `p${index + 1}` }));
const seatsMapped = (now: RoomState): boolean => now.seats.every((s, index) => s.player === `p${index + 1}`);

/** How long the host waits for the room to accept the seat to player mapping. */
const MAPPING_TIMEOUT_MS = 5_000;

/** Resolves true once `done(state)` holds (now, or on a later room state), false after `ms`. */
function waitForRoomState(done: (state: RoomState) => boolean, ms: number): Promise<boolean> {
  if (done(state)) return Promise.resolve(true);
  return new Promise((resolve) => {
    const finish = (ok: boolean) => {
      clearTimeout(timer);
      listeners.delete(listener);
      resolve(ok);
    };
    const listener = (next: RoomState) => {
      if (done(next)) finish(true);
    };
    const timer = setTimeout(() => finish(false), ms);
    listeners.add(listener);
  });
}

/**
 * The lobby revision to start a game at, once the room's seats show the seat to player mapping the decks were judged
 * against (`judgedRev`); null when the lobby moved on instead. Mapped already: no write, the same revision. Otherwise a
 * compare and swap on `judgedRev` (the room applies it only to that very lobby, so success is exactly one higher; a
 * refusal or a higher revision is another change this start never judged), awaited for its acknowledgement.
 */
export async function seatMappingAt(judgedRev: number): Promise<number | null> {
  if (state.rev !== judgedRev) return null;
  if (seatsMapped(state)) return judgedRev;
  const refusals = state.refusal?.seq ?? 0;
  setLobby({ ifRev: judgedRev, seats: seatMappingOf(state), keep: false });
  const settled = (now: RoomState): boolean =>
    (seatsMapped(now) && now.rev === judgedRev + 1) ||
    now.rev > judgedRev + 1 ||
    (now.refusal !== null && now.refusal.seq > refusals && now.refusal.reason === "lobby-changed");
  if (!(await waitForRoomState(settled, MAPPING_TIMEOUT_MS))) return null;
  return seatsMapped(state) && state.rev === judgedRev + 1 ? judgedRev + 1 : null;
}

/**
 * Host only: starts the game on this device, watchable, and streams it into the room over the lobby's own socket. The
 * returned promise is the engine's `start` (the UI then moves to the board as for any new game). `signal` ends a start
 * whose visit is gone (the store skips an open that was aborted before it began).
 */
export async function startGame(
  config: SessionConfig,
  options: { readonly signal?: AbortSignal } = {},
): Promise<boolean> {
  // Loaded on the first room game, so single player never fetches host-migration code (`live/room-host-fields.ts`).
  const { roomHostFieldsOf } = await import("../live/room-host-fields.js");
  // Seat n plays engine player p<n> (setup's player order is the lobby's seat order): the room keeps it for the
  // proposals it forwards, and drops it from any later seat list that omits it.
  // A start that carries `roomLobbyRev` has its mapping written (compare and swap) by `seatMappingAt` before this; one
  // without it writes only when the room's seats do not already show the mapping, as a write bumps the lobby revision.
  if (
    config.roomLobbyRev === undefined &&
    state.role === "host" &&
    state.seats.length > 0 &&
    (!state.started || state.gameOver) &&
    !seatsMapped(state)
  ) {
    setLobby({ seats: seatMappingOf(state), keep: false });
  }
  return appSession().store.start(
    {
      ...config,
      watchable: true,
      ...(state.roomId ? { room: state.roomId } : {}),
      // Play mode, Undo and Cheats: the one builder a successor's takeover also uses (`live/room-host-fields.ts`).
      ...roomHostFieldsOf(state, "standard"),
      // The live header carries it, so a watcher's board keeps every hand face down. "Host sees every hand" opens hands for
      // the host's own board alone (#887). "Everyone sees every hand" is a teaching table: watchers see the hands too.
      // A seat's "Show my hand" changes mid-game and is not in the header, so a watcher does not get it.
      ...(state.settings?.openHands === true ? {} : { roomHandsHidden: true as const }),
    },
    options.signal ? { signal: options.signal } : undefined,
  );
}

const followDeps: WatchOpenDeps = {
  // Read at each use: the room's own server, which need not be the one in use (#1395, #1456).
  get syncUrl() {
    return state.server ?? roomServiceUrl();
  },
  packsPending: startupPacksPending,
  packsLoaded: startupPacksLoaded,
  open: async (roomId, syncUrl) => {
    const host = new ReplayHostClass(new WorkerReplayBackend());
    const channel = new MessageChannel();
    const feedId = nextFeedId();
    if (!postRoomCommand({ kind: "room-follow", port: channel.port1, feedId }, [channel.port1])) {
      host.dispose();
      throw new Error("no room worker");
    }
    try {
      await host.watch(roomId, syncUrl, loadedPacks(), channel.port2, false, () => ({
        tableId: state.tableId,
        gid: state.gid,
      }));
      // Closing the watch lets the room worker drop the feed (a message port has no close event of its own).
      const dispose = host.dispose.bind(host);
      host.dispose = () => {
        postRoomCommand({ kind: "room-unfollow", feedId });
        dispose();
      };
      return host;
    } catch (cause) {
      host.dispose();
      postRoomCommand({ kind: "room-unfollow", feedId });
      throw cause;
    }
  },
};

/**
 * Guest only, once `state.started`: opens the room's game as a live watch (a `ReplayHost` following the room), fed by
 * the room worker rather than a socket of its own. `ok: false` carries the message key to show.
 */
export async function watchRoomGame(): Promise<
  { readonly ok: true; readonly host: ReplayHost } | { readonly ok: false; readonly message: MessageKey }
> {
  const id = state.roomId;
  // A guest, or an Epic organizer who runs no table: it watches a table without playing at one.
  const watcher = state.role === "guest" || (state.role === "host" && state.epic !== null && !state.epic.hostsTable);
  if (!watcher || !id) return { ok: false, message: "watch.link.gone" };
  return loadLiveWatch(id, followDeps);
}

/**
 * Epic: swaps the watched table in place, without leaving the room. Follows only `table`, then opens its game as a live
 * watch the way `watchRoomGame` does; the caller swaps the returned host into its watch view and disposes the old one
 * (closing it does not close this feed). `ok: false` for a seat holder or table host (they watch their own table), an
 * unknown table, or a room that is not Epic. An organizer who hosts no table may watch any table this way.
 */
export async function watchTable(
  table: string,
): Promise<{ readonly ok: true; readonly host: ReplayHost } | { readonly ok: false; readonly message: MessageKey }> {
  const epic = state.epic;
  if (!epic || epic.hostsTable || epic.myTable || !epic.tables.some((t) => t.id === table)) {
    return { ok: false, message: "watch.link.gone" };
  }
  postRoomCommand({ kind: "room-watch-table", table });
  return watchRoomGame();
}

// ---------------------------------------------------------------------------------------------------------------
// Epic Multiplayer (issue #882, docs/live-game-rooms.md section 10). The state is `RoomState.epic`.
//
// A seat's remote power (attack The Mangog, thwart Door Between Worlds in another table of its pod) is an ordinary
// command: `store.dispatch({ type: "remotePower", playerId, characterInstanceId, toGroupId, targetInstanceId, power })`,
// where `toGroupId` is the other table's id and the target comes from `RoomState.epic.remoteTargets`. A table host
// dispatches it on its own engine; a seat holder proposes it to its table's host as any command. The attacker's group
// pays; the owning group's engine judges the card and answers through the pod, and the result shows in both logs.

/**
 * Organizer only: turns the lobby into an Epic one with these tables (2 to 8, including `t1`; each names its pod and
 * may name its host), pods and seats (each naming its table; at most 4 per table). Seat n of a table plays that table's
 * engine player p<n>, as in a standard room. Locked once any table has a game.
 */
export function setEpic(
  tables: readonly LobbyTableSpec[],
  pods: readonly LobbyPod[],
  seats: readonly LobbySeatSpec[],
): void {
  postRoomCommand({ kind: "room-epic", tables, pods, seats });
}

/** Organizer only: makes a connected participant (a seat holder of that table, or the organizer) the host of `table`; `null` takes the host away. */
export function assignTableHost(table: string, participant: string | null): void {
  postRoomCommand({ kind: "room-table-host", table, participant });
}

/** Chooses which tables' logs this device receives: `"all"` or a list. A table I hold a seat at is always received. */
export function followTables(tables: "all" | readonly string[]): void {
  postRoomCommand({ kind: "room-follow-tables", tables });
}

/**
 * Organizer only: starts the game. Sets `RoomState.epic.start`; each table host then starts its own group's game with
 * `startEpicTable` (the organizer too, if it hosts a table).
 */
export function startEpicGame(): void {
  postRoomCommand({ kind: "room-epic-start" });
}

/**
 * Table host only, once `RoomState.epic.start` is set: starts this device's table. `config` is the table's game as a
 * standard room's (its seats' heroes and decks, the scenario `god-of-lies`, the table's difficulty); this fills in the
 * seed (made from the start's seed and the table id, so the start is deterministic), the group's place in the pod
 * (its id is the table id) and the room fields, then starts the engine. Resolves with the engine's `start`.
 */
export async function startEpicTable(config: SessionConfig): Promise<boolean> {
  const playMode = state.settings?.playMode;
  return appSession().store.start(
    epicTableConfig(config, state.epic, {
      roomId: state.roomId,
      ...(playMode ? { playMode } : {}),
      ...(state.settings?.cheats === true ? { cheats: true } : {}),
    }),
  );
}

/**
 * Organizer only: marks a table dropped (its host did not return; plan Q-C (b)): the game goes on without it and it no
 * longer holds up the stop rule. Ask the organizer to confirm first; this cannot be undone.
 */
export function dropTable(table: string): void {
  postRoomCommand({ kind: "room-epic-drop", table });
}

/**
 * Table host only, when `RoomState.epic.podStuck` is true: gives up waiting for the pod coordinator. The engine refuses
 * unless the group is waiting for a `sharedAck`; its unanswered shared event keeps its number and is re-sent when a
 * coordinator returns, whose late answer changes nothing.
 */
export function releasePod(): void {
  postRoomCommand({ kind: "room-pod-release" });
}

/** What I may attack or thwart in other tables of my pod right now (`RoomState.epic.remoteTargets`). */
export function reachableRemoteTargets(): readonly RemoteTarget[] {
  return state.epic?.remoteTargets ?? [];
}

// ---------------------------------------------------------------------------------------------------------------
// Civil War Competitive (issue #883, docs/live-game-rooms.md section 11). The state is `RoomState.competitive` and each
// seat's `team`. One table, two teams (1v1 or 2v2); each team builds a scenario for the other and seals it in the room.

/** Host only: Competitive mode with these seats (each naming its `team`) and, optionally, the tie-break option. */
export function setCompetitive(seats: readonly LobbySeatSpec[], tieBreaks?: boolean): void {
  postRoomCommand({ kind: "room-competitive", seats, ...(tieBreaks === undefined ? {} : { tieBreaks }) });
}

/** Puts a seat on a team: the host may for any seat, a participant for a seat they hold. Locked once the game runs. */
export function setTeam(seat: string, team: TeamId): void {
  postRoomCommand({ kind: "room-team", seat, team });
}

/**
 * Seals the scenario my team built for the other team in the room (`team` defaults to my team; a host who holds no
 * seat names it). The scenario goes to the room worker and the room's private storage and is never put in
 * `RoomState`, echoed to any other device, or kept on the main thread: only the host's `startCompetitive` ever receives
 * both, at Start. A new submission takes the team's ready back.
 */
export function submitScenario(
  submission: unknown,
  team: TeamId | undefined = state.competitive?.myTeam ?? undefined,
): void {
  if (team === undefined) return;
  postRoomCommand({ kind: "room-scenario", team, scenario: submission });
}

/** A team says it is ready (it needs a sealed scenario) or takes it back; `team` defaults to mine. */
export function setTeamReady(ready: boolean, team: TeamId | undefined = state.competitive?.myTeam ?? undefined): void {
  if (team === undefined) return;
  postRoomCommand({ kind: "room-team-ready", team, ready });
}

/** Host only: the tie-break option (default on, plan Q9 C): when both teams win in the window, apply the printed order, or call a tie. */
export function setTieBreaks(on: boolean): void {
  postRoomCommand({ kind: "room-tiebreaks", on });
}

export type StartCompetitiveResult =
  | { readonly ok: true }
  | {
      readonly ok: false;
      /**
       * `not-host`, `not-ready` (see `RoomState.competitive.canStart`), `unavailable` (no room worker, or the room did not
       * answer the reveal in time), or `room` (the seats' decks, as for any room: `result` says what stopped it, in the
       * words `startResultWords` gives).
       */
      readonly reason: "not-host" | "not-ready" | "unavailable";
    }
  | { readonly ok: false; readonly reason: "room"; readonly result: Exclude<RoomStartResult, { readonly ok: true }> };

/** How long the host waits for the room to answer a reveal. */
const REVEAL_TIMEOUT_MS = 10_000;

/** A reveal waiting for the room's answer: a second call shares it rather than replacing the listener. */
let revealing: Promise<Reveal | null> | null = null;

/** Both sealed scenarios and the room's competitive revision (`CompetitiveState.rev`) they were revealed at. */
interface Reveal {
  readonly sealed: SealedScenarios;
  readonly rev: number;
}

/** Asks the room for both sealed scenarios, once; the room answers the host's worker, which posts them here. */
function revealSealed(): Promise<Reveal | null> {
  revealing ??= askForSealed().finally(() => {
    revealing = null;
  });
  return revealing;
}

function askForSealed(): Promise<Reveal | null> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      setSealedListener(null);
      resolve(null);
    }, REVEAL_TIMEOUT_MS);
    setSealedListener(({ rev, ...sealed }) => {
      clearTimeout(timer);
      setSealedListener(null);
      resolve({ sealed, rev });
    });
    if (!postRoomCommand({ kind: "room-reveal" })) {
      clearTimeout(timer);
      setSealedListener(null);
      resolve(null);
    }
  });
}

/** What the host picks for a Competitive game besides the seats' decks. */
export interface CompetitiveStartOptions {
  readonly seed: number;
  /** The table agreed on expert leaders (Q13 A). */
  readonly expert?: boolean;
}

/**
 * Host only: starts the two-team game once both teams are ready (`RoomState.competitive.canStart`). The room checks the
 * team sizes and readiness again and hands this device both sealed scenarios, which only now leave the room. Each
 * seat's own deck then goes through the same path as any room (`startRoomGame`: fetched from the room, judged in a
 * worker, a refusal told to that seat's holder alone), plus the Competitive rule that a hero may not share a title with
 * its own team's leader (MC56 pp. 14, 16), and the decks become the two-team `SessionConfig`
 * (`live/competitive-start.ts`); every other seat proposes to this engine, as in a standard room.
 */
export async function startCompetitive(options: CompetitiveStartOptions): Promise<StartCompetitiveResult> {
  const competitive = state.competitive;
  if (state.role !== "host") return { ok: false, reason: "not-host" };
  if (!competitive?.canStart) return { ok: false, reason: "not-ready" };
  const revealed = await revealSealed();
  if (!revealed) return { ok: false, reason: "unavailable" };
  const { sealed } = revealed;
  // The reveal belongs to one revision of the teams, readiness and scenarios. If the room moved past it (a team took its
  // ready back, changed seats or sealed another scenario), these scenarios are not what the table agreed to start.
  const stale = (): boolean => {
    const now = state.competitive;
    // The teams, tie-breaks and seat order below come from the snapshot taken before the reveal, so the reveal must be
    // for that very revision: a newer one (a swap and a second ready while it was in flight) means start again.
    return !now?.canStart || now.rev !== revealed.rev || revealed.rev !== competitive.rev;
  };
  if (stale()) return { ok: false, reason: "not-ready" };
  // Seats play engine players in team order (registration first, `competitiveSeatOrder`); the proposal judge reads the teams.
  // Every seat is on a team by now (`canStart` says so); a seat with none gets no player rather than another seat's.
  const order = competitiveSeatOrder(state);
  const teams = { registration: competitive.teams.registration.seats, resistance: competitive.teams.resistance.seats };
  const begin = async (config: SessionConfig): Promise<boolean> => {
    const { roomHostFieldsOf } = await import("../live/room-host-fields.js");
    // The seats' decks were fetched and judged since the reveal: re-check before anything is built or launched.
    if (stale()) throw new Error("the teams or scenarios changed while the game was starting");
    // The decks were judged at `config.roomLobbyRev`; the room must still be at it.
    if (config.roomLobbyRev !== undefined && state.rev !== config.roomLobbyRev)
      throw new Error("the room changed while the game was starting");
    const built = buildCompetitiveConfig({
      setup: {
        seed: options.seed,
        ...(options.expert ? { expert: true } : {}),
        seats: order.map((seat, index) => {
          const facts = config.outsideFacts?.[index];
          return { seat, player: config.players[index]!, ...(facts ? { facts } : {}) };
        }),
      },
      sealed,
      teams,
      tieBreaks: competitive.tieBreaks,
      tableRules: tableRulesOn(state.settings?.tableRules),
    });
    if (!built) throw new Error("a sealed scenario does not read, or a team has no player for a seat");
    // The room judges guest proposals by this seat to player mapping, so the engine starts only once the room's own
    // lobby shows it (registration first, which is not always the lobby's seat order).
    const mapped = (now: RoomState): boolean =>
      now.seats.every(
        (s) => (s.player ?? undefined) === (order.includes(s.id) ? `p${order.indexOf(s.id) + 1}` : undefined),
      );
    let startRev = state.rev;
    if (!mapped(state)) {
      // Compare and swap on the revision the decks were judged at: the room applies the mapping only to that very lobby,
      // so on success its revision is exactly one higher, and anything else (a refusal, a higher revision) is another
      // change this start never judged. A deck summary is not proof that it is the deck that was judged.
      const judgedRev = state.rev;
      const refusals = state.refusal?.seq ?? 0;
      setLobby({
        ifRev: judgedRev,
        seats: state.seats.map((s) => ({
          id: s.id,
          label: s.label,
          ...(order.includes(s.id) ? { player: `p${order.indexOf(s.id) + 1}` } : {}),
        })),
        keep: false,
      });
      const settled = (now: RoomState): boolean =>
        (mapped(now) && now.rev === judgedRev + 1) ||
        now.rev > judgedRev + 1 ||
        (now.refusal !== null && now.refusal.seq > refusals && now.refusal.reason === "lobby-changed");
      if (!(await waitForRoomState(settled, MAPPING_TIMEOUT_MS)))
        throw new Error("the room did not accept the seat order");
      if (!mapped(state) || state.rev !== judgedRev + 1)
        throw new Error("the lobby changed while the game was starting");
      startRev = judgedRev + 1;
    }
    if (stale()) throw new Error("the teams or scenarios changed while the game was starting");
    return appSession().store.start({
      ...built,
      roomLobbyRev: startRev,
      watchable: true,
      ...(state.roomId ? { room: state.roomId } : {}),
      ...roomHostFieldsOf(state, "competitive"),
    });
  };
  const cards = currentCardsById();
  const competitiveBase: RoomGameBase = { scenarioId: "", difficulty: "standard", seed: options.seed };
  const result = await runRoomStart(competitiveBase, {
    ...roomStartDeps(begin, competitiveBase),
    seatIds: order,
    extraCheck: (decks) =>
      leaderClashRefusals({
        teams,
        heroes: new Map([...decks].map(([seat, deck]) => [seat, deck.hero] as const)),
        sealed,
        leaderName: (id) => {
          const villain = POOL_SCENARIOS.find((s) => s.id === id)?.villainCardId;
          return villain === undefined ? undefined : cards.get(villain as string)?.name;
        },
        card: (id) => cards.get(id),
      }),
  });
  return result.ok ? { ok: true } : { ok: false, reason: "room", result };
}
