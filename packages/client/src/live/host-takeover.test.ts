import { describe, expect, test } from "vitest";
import type { Command, LegalActions } from "@mc/engine";
import type { RoomBuild, ServerMessage } from "@mc/sync-worker/room-protocol";
import { FIRST_TABLE } from "@mc/sync-worker/room-protocol";
import { MemoryGameStorage } from "../engine/game-storage.js";
import type { SessionConfig } from "../engine/host.js";
import { EngineSessionCore } from "../engine/session-core.js";
import { assessTakeover, installedMods, type TakeoverContext } from "./host-takeover.js";
import { headerOf } from "./live-publisher.js";
import { roomHostSave, type RoomHostFields } from "./room-continue.js";
import { GameMirror } from "./room-game-mirror.js";

const ROOM = "room00000001";
const GID = "gid-1";
const CONFIG: SessionConfig = {
  scenarioId: "rhino",
  difficulty: "standard",
  players: [{ starterDeckId: "core-spider-man-justice" }, { starterDeckId: "core-captain-marvel-leadership" }],
  seed: 2026,
  watchable: true,
  room: ROOM,
  roomPlayMode: "strict",
  roomUndo: "off",
  roomHandsHidden: true,
};
const FIELDS: RoomHostFields = { roomPlayMode: "strict", roomUndo: "off" };
const BUILD: RoomBuild = { appVersion: "1.6.0", contentVersion: "c1", rules: "r1" };
const ctx = (over: Partial<TakeoverContext> = {}): TakeoverContext => ({
  build: BUILD,
  roomBuild: BUILD,
  lobbyMods: [],
  roomId: ROOM,
  roomFields: FIELDS,
  save: { packs: [], now: () => 7_000, newId: () => "hosted-1" },
  ...over,
});

function anyLegalCommand(legal: LegalActions): Command {
  if (legal.kind === "choice") {
    const option = legal.choice.options[0]!;
    return {
      type: "resolveChoice",
      playerId: legal.choice.playerId,
      choiceId: legal.choice.choiceId,
      selectedOptionIds: [option.optionId],
    };
  }
  if (legal.kind !== "turn") throw new Error("nothing legal");
  return (legal.legal.find((a) => a.action.kind === "endTurn") ?? legal.legal[0]!).example;
}

async function mirrored(moves: number, config: SessionConfig = CONFIG, total?: number) {
  const host = new EngineSessionCore({ storage: new MemoryGameStorage() });
  const started = await host.start(config);
  let legal = started.snapshot.legal!;
  for (let i = 0; i < moves; i++) {
    const result = host.dispatch(anyLegalCommand(host.legalActions(legal.playerId)));
    if (!result.ok) throw new Error("refused");
    legal = result.snapshot.legal ?? legal;
  }
  const { game } = host.liveGame()!;
  const mirror = new GameMirror();
  mirror.apply({
    v: 1,
    ch: "game",
    kind: "log",
    table: FIRST_TABLE,
    header: headerOf(game),
    commands: [...game.commands],
    checksums: { ...game.checksums },
    ...(total !== undefined ? { total } : {}),
  } as ServerMessage);
  return { host, mirror, game };
}

/** A mirror of a log of `count` stand-in commands with checksums every 10 (the readiness checks never replay it). */
async function synthetic(
  count: number,
  extra: Partial<SessionConfig> = {},
  options: { readonly omit?: readonly string[]; readonly config?: SessionConfig } = {},
) {
  // The header comes from a real room config through `liveGameOf` (as production builds it), so the room's own fields
  // are stripped as they are there; `extra` (campaign ids and the like) rides in the header only.
  const { game: started } = await mirrored(1, options.config ?? CONFIG);
  const game = { ...started, config: { ...started.config, ...extra } };
  const checksums: Record<string, string> = { "0": "sum-0" };
  for (let at = 10; at <= count; at += 10) checksums[String(at)] = `sum-${at}`;
  for (const key of options.omit ?? []) delete checksums[key];
  const mirror = new GameMirror();
  mirror.apply({
    v: 1,
    ch: "game",
    kind: "log",
    table: FIRST_TABLE,
    header: headerOf(game),
    commands: Array.from({ length: count }, () => ({ type: "endTurn" })),
    checksums,
  } as ServerMessage);
  return { mirror, checksums };
}

