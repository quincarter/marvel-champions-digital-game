/** Removing someone in an Epic room: only the organizer may, and a table host's old token is no way past the keep-out (#1598). */
import { describe, expect, it } from "vitest";
import { GameRoomLogic, sha256Hex, type RoomSocket } from "./game-room.js";
import type { Participant, RoomBuild, ServerMessage } from "./room-protocol.js";
import { MemoryStorage } from "./test-support.js";

const TOKEN = "T".repeat(32);
const BUILD: RoomBuild = { appVersion: "1.2.3", contentVersion: "c9" };
const LIMITS = { maxParticipants: 25, maxMessageBytes: 64 * 1024, maxLogBytes: 8 * 1024 * 1024, hostMigration: true };
const AL_DEVICE = "a".repeat(22);

class FakeSocket implements RoomSocket {
  readonly sent: ServerMessage[] = [];
  attachment: Participant | null = null;
  closed = false;
  send(text: string) {
    this.sent.push(JSON.parse(text) as ServerMessage);
  }
  close() {
    this.closed = true;
  }
  getParticipant() {
    return this.attachment;
  }
  setParticipant(p: Participant) {
    this.attachment = structuredClone(p);
  }
  clearParticipant() {
    this.attachment = null;
  }
  of<K extends string>(kind: K) {
    return this.sent.filter((m) => m.kind === kind) as Extract<ServerMessage, { kind: K }>[];
  }
  last<K extends string>(kind: K) {
    return this.of(kind).at(-1);
  }
  get id() {
    return this.attachment!.id;
  }
}

async function epic() {
  const storage = new MemoryStorage();
  const clock = { now: 1_000 };
  const room = new GameRoomLogic(storage, LIMITS, () => clock.now);
  await room.create(await sha256Hex(TOKEN), clock.now, { code: "K7M2PQ", roomId: "AAAAAAAAAAAA" });
  const send = (s: RoomSocket, m: object) => room.message(s, JSON.stringify({ v: 1, ...m }));
  const join = async (name: string, opts: Record<string, unknown> = {}) => {
    const s = new FakeSocket();
    await send(s, {
      ch: "room",
      kind: "hello",
      caps: ["watch", "chat", "seats", "play", "tables", "succession"],
      name,
      build: BUILD,
      ...opts,
    });
    return s;
  };
  const org = await join("Org", { token: TOKEN });
  const al = await join("Al", { deviceKey: AL_DEVICE });
  const bo = await join("Bo");
  await send(org, {
    ch: "room",
    kind: "lobby-set",
    settings: { mode: "epic", playMode: "host", multiSeat: true, askToSit: true, mods: [] },
    tables: [
      { id: "t1", name: "One", pod: "pa" },
      { id: "t2", name: "Two", pod: "pb" },
    ],
    seats: [
      { id: "s1", label: "H1", table: "t1", player: "p1" },
      { id: "s2", label: "H2", table: "t2", player: "p1" },
    ],
  });
  await send(org, { ch: "room", kind: "seat-assign", seat: "s1", participant: al.id });
  await send(org, { ch: "room", kind: "seat-assign", seat: "s2", participant: bo.id });
  await send(org, {
    ch: "room",
    kind: "lobby-set",
    tables: [
      { id: "t1", name: "One", pod: "pa", host: al.id },
      { id: "t2", name: "Two", pod: "pb", host: bo.id },
    ],
  });
  const remove = (by: FakeSocket, who: FakeSocket, block: boolean) =>
    send(by, { ch: "room", kind: "participant-remove", participant: who.id, block });
  return { org, al, bo, send, join, remove };
}

describe("removing someone in an Epic room", () => {
  it("refuses a table host: only the organizer may remove", async () => {
    const t = await epic();
    expect(t.al.attachment).toMatchObject({ role: "host", table: "t1" });
    await t.remove(t.al, t.bo, true);
    expect(t.al.last("refused")).toMatchObject({ reason: "not-allowed" });
    expect(t.bo.closed).toBe(false);
    expect(t.org.last("blocked")?.count ?? 0).toBe(0);
  });

  it("lets the organizer remove a table host with block, and their old table token is no way back in", async () => {
    const t = await epic();
    const token = t.al.last("table-host-token")!.token;
    await t.remove(t.org, t.al, true);
    expect(t.al.last("closed")).toMatchObject({ reason: "removed" });
    expect(t.org.last("blocked")).toMatchObject({ count: 1 });

    const back = await t.join("Al Again", { tableTokens: [token], deviceKey: AL_DEVICE });
    expect(back.last("closed")).toMatchObject({ reason: "removed" });
    expect(back.attachment).toBeNull();
  });
});
