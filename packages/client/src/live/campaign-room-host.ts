/**
 * The host-side logic of a campaign room with its effects injected (docs/online-campaigns.md §4.2): binding a run to the
 * lobby, starting the composed issue, and sending the run to the room after a write. `platform/campaign-room.ts` wires
 * these to the real room, storage and engine; the tests wire them to fakes. No DOM, no imports of `platform/`.
 */
import type { LobbyMode, LobbySeatSpec } from "@mc/sync-worker/room-protocol";
import type { SessionConfig } from "../engine/host.js";
import { isCloudRunCopy, type CampaignRecord } from "../engine/campaign-storage.js";
import type { Words } from "../view/room-lobby-model.js";
import type { RoomAdmission } from "./campaign-admission.js";
import {
  campaignModsRefused,
  campaignRoomMods,
  campaignSeatsOf,
  campaignStartBlock,
  lobbyCampaignOf,
  type CampaignStartBlock,
  type CampaignStartRoom,
  type LobbyCampaignSummary,
} from "./campaign-room.js";

/** The room, as far as binding and starting read it. */
export interface CampaignRoomView extends CampaignStartRoom {
  readonly connection: string;
  /** The room's newest refusal (`RoomState.refusal.seq`), to tell a refused change from one not yet answered. */
  readonly refusalSeq: number | null;
  /** The room's id and lobby revision. */
  readonly roomId: string | null;
  readonly rev: number;
  /** The run the room's settings name now. */
  readonly boundRunId: string | null;
  /** The campaign summary and the allowed mods the room's settings show now. */
  readonly campaign: LobbyCampaignSummary | null;
  readonly mods: readonly { readonly id: string; readonly version: string }[];
  /** The room's mode: a run is played in a standard room, so binding one from another mode changes it. */
  readonly mode: LobbyMode;
}

export type HostCampaignResult =
  | { readonly ok: true }
  /** A newer pick took over while this one loaded: nothing was changed and nothing should be shown. */
  | { readonly ok: false; readonly reason: "superseded" }
  | { readonly ok: false; readonly reason: "not-host" | "no-run" | "mods" | "server-mods" | "lobby" | "cloud-run" };

/** What a lobby change for a run carries (`LobbySettingsPatch` and the seat list), each part only when it differs. */
export interface CampaignLobbyChange {
  readonly settings?: {
    readonly campaign?: LobbyCampaignSummary;
    readonly mods?: readonly { readonly id: string; readonly version: string }[];
    readonly mode?: "standard";
  };
  readonly seats?: readonly LobbySeatSpec[];
}

export interface CampaignLobbyNames {
  readonly heroName: (identityCardId: string) => string;
  readonly issueName: (record: Pick<CampaignRecord, "campaignId">, nodeId: string) => string | undefined;
  readonly choiceLabel: string;
  /** The bound run's result waiting to be recorded (issue #1568), or null; absent means none. */
  readonly toRecord?: (runId: string) => "win" | "loss" | null;
}

/**
 * What the room's lobby must change to show `record`: its summary, its heroes as the seats and its mods, each only where
 * it differs from `room`; null when the lobby already shows the run as it is.
 */
export function campaignLobbyChange(
  record: CampaignRecord,
  room: Pick<CampaignRoomView, "campaign" | "mods" | "modsAllowed" | "seats" | "mode">,
  names: CampaignLobbyNames,
): CampaignLobbyChange | null {
  const summary = lobbyCampaignOf(record, {
    heroName: names.heroName,
    issueName: (nodeId) => names.issueName(record, nodeId),
    choiceLabel: names.choiceLabel,
    ...(names.toRecord ? { toRecord: names.toRecord } : {}),
  });
  // The room turns the whole change down over a mod its server doesn't allow, and the rest of it is still to be shown.
  // The issue doesn't start with one (`campaignStartBlock`).
  const refused = campaignModsRefused(record, room);
  const mods = campaignRoomMods(record).filter(({ id }) => !refused.includes(id));
  const seats = campaignSeatsOf(record, names.heroName);
  const sameSeats =
    room.seats.length === seats.length &&
    seats.every((seat, index) => room.seats[index]!.id === seat.id && room.seats[index]!.label === seat.label);
  const settings = {
    ...(JSON.stringify(room.campaign) === JSON.stringify(summary) ? {} : { campaign: summary }),
    ...(JSON.stringify(room.mods) === JSON.stringify(mods) ? {} : { mods }),
    // The room refuses a run while it is Epic or Competitive (#1651).
    ...(room.mode === "standard" ? {} : { mode: "standard" as const }),
  };
  const hasSettings = Object.keys(settings).length > 0;
  if (!hasSettings && sameSeats) return null;
  return { ...(hasSettings ? { settings } : {}), ...(sameSeats ? {} : { seats }) };
}