describe("host takeover from the mirror", () => {
  test("an empty mirror, a log still arriving and a mirror behind the offer all wait", async () => {
    expect(assessTakeover(new GameMirror(), { gid: GID, epoch: 1, count: 0 }, ctx())).toEqual({
      kind: "wait",
      why: "no-game",
    });
    const part = await mirrored(3, CONFIG, 12);
    expect(assessTakeover(part.mirror, { gid: GID, epoch: 1, count: 12 }, ctx())).toEqual({
      kind: "wait",
      why: "catching-up",
    });
    const { mirror } = await mirrored(3);
    expect(assessTakeover(mirror, { gid: GID, epoch: 1, count: 5 }, ctx())).toEqual({ kind: "wait", why: "behind" });
  });

  test("a whole mirror is ready: the stamp is the offer's gid and epoch with the log's count and checkpoint sum", async () => {
    const { mirror, checksums } = await synthetic(12);
    const out = assessTakeover(mirror, { gid: GID, epoch: 3, count: 12 }, ctx());
    expect(out.kind).toBe("ready");
    if (out.kind !== "ready") return;
    expect(out.stamp).toEqual({ gid: GID, epoch: 3, count: 12, sum: checksums["10"] });
    expect(out.proof).toBeUndefined();
    expect(out.save.commands).toHaveLength(12);
  });

  test("a stale mirror of the same length and checkpoint but another epoch or gid does not claim the offer's epoch", async () => {
    // The room rewound and replaced the tail within a checkpoint interval: the old mirror still holds 12 commands and the
    // checkpoint at 10, which the new epoch's log shares, but its tail is not the room's.
    const { mirror } = await synthetic(12);
    const offer = { gid: GID, epoch: 2, count: 12 };
    const stale = { gid: GID, epoch: 1 };
    expect(assessTakeover(mirror, offer, ctx({ held: stale }))).toEqual({ kind: "wait", why: "catching-up" });
    expect(assessTakeover(mirror, offer, ctx({ held: { gid: "gid-0", epoch: 2 } }))).toEqual({
      kind: "wait",
      why: "catching-up",
    });
    expect(assessTakeover(mirror, offer, ctx({ held: { gid: GID, epoch: 0 } })).kind).toBe("wait");
    // Once the matching log is applied the same mirror claims, and the stamp is the mirror's own identity.
    const out = assessTakeover(mirror, offer, ctx({ held: { gid: GID, epoch: 2 } }));
    expect(out.kind === "ready" && out.stamp).toMatchObject({ gid: GID, epoch: 2, count: 12 });
  });

  test("a log longer than the room's carries the proof at the room's checkpoint", async () => {
    const { mirror } = await synthetic(12);
    const out = assessTakeover(mirror, { gid: GID, epoch: 1, count: 4, room: { count: 4, checkpoint: 0 } }, ctx());
    expect(out.kind === "ready" && out.proof).toEqual({ at: 0, sum: "sum-0" });
    const level = assessTakeover(mirror, { gid: GID, epoch: 1, count: 12, room: { count: 12, checkpoint: 10 } }, ctx());
    expect(level.kind === "ready" && level.proof).toBeUndefined();
  });

  test("another build or a missing lobby mod declines", async () => {
    const { mirror } = await mirrored(2);
    const offer = { gid: GID, epoch: 1, count: 2 };
    expect(assessTakeover(mirror, offer, ctx({ roomBuild: { ...BUILD, rules: "r2" } }))).toEqual({
      kind: "decline",
      why: "build",
    });
    expect(assessTakeover(mirror, offer, ctx({ lobbyMods: [{ id: "m", version: "1" }] }))).toEqual({
      kind: "decline",
      why: "mods",
    });
    expect(installedMods([{ id: "m", version: "1" }], { packs: [] })).toEqual([]);
  });

  test("a log with no checksum at its own checkpoint declines unverified", async () => {
    const { mirror } = await synthetic(12, {}, { omit: ["10"] });
    expect(assessTakeover(mirror, { gid: GID, epoch: 1, count: 12 }, ctx())).toEqual({
      kind: "decline",
      why: "unverified",
    });
  });

  test("a log with no checksum at the room's checkpoint declines unverified", async () => {
    const { mirror } = await synthetic(12);
    // The room's verified point (5) is not a checkpoint the log holds a sum for.
    const out = assessTakeover(mirror, { gid: GID, epoch: 1, count: 4, room: { count: 4, checkpoint: 5 } }, ctx());
    expect(out).toEqual({ kind: "decline", why: "unverified" });
  });

  test("a header that names no players declines unreadable", async () => {
    const { game } = await mirrored(1);
    const header = { ...headerOf(game), config: { ...game.config, players: [] } };
    const mirror = new GameMirror();
    mirror.apply({
      v: 1,
      ch: "game",
      kind: "log",
      table: FIRST_TABLE,
      header,
      commands: [...game.commands],
      checksums: { ...game.checksums },
    } as ServerMessage);
    expect(assessTakeover(mirror, { gid: GID, epoch: 1, count: 1 }, ctx())).toEqual({
      kind: "decline",
      why: "unreadable",
    });
  });

  test("a header pack this device lacks declines as mods, though the lobby names none", async () => {
    const { game } = await mirrored(1);
    const mirror = new GameMirror();
    mirror.apply({
      v: 1,
      ch: "game",
      kind: "log",
      table: FIRST_TABLE,
      header: { ...headerOf(game), packs: [{ id: "x", version: "1" }] },
      commands: [...game.commands],
      checksums: { ...game.checksums },
    } as ServerMessage);
    expect(assessTakeover(mirror, { gid: GID, epoch: 1, count: 1 }, ctx({ lobbyMods: [] }))).toEqual({
      kind: "decline",
      why: "mods",
    });
  });

  test("a game that is over declines", async () => {
    const { mirror } = await mirrored(2);
    mirror.apply({ v: 1, ch: "game", kind: "end", table: FIRST_TABLE, outcome: { kind: "won" } } as ServerMessage);
    expect(assessTakeover(mirror, { gid: GID, epoch: 1, count: 2 }, ctx())).toEqual({
      kind: "decline",
      why: "ended",
    });
  });
});

