/**
 * The host-side logic of a campaign room with its effects injected (docs/online-campaigns.md §4.2): binding a run to the
 * lobby, starting the composed issue, and sending the run to the room after a write. `platform/campaign-room.ts` wires
 * these to the real room, storage and engine; the tests wire them to fakes. No DOM, no imports of `platform/`.
 */
import type { LobbySeatSpec } from "@mc/sync-worker/room-protocol";
import type { SessionConfig } from "../engine/host.js";
import type { CampaignRecord } from "../engine/campaign-storage.js";
import type { Words } from "../view/room-lobby-model.js";
import {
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
}

export type HostCampaignResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly reason: "not-host" | "no-run" | "mods" | "lobby" };

export interface HostCampaignDeps {
  readonly room: () => CampaignRoomView;
  readonly load: (runId: string) => Promise<CampaignRecord | null>;
  readonly heroName: (identityCardId: string) => string;
  readonly issueName: (record: Pick<CampaignRecord, "campaignId">, nodeId: string) => string | undefined;
  /** The packs installed and loaded on this device. */
  readonly installed: () => readonly { readonly id: string; readonly version: string }[];
  readonly setLobby: (change: {
    readonly settings: {
      readonly campaign: LobbyCampaignSummary;
      readonly mods: readonly { readonly id: string; readonly version: string }[];
    };
    readonly seats: readonly LobbySeatSpec[];
    readonly keep: false;
  }) => void;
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

export async function hostCampaignRunWith(deps: HostCampaignDeps, runId: string): Promise<HostCampaignResult> {
  const before = deps.room();
  if (before.role !== "host") return { ok: false, reason: "not-host" };
  if (before.connection !== "connected") return { ok: false, reason: "lobby" };
  const record = await deps.load(runId);
  if (!record) return { ok: false, reason: "no-run" };
  const mods = campaignRoomMods(record);
  if (missingCampaignMods(mods, deps.installed()).length > 0) return { ok: false, reason: "mods" };
  const baseline = deps.room().refusalSeq;
  deps.setLobby({
    settings: {
      campaign: lobbyCampaignOf(record, {
        heroName: deps.heroName,
        issueName: (nodeId) => deps.issueName(record, nodeId),
      }),
      mods,
    },
    seats: campaignSeatsOf(record, deps.heroName),
    keep: false,
  });
  const bound = await deps.settled(
    (room) => room.boundRunId === runId || room.refusalSeq !== baseline,
    BIND_TIMEOUT_MS,
  );
  return bound && deps.room().boundRunId === runId ? { ok: true } : { ok: false, reason: "lobby" };
}

/** What `startCampaignIssue` answers; the Briefing shows `campaignStartWords` of a failure. */
export type CampaignIssueStart =
  | { readonly ok: true; readonly resumed: boolean }
  | { readonly ok: false; readonly reason: "superseded" }
  | { readonly ok: false; readonly reason: "lobby-changed" }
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
  readonly room: () => CampaignStartRoom & { readonly roomId: string | null; readonly rev: number };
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
  readonly start: (config: SessionConfig) => Promise<boolean>;
  /** The store's state after an open or start. */
  readonly storeState: () => {
    readonly status: string;
    readonly error?: string | null;
    readonly illegalDecks?: number;
  };
}

export async function startCampaignIssueWith(
  deps: CampaignIssueStartDeps,
  record: CampaignRecord,
  options: { readonly replaySeed?: number; readonly signal?: AbortSignal } = {},
): Promise<CampaignIssueStart> {
  const room = deps.room();
  const block = campaignStartBlock(record, room);
  if (block) {
    return block.reason === "unfilled"
      ? { ok: false, reason: "unfilled", seatIds: block.seatIds }
      : { ok: false, reason: block.reason };
  }
  const words = deps.ready();
  if (words) return { ok: false, reason: "not-ready", words };
  if (options.replaySeed === undefined) {
    // Only a game this very room already deals (a refresh of the host's tab) is picked up. A game of this issue from
    // anywhere else (an offline game, an older room) does not stream to this room, so it is retired and the issue deals anew.
    const games = await deps.attemptGames(record);
    const own = room.roomId === null ? undefined : games.find((game) => game.room === room.roomId);
    for (const game of games) if (game !== own) await deps.retire(game.id).catch(() => undefined);
    if (own) {
      if (!(await deps.resume(own.id, options.signal))) return { ok: false, reason: "superseded" };
      if (deps.storeState().status !== "failed") return { ok: true, resumed: true };
    }
  }
  const startRev = await deps.mapSeats(room.rev);
  if (startRev === null) return { ok: false, reason: "lobby-changed" };
  const composed = deps.launchConfig(record);
  const config = {
    ...(options.replaySeed === undefined ? composed : { ...composed, seed: options.replaySeed }),
    roomLobbyRev: startRev,
  };
  if (!(await deps.start(config))) return { ok: false, reason: "superseded" };
  const after = deps.storeState();
  if (after.status === "failed") {
    return {
      ok: false,
      reason: "start-failed",
      error: after.error ?? null,
      illegalDeck: (after.illegalDecks ?? 0) > 0,
    };
  }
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
    case "unfilled":
      return { key: "briefing.room.unfilled" };
    case "lobby-changed":
      return { key: "briefing.room.lobbyChanged" };
    case "not-ready":
      return result.words;
    case "start-failed":
      return { key: result.illegalDeck ? "briefing.error.illegalDeck" : "briefing.error.setup" };
    case "superseded":
      return null;
  }
}