export interface HostCampaignDeps extends CampaignLobbyNames {
  readonly room: () => CampaignRoomView;
  readonly load: (runId: string) => Promise<CampaignRecord | null>;
  /** The packs installed and loaded on this device. */
  readonly installed: () => readonly { readonly id: string; readonly version: string }[];
  /** Whether this build can host the run now: active and readable (what the run picker's `canHost` says). */
  readonly hostable: (record: CampaignRecord) => boolean;
  readonly setLobby: (change: CampaignLobbyChange & { readonly ifRev: number; readonly keep: false }) => void;
  /** Resolves true once `done` holds of the room's state, false after `ms`. */
  readonly settled: (done: (room: CampaignRoomView) => boolean, ms: number) => Promise<boolean>;
}

/** How long the room has to answer a lobby change before the bind is called failed. */
export const BIND_TIMEOUT_MS = 4000;

/**
 * The run a room is bound to as its host sees it. A room that ended or never came up binds nothing, so the Aftermath goes
 * on to the next opener and the Briefing starts offline; a reconnecting room stays bound (its Open waits for the socket).
 */
export function boundCampaignRunOf(room: {
  readonly role: string;
  readonly connection: string;
  readonly settings: { readonly campaign?: { readonly runId: string } } | null;
}): string | null {
  if (room.role !== "host" || room.connection === "ended" || room.connection === "idle") return null;
  return room.settings?.campaign?.runId ?? null;
}

/** The mods of `needed` this device has no loaded copy of, at that version. */
export function missingCampaignMods(
  needed: readonly { readonly id: string; readonly version: string }[],
  installed: readonly { readonly id: string; readonly version: string }[],
): { id: string; version: string }[] {
  return needed.filter((mod) => !installed.some((have) => have.id === mod.id && have.version === mod.version));
}

/** The newest pick; an older one that is still loading was superseded and changes nothing. */
let pickSeq = 0;

export async function hostCampaignRunWith(deps: HostCampaignDeps, runId: string): Promise<HostCampaignResult> {
  const token = ++pickSeq;
  const before = deps.room();
  if (before.role !== "host") return { ok: false, reason: "not-host" };
  if (before.connection !== "connected") return { ok: false, reason: "lobby" };
  const roomId = before.roomId;
  // Checked after every wait. Only a newer pick supersedes this one (nothing to show); a room that dropped, was handed
  // over or was replaced is a failure of this pick's own.
  const newer = (): boolean => token !== pickSeq;
  const current = (): CampaignRoomView | null => {
    const room = deps.room();
    return room.role === "host" && room.connection === "connected" && room.roomId === roomId ? room : null;
  };
  const record = await deps.load(runId);
  if (newer()) return { ok: false, reason: "superseded" };
  if (!current()) return { ok: false, reason: "lobby" };
  // An incompatible copy (another log schema or definition version) is not a run this build can play: the picker never
  // offers it, and this is the backstop for a caller that does (it reads as no run to host).
  if (!record || !deps.hostable(record)) return { ok: false, reason: "no-run" };
  // A copy sync kept against the player's own run in the cloud is not hosted: promoting it would overwrite that run.
  if (isCloudRunCopy(record)) return { ok: false, reason: "cloud-run" };
  if (missingCampaignMods(campaignRoomMods(record), deps.installed()).length > 0) return { ok: false, reason: "mods" };
  const room = current()!;
  // The server's owner does not let rooms use one of them (#1454): the room would turn the run down.
  if (campaignModsRefused(record, room).length > 0) return { ok: false, reason: "server-mods" };
  const change = campaignLobbyChange(record, room, deps);
  // The lobby already shows this run as it is.
  if (!change) return { ok: true };
  const baseline = room.refusalSeq;
  const rev = room.rev;
  deps.setLobby({ ...change, ifRev: rev, keep: false });
  // The run is bound already and only the result waiting to be recorded differs (issue #1568). A room server older than
  // that field drops it, so no new revision would come and the wait would time out on a run that is bound.
  if (room.boundRunId === runId && onlyToRecordDiffers(room, change)) return { ok: true };
  const answered = await deps.settled(
    (now) => now.roomId === roomId && ((now.boundRunId === runId && now.rev > rev) || now.refusalSeq !== baseline),
    BIND_TIMEOUT_MS,
  );
  if (newer()) return { ok: false, reason: "superseded" };
  const after = current();
  if (!after) return { ok: false, reason: "lobby" };
  return answered && after.boundRunId === runId ? { ok: true } : { ok: false, reason: "lobby" };
}