describe("roomHostSave", () => {
  test("keeps the campaign ids and restores every room field from roomFields, not from the header", async () => {
    const campaign = { campaignId: "camp-1", nodeId: "node-2" } as unknown as NonNullable<SessionConfig["campaign"]>;
    // The old host's Competitive room: its own teams, seat and Cheats, all of which the live header drops.
    const config: SessionConfig = {
      ...CONFIG,
      roomCheats: true,
      roomTeams: { p1: "registration", p2: "resistance" },
      localSeats: ["p1"],
    };
    const { mirror } = await synthetic(3, { campaign }, { config });
    const salvage = mirror.salvage()!;
    const sent = JSON.stringify(salvage.header);
    for (const key of ["roomCheats", "roomTeams", "localSeats", "roomPlayMode", "roomUndo", "room"]) {
      expect(sent).not.toContain(`"${key}"`);
    }
    // The successor's own seat is p2, and its lobby says Competitive: no Undo, no Cheats.
    const fields: RoomHostFields = {
      roomPlayMode: "strict",
      roomTeams: { p1: "registration", p2: "resistance" },
      localSeats: ["p2"],
    };
    const save = roomHostSave(salvage, ROOM, ctx().save, fields);
    expect(save.ok).toBe(true);
    if (!save.ok) return;
    expect(save.meta.config).toMatchObject({
      room: ROOM,
      roomPlayMode: "strict",
      roomTeams: { p1: "registration", p2: "resistance" },
      localSeats: ["p2"],
      roomHandsHidden: true,
      watchable: true,
    });
    expect(save.meta.config.roomCheats).toBeUndefined();
    expect(save.meta.config.roomUndo).toBeUndefined();
    expect(save.meta.campaignId).toBe("camp-1");
    expect(save.meta.campaignNodeId).toBe("node-2");
    expect(save.meta.continuedFromRoom).toBeUndefined();
    expect(save.meta.commandCount).toBe(3);
  });

  test("a standard room's Undo and Cheats come from roomFields too", async () => {
    const { mirror } = await synthetic(3);
    const save = roomHostSave(mirror.salvage()!, ROOM, ctx().save, {
      roomPlayMode: "relaxed" as never,
      roomUndo: "host" as never,
      roomCheats: true,
    });
    if (!save.ok) throw new Error("not ok");
    expect(save.meta.config).toMatchObject({ roomPlayMode: "relaxed", roomUndo: "host", roomCheats: true });
  });

  test("resumes to the same state as the host's", async () => {
    const { host, mirror } = await mirrored(6);
    const save = roomHostSave(mirror.salvage()!, ROOM, ctx().save, FIELDS);
    if (!save.ok) throw new Error("not ok");
    const storage = new MemoryGameStorage();
    await storage.importGame(save.meta, save.initialState, save.commands);
    const successor = new EngineSessionCore({ storage });
    await successor.resume(save.meta.id);
    expect(successor.liveChecksum()).toBe(host.liveChecksum());
    expect(successor.liveGame()).not.toBeNull();
  });

  test("a missing pack gives missingPacks", async () => {
    const { mirror } = await mirrored(1);
    const salvage = mirror.salvage()!;
    const header = { ...(salvage.header as object), packs: [{ id: "x", version: "1" }] };
    expect(roomHostSave({ ...salvage, header }, ROOM, ctx().save, FIELDS)).toEqual({
      ok: false,
      reason: "missingPacks",
    });
    expect(assessTakeover(mirror, { gid: GID, epoch: 1, count: 1 }, ctx({ lobbyMods: [] })).kind).toBe("ready");
  });
});
