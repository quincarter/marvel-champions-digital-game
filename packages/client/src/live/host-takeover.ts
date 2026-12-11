/**
 * A seat holder becomes the room's host from its own mirror (docs/host-migration.md 2.7 to 2.9, piece P6): is the mirror
 * whole, is this the room's build, are the lobby's mods installed, and what does the claim say (the `LogStamp` and, when
 * the log is longer than the room's, the proof at the room's checkpoint). It builds the game the successor resumes with
 * (`roomHostSave`), which the controller then runs through the host reload path (`requireAdmittedRoom`, `adoptGid`).
 * Pure: it sends and writes nothing, and it is only imported by online code.
 */
import type { HostLogProof, HostLogStamp, LobbyMod, RoomBuild } from "@mc/sync-worker/room-protocol";
import { checkpointOf, type LogStamp } from "./log-stamp.js";
import { sameBuild } from "./room-model.js";
import { roomHostSave, type RoomGameSave, type RoomGameSaveDeps, type RoomHostFields } from "./room-continue.js";
import type { GameMirror } from "./room-game-mirror.js";

/** What a `host-offer` says: the room's table, as it stands (`gid`, `epoch`, `count`), and in collect mode its verified point. */
export interface TakeoverOffer {
  readonly gid: string;
  readonly epoch: number;
  readonly count: number;
  readonly room?: { readonly count: number; readonly checkpoint: number };
}

export interface TakeoverContext {
  /** This device's build. */
  readonly build: RoomBuild | undefined;
  /** The room's build (`settings`, the departed host's), or undefined when the room names none. */
  readonly roomBuild: RoomBuild | undefined;
  /** The lobby's mods (`settings.mods`). */
  readonly lobbyMods: readonly LobbyMod[];
  readonly roomId: string;
  /** The lobby's play mode, Undo and Cheats settings (and a Competitive room's teams and this device's seats): the live header does not carry them, so the successor restores them. */
  readonly roomFields: RoomHostFields;
  readonly save: RoomGameSaveDeps;
  /**
   * The identity of the log the mirror actually applied (the `gid` of the table it follows and the epoch of the last
   * `log` or `rewind` it took). When given, an offer for another gid or epoch is not claimable from this mirror yet:
   * the mirror may hold the same count and checkpoint as the offered log with a different tail (a delayed rewind or
   * replacement log), so the claim waits until the matching log has been applied.
   */
  readonly held?: { readonly gid: string | undefined; readonly epoch: number };
}

/** Why a candidate must wait (it may still become ready) or decline (it cannot host this game). */
export type TakeoverWait = "no-game" | "catching-up" | "behind";
export type TakeoverDecline = "ended" | "build" | "mods" | "unreadable" | "unverified";

export type Takeover =
  | { readonly kind: "wait"; readonly why: TakeoverWait }
  | { readonly kind: "decline"; readonly why: TakeoverDecline }
  | {
      readonly kind: "ready";
      /** The claim's `stamp`, `proof` (only when past the room's checkpoint) and `mods`. */
      readonly stamp: HostLogStamp;
      readonly proof?: HostLogProof;
      readonly mods: readonly LobbyMod[];
      /** The game to import locally before the claim's `host-token` arrives; its `meta.config.room` is the room. */
      readonly save: Extract<RoomGameSave, { ok: true }>;
    };

/**
 * The lobby mods this device has installed (id and version): every lobby mod must be present for the claim to stand
 * (2.7). The room cannot read packs, so an honest client checks first.
 */
export function installedMods(lobbyMods: readonly LobbyMod[], deps: Pick<RoomGameSaveDeps, "packs">): LobbyMod[] {
  return lobbyMods.filter((mod) => deps.packs.some((pack) => pack.id === mod.id && pack.version === mod.version));
}

/** Where the mirror's log stands, as a claim states it: `gid` and `epoch` from the offer, the rest from the log held. */
export function stampOfMirror(
  mirror: GameMirror,
  gid: string,
  epoch: number,
  every?: number,
): { stamp: LogStamp; checksums: Readonly<Record<string, string>> } | null {
  const log = mirror.snapshot()[0];
  if (!log || log.ch !== "game" || log.kind !== "log") return null;
  const count = mirror.count;
  const sum = log.checksums[String(checkpointOf(count, every))];
  if (sum === undefined) return null;
  return { stamp: { gid, epoch, count, sum }, checksums: log.checksums };
}

/**
 * Whether the applied mirror is of the offered game and epoch. The epoch is the mirror's own (the last `log` or `rewind`
 * it applied; 0 from a room that sends none). The gid is the room's word for the table (the log carries none): when
 * the room's table state has not named one yet it cannot contradict the offer, so only a different gid refuses.
 */
export function holdsOffered(held: { gid: string | undefined; epoch: number }, offer: TakeoverOffer): boolean {
  return (held.gid === undefined || held.gid === offer.gid) && held.epoch === offer.epoch;
}

/** Whether, and how, this device can claim the offer's slot from its mirror. */
export function assessTakeover(mirror: GameMirror, offer: TakeoverOffer, ctx: TakeoverContext): Takeover {
  if (!mirror.has) return { kind: "wait", why: "no-game" };
  const [log, end] = mirror.snapshot();
  // A multi-part `log` still arriving: the room is streaming the rest, so the claim waits for it (2.8 point 2).
  if (log?.ch === "game" && log.kind === "log" && log.total !== undefined) return { kind: "wait", why: "catching-up" };
  if (ctx.held && !holdsOffered(ctx.held, offer)) return { kind: "wait", why: "catching-up" };
  if (mirror.count < offer.count) return { kind: "wait", why: "behind" };
  if (end) return { kind: "decline", why: "ended" };
  if (!sameBuild(ctx.build, ctx.roomBuild)) return { kind: "decline", why: "build" };
  const mods = installedMods(ctx.lobbyMods, ctx.save);
  if (mods.length < ctx.lobbyMods.length) return { kind: "decline", why: "mods" };
  // The stamp names the mirror's own identity: it equals the offer's here (checked above), never copied blind from it.
  const held = stampOfMirror(mirror, offer.gid, ctx.held?.epoch ?? offer.epoch);
  const salvage = mirror.salvage();
  if (!held || !salvage) return { kind: "decline", why: "unverified" };
  // The packs the game names are checked by rebuilding it (`missingPacks`), the same refusal as a missing lobby mod.
  const save = roomHostSave(salvage, ctx.roomId, ctx.save, ctx.roomFields);
  if (!save.ok) return { kind: "decline", why: save.reason === "missingPacks" ? "mods" : "unreadable" };
  // Longer than the room's verified point (collect mode): prove the prefix at the room's checkpoint.
  let proof: HostLogProof | undefined;
  const room = offer.room;
  if (room && checkpointOf(held.stamp.count) > room.checkpoint) {
    const sum = held.checksums[String(room.checkpoint)];
    if (sum === undefined) return { kind: "decline", why: "unverified" };
    proof = { at: room.checkpoint, sum };
  }
  return { kind: "ready", stamp: held.stamp, ...(proof ? { proof } : {}), mods, save };
}