/** Whether `change` only sets the room's campaign summary, and differs from it in `toRecord` alone. */
function onlyToRecordDiffers(room: Pick<CampaignRoomView, "campaign">, change: CampaignLobbyChange): boolean {
  const next = change.settings?.campaign;
  if (change.seats || change.settings?.mods || !next || !room.campaign) return false;
  const { toRecord: _now, ...now } = room.campaign;
  const { toRecord: _next, ...rest } = next;
  return JSON.stringify(now) === JSON.stringify(rest);
}

/** What `startCampaignIssue` answers; the Briefing shows `campaignStartWords` of a failure. */
export type CampaignIssueStart =
  | { readonly ok: true; readonly resumed: boolean }
  | { readonly ok: false; readonly reason: "superseded" }
  | { readonly ok: false; readonly reason: "lobby-changed" }
  /** The room did not confirm the game in time (or its id could not be told): nothing was retired; Open again. */
  | { readonly ok: false; readonly reason: "not-confirmed" }
  | { readonly ok: false; readonly reason: Exclude<CampaignStartBlock["reason"], "unfilled"> }
  | { readonly ok: false; readonly reason: "unfilled"; readonly seatIds: readonly string[] }
  /** The room itself is not ready (not connected, a holder away, a build mismatch, ...): `words` say why. */
  | { readonly ok: false; readonly reason: "not-ready"; readonly words: Words }
  | {
      readonly ok: false;
      readonly reason: "start-failed";
      readonly error: string | null;
      readonly illegalDeck: boolean;
    };

export interface CampaignIssueStartDeps {
  readonly room: () => CampaignStartRoom & {
    readonly roomId: string | null;
    readonly rev: number;
    /** The run the room's settings name now; a start is superseded if it changes while it waits. */
    readonly boundRunId?: string | null;
  };
  /** Why the room cannot start a game yet (the lobby's own Start check), or null. */
  readonly ready: () => Words | null;
  /** Writes the seat to player mapping at the lobby revision and answers the revision to start at; null: it moved on. */
  readonly mapSeats: (rev: number) => Promise<number | null>;
  readonly launchConfig: (record: CampaignRecord) => SessionConfig;
  /** The games of this issue still in progress on this device (`activeAttemptGamesOf`), with the room each was played in. */
  readonly attemptGames: (
    record: CampaignRecord,
  ) => Promise<readonly { readonly id: string; readonly room: string | null }[]>;
  /** Retires a game, so it no longer lingers in the title's list. */
  readonly retire: (gameId: string) => Promise<void>;
  /** Picks that game up; false: a newer open took the session first. */
  readonly resume: (gameId: string, signal?: AbortSignal) => Promise<boolean>;
  /** The room's `startGame`; false: a newer open took the session first. */
  readonly start: (config: SessionConfig, signal?: AbortSignal) => Promise<boolean>;
  /**
   * Called before a resume or `start` with the id of the room the start was made in: remembers the room's newest refusal
   * and answers how to wait for the Worker to admit the game with that admission id (`gidOfGame`): accepted (the room
   * shows it now or soon), refused (definitively, for this game), timeout, aborted (the room is not that room). `start`
   * and `resume` resolve on the local game alone, so only this says the room took the game.
   */
  readonly watchAdmission: (
    roomId: string | null,
  ) => (
    gid: string | null,
    signal?: AbortSignal,
    options?: { readonly ignoreRefusals?: true },
  ) => Promise<RoomAdmission>;
  /** The admission id the game with this save id derives (`gidOfGame(id, createdAt)`); null when it has no save. */
  readonly gidOf: (gameId: string) => Promise<string | null>;
  /**
   * Called before a resume: answers whether, since, the game's publisher has said the room does not hold it and so can
   * never admit it (the live worker's definitive `room-game-not-admitted`). Absent: never.
   */
  readonly watchNotAdmitted?: () => (gid: string) => boolean;
  /** The store's state after an open or start. */
  readonly storeState: () => {
    readonly status: string;
    /** The save the store has open (the new game after a start). */
    readonly gameId?: string | null;
    /** The admission id the game just started streams under (`gidOfGame` of the publisher's own key), saved or not. */
    readonly liveGid?: string | null;
    readonly error?: string | null;
    readonly illegalDecks?: number;
  };
}

