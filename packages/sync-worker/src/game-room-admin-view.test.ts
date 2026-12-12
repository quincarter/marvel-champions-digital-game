import { describe, expect, it } from "vitest";
import { GameRoomLogic, sha256Hex, type RoomSocket } from "./game-room.js";
import type { Participant } from "./room-protocol.js";
import { MemoryStorage } from "./test-support.js";

const TOKEN = "T".repeat(32);
const BUILD = { appVersion: "1.2.3", contentVersion: "c9" };
const LIMITS = { maxParticipants: 25, maxMessageBytes: 64 * 1024, maxLogBytes: 8 * 1024 * 1024 };

class FakeSocket implements RoomSocket {
  attachment: Participant | null = null;
  send() {}
  close() {}
  getParticipant() {
    return this.attachment;
  }
  setParticipant(p: Participant) {
    this.attachment = p;
  }
  clearParticipant() {
    this.attachment = null;
  }
}

async function setUp() {
  const storage = new MemoryStorage();
  const room = new GameRoomLogic(storage, LIMITS, () => 1_000);
  await room.create(await sha256Hex(TOKEN), 1_000, { code: "K7M2PQ", roomId: "AAAAAAAAAAAA" });
  const socket = new FakeSocket();
  const send = (message: object) => room.message(socket, JSON.stringify({ v: 1, ...message }));
  await send({ ch: "room", kind: "hello", caps: ["watch", "tables"], build: BUILD, token: TOKEN, name: "Hosty" });
  const pick = async (scenarioId: string, scenario: string) => {
    await send({
      ch: "room",
      kind: "table-plan",
      plan: { scenarioId, modularSetIds: [], difficulty: "standard" },
    });
    await send({ ch: "room", kind: "host-activity", step: "starting", scenario });
  };
  const start = (header: unknown) => send({ ch: "game", kind: "start", table: "t1", header });
  const end = () => send({ ch: "game", kind: "end", table: "t1", outcome: {} });
  return {
    room,
    hostId: socket.attachment!.id,
    send,
    pick,
    start,
    end,
    restarted: () => new GameRoomLogic(storage, LIMITS, () => 1_000),
  };
}

describe("the scenario a room's owner sees", () => {
  it("is what the host picked, then what is being played", async () => {
    const { room, pick, start } = await setUp();
    expect((await room.adminView())?.scenarioId).toBeUndefined();
    await pick("rhino", "Rhino");
    expect(await room.adminView()).toMatchObject({ state: "lobby", scenarioId: "rhino", scenario: "Rhino" });
    await start({ config: { scenarioId: "rhino" } });
    expect(await room.adminView()).toMatchObject({ state: "playing", scenarioId: "rhino", scenario: "Rhino" });
  });

  it("is still known after the server restarts in the middle of a game", async () => {
    const { pick, start, restarted } = await setUp();
    await pick("klaw", "Klaw");
    await start({ config: { scenarioId: "klaw" } });
    expect(await restarted().adminView()).toMatchObject({ state: "playing", scenarioId: "klaw" });
  });

  it("keeps the host's name for it when the same scenario is played again, and never another's", async () => {
    const { room, pick, start, end } = await setUp();
    await pick("pack-foe", "Pack Foe");
    await start({ config: { scenarioId: "pack-foe" } });
    await end();
    await start({ config: { scenarioId: "pack-foe" } });
    expect(await room.adminView()).toMatchObject({ scenarioId: "pack-foe", scenario: "Pack Foe" });
    await end();
    await start({ config: { scenarioId: "klaw" } });
    const view = await room.adminView();
    expect(view?.scenarioId).toBe("klaw");
    expect(view).not.toHaveProperty("scenario");
  });

  it("says a room whose game is over has ended, also after a restart, until the next game starts", async () => {
    const { room, pick, start, end, restarted } = await setUp();
    await pick("rhino", "Rhino");
    await start({ config: { scenarioId: "rhino" } });
    await end();
    expect(await room.adminView()).toMatchObject({ state: "ended", scenarioId: "rhino" });
    expect(await restarted().adminView()).toMatchObject({ state: "ended", scenarioId: "rhino" });
    await start({ config: { scenarioId: "klaw" } });
    expect(await room.adminView()).toMatchObject({ state: "playing", scenarioId: "klaw" });
  });

  it("says a room with several tables plays only while one of them does", async () => {
    const { room, hostId, send, start, end, restarted } = await setUp();
    await send({
      ch: "room",
      kind: "lobby-set",
      settings: { mode: "epic", playMode: "host", multiSeat: true, askToSit: true, mods: [] },
      tables: [
        { id: "t1", name: "One", pod: "pa", host: hostId },
        { id: "t2", name: "Two", pod: "pb" },
      ],
      seats: [
        { id: "s1", label: "H1", table: "t1", player: "p1" },
        { id: "s2", label: "H2", table: "t2", player: "p1" },
      ],
    });
    await send({ ch: "room", kind: "seat-assign", seat: "s1", participant: hostId });
    await start({ config: { scenarioId: "rhino" } });
    expect(await room.adminView()).toMatchObject({ state: "playing" });
    await end();
    expect(await room.adminView()).toMatchObject({ state: "lobby" });
    expect(await restarted().adminView()).toMatchObject({ state: "lobby" });
  });

  it("is left out when the game's header names none", async () => {
    const { room, start } = await setUp();
    for (const header of [{}, { config: { scenarioId: 7 } }, { config: { scenarioId: "x".repeat(65) } }]) {
      await start(header);
      const view = await room.adminView();
      expect(view?.state).toBe("playing");
      expect(view).not.toHaveProperty("scenarioId");
    }
  });
});