export async function startCampaignIssueWith(
  deps: CampaignIssueStartDeps,
  record: CampaignRecord,
  options: { readonly replaySeed?: number; readonly signal?: AbortSignal } = {},
): Promise<CampaignIssueStart> {
  const superseded = { ok: false, reason: "superseded" } as const;
  // The room and the run it is bound to, captured before anything is awaited: every wait below can outlive a room switch
  // (the host left for another room, or the lobby now names another run), and the game this start deals belongs to these.
  const room = deps.room();
  const roomId = room.roomId;
  const boundRunId = room.boundRunId ?? null;
  // The visit ended or the room moved: nothing more is mapped, retired or started on its behalf.
  const moved = (): boolean => {
    if (options.signal?.aborted === true) return true;
    const now = deps.room();
    return now.roomId !== roomId || (now.boundRunId ?? null) !== boundRunId;
  };
  const dropGame = async (gameId: string | null): Promise<void> => {
    if (gameId !== null) await deps.retire(gameId).catch(() => undefined);
  };
  const block = campaignStartBlock(record, room);
  if (block) {
    return block.reason === "unfilled"
      ? { ok: false, reason: "unfilled", seatIds: block.seatIds }
      : { ok: false, reason: block.reason };
  }
  const words = deps.ready();
  if (words) return { ok: false, reason: "not-ready", words };
  // Games of this issue that the replacement stands in for, retired only once it is exactly admitted: a failed,
  // refused, superseded or unconfirmed start must leave the player's game where it was (after a host reload `own` can be
  // the only saved copy of a game the Worker already holds).
  let others: readonly { readonly id: string }[] = [];
  const retireOthers = async (): Promise<void> => {
    for (const game of others) await deps.retire(game.id).catch(() => undefined);
  };
  if (options.replaySeed === undefined) {
    // Only a game this very room already deals (a refresh of the host's tab) is picked up. A game of this issue from
    // anywhere else (an offline game, an older room) does not stream to this room, so the issue deals anew.
    const games = await deps.attemptGames(record);
    if (moved()) return superseded;
    const own = roomId === null ? undefined : games.find((game) => game.room === roomId);
    others = games.filter((game) => game !== own);
    if (own) {
      const admission = deps.watchAdmission(roomId);
      const notAdmitted = deps.watchNotAdmitted?.();
      if (!(await deps.resume(own.id, options.signal))) return superseded;
      if (moved()) return superseded;
      if (deps.storeState().status !== "failed") {
        // A game an earlier refused or unconfirmed start left is this room's own too: it is picked up only once the room
        // shows its admission id (the publisher sends the start again on resume). A timeout proves nothing (a slow
        // socket, or a Worker that took the game and whose answer has not come), and neither does a refusal (a resume
        // sends no start, so it is about something else): the save stays and the next Open or a reconnect finds the room
        // showing it. Only the game's publisher saying it gave up (the room, welcomed, does not hold it and a resume may not
        // install it) is definitive: then the issue deals anew and `own` is retired only once that start is admitted. An
        // empty room is that case too, so a reload into a room that never heard the game deals anew on its first Open.
        const gid = await deps.gidOf(own.id);
        if (gid === null) return { ok: false, reason: "not-confirmed" };
        const admitted = await admission(gid, options.signal, { ignoreRefusals: true });
        if (moved() || admitted === "aborted") return superseded;
        if (admitted === "accepted") {
          await retireOthers();
          return { ok: true, resumed: true };
        }
        if (notAdmitted?.(gid) !== true) return { ok: false, reason: "not-confirmed" };
        others = [own, ...others];
      }
    }
  }
  const startRev = await deps.mapSeats(deps.room().rev);
  if (moved()) return superseded;
  if (startRev === null) return { ok: false, reason: "lobby-changed" };
  const composed = deps.launchConfig(record);
  const config = {
    ...(options.replaySeed === undefined ? composed : { ...composed, seed: options.replaySeed }),
    roomLobbyRev: startRev,
  };
  const startAdmission = deps.watchAdmission(roomId);
  if (!(await deps.start(config, options.signal))) return superseded;
  const after = deps.storeState();
  if (after.status === "failed") {
    return {
      ok: false,
      reason: "start-failed",
      error: after.error ?? null,
      illegalDeck: (after.illegalDecks ?? 0) > 0,
    };
  }
  if (moved()) return superseded;
  // The local start is not the room's: the Worker can still refuse it, and then the older games stay where they were.
  const gameId = after.gameId ?? null;
  // The id this very game streams under, from the publisher's own key (the save's id, or the engine's nonce when the save
  // failed). Absent only when the game is not streamed at all, which nothing can admit.
  const expected = after.liveGid ?? null;
  const admitted = await startAdmission(expected, options.signal);
  if (moved() || admitted === "aborted") return superseded;
  if (admitted === "refused") {
    // Refused: the game is no room game and must not be picked up as one; the next Open deals anew.
    await dropGame(gameId);
    return { ok: false, reason: "lobby-changed" };
  }
  // Unconfirmed: kept, for the next Open to find the room showing it, or to retire it.
  if (admitted === "timeout") return { ok: false, reason: "not-confirmed" };
  // An unsaved game cannot be resumed after a reload: it never stands in for an older saved copy, which a later Open can
  // still pick up.
  if (gameId !== null) await retireOthers();
  return { ok: true, resumed: false };
}

/** The words a failed start shows on the Briefing (null for a superseded open, which shows nothing). */
export function campaignStartWords(result: Exclude<CampaignIssueStart, { ok: true }>): Words | null {
  switch (result.reason) {
    case "not-host":
      return { key: "briefing.room.notHost" };
    case "no-issue":
      return { key: "briefing.room.noIssue" };
    case "seats-changed":
      return { key: "briefing.room.seatsChanged" };
    case "server-mods":
      return { key: "room.campaign.fail.server-mods" };
    case "unfilled":
      return { key: "briefing.room.unfilled" };
    case "lobby-changed":
      return { key: "briefing.room.lobbyChanged" };
    case "not-confirmed":
      return { key: "briefing.room.notConfirmed" };
    case "not-ready":
      return result.words;
    case "start-failed":
      return { key: result.illegalDeck ? "briefing.error.illegalDeck" : "briefing.error.setup" };
    case "superseded":
      return null;
  }
}

/**
 * Keeps the room's lobby showing the newest run the host has: after each write, after each lobby change and after each
 * reconnect, it compares the run with what the room shows and sends the difference (`campaignLobbyChange`). A send is
 * guarded by the lobby revision it was worked out against (`ifRev`) and by the room it was bound to, and is tried once per
 * revision, so a refusal never loops; a reconnect tries again, because a message sent while the socket was down is lost.
 */
export function createLobbyReconciler(deps: {
  readonly room: () => CampaignRoomView;
  /** The newest run published for this room, if any. */
  readonly latest: () => CampaignRecord | null;
  readonly names: CampaignLobbyNames;
  readonly setLobby: (change: CampaignLobbyChange & { readonly ifRev: number; readonly keep: false }) => void;
}): { reconcile(): void; reset(): void } {
  let attempted: string | null = null;
  return {
    reconcile() {
      const record = deps.latest();
      const room = deps.room();
      if (!record || room.role !== "host" || room.connection !== "connected" || room.boundRunId !== record.id) return;
      const change = campaignLobbyChange(record, room, deps.names);
      if (!change) {
        attempted = null;
        return;
      }
      // The mods rule can change without a new revision, and with it which mods are sent.
      const key = `${room.roomId}:${room.rev}:${JSON.stringify(change.settings?.mods)}`;
      if (attempted === key) return;
      attempted = key;
      deps.setLobby({ ...change, ifRev: room.rev, keep: false });
    },
    /** The socket came back (or another room): a send that was in flight is lost, so the next reconcile sends again. */
    reset() {
      attempted = null;
    },
  };
}
