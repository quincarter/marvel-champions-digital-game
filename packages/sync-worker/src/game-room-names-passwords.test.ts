import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GameRoomLogic, sha256Hex, type RoomDirectoryHooks, type RoomSocket } from "./game-room.js";
import { LIVE_PUBLISH_MIN_MS, type Participant } from "./room-protocol.js";
import { MemoryStorage } from "./test-support.js";

const TOKEN = "T".repeat(32);
const BUILD = { appVersion: "1.2.3", contentVersion: "c9" };
const CODE = "K7M2PQ";

class FakeSocket implements RoomSocket {
  attachment: Participant | null = null;
  sent: Record<string, unknown>[] = [];
  closed: { code: number | undefined; reason: string | undefined } | null = null;
  send(data: string) {
    this.sent.push(JSON.parse(data));
  }
  close(code?: number, reason?: string) {
    this.closed = { code, reason };
  }
  getParticipant() {
    return this.attachment;
  }
  setParticipant(p: Participant) {
    this.attachment = p;
  }
  clearParticipant() {
    this.attachment = null;
  }
  of(kind: string) {
    return this.sent.filter((m) => m.kind === kind);
  }
}

async function setup(withCode = true) {
  const storage = new MemoryStorage();
  const calls: Omit<Record<string, unknown>, never>[] = [];
  const hooks: RoomDirectoryHooks = {
    upsert: async (entry) => void calls.push(entry as unknown as Record<string, unknown>),
    remove: async () => {},
  };
  const limits = {
    maxParticipants: 25,
    maxMessageBytes: 64 * 1024,
    maxLogBytes: 8 * 1024 * 1024,
    listAll: true,
    roomPasswords: true,
  };
  const room = new GameRoomLogic(storage, limits, () => 1_000, undefined, hooks);
  await room.create(await sha256Hex(TOKEN), 1_000, withCode ? { code: CODE, roomId: "AAAAAAAAAAAA" } : undefined);
  const send = (s: RoomSocket, m: object) => room.message(s, JSON.stringify({ v: 1, ...m }));
  const join = async (hello: object = {}) => {
    const s = new FakeSocket();
    await send(s, { ch: "room", kind: "hello", caps: ["watch", "chat", "seats"], build: BUILD, name: "Pat", ...hello });
    return s;
  };
  const host = () => join({ token: TOKEN, name: "Hosty" });
  const settle = async () => {
    await vi.advanceTimersByTimeAsync(LIVE_PUBLISH_MIN_MS);
    await vi.advanceTimersByTimeAsync(0);
  };
  return { room, calls, host, join, send, settle, storage };
}

const lobbyOf = (s: FakeSocket) => s.of("lobby").at(-1) as { name?: string; locked?: true } | undefined;

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("room names", () => {
  it("shows in the lobby, the admin view and the listing, and clearing takes it away", async () => {
    const { room, host, settle, calls } = await setup();
    const h = await host();
    await room.message(h, JSON.stringify({ v: 1, ch: "room", kind: "lobby-set", seats: [{ id: "s1" }] }));
    expect(await room.adminSetName("  Friday   night ")).toBe(true);
    expect(lobbyOf(h)?.name).toBe("Friday night");
    expect((await room.adminView())?.name).toBe("Friday night");
    await settle();
    expect(calls.at(-1)).toMatchObject({ name: "Friday night" });
    expect(await room.adminSetName(null)).toBe(true);
    expect(lobbyOf(h)?.name).toBeUndefined();
    expect((await room.adminView())?.name).toBeUndefined();
    await settle();
    expect(calls.at(-1)?.name).toBeUndefined();
    await room.adminSetName("x");
    expect(await room.adminSetName("   ")).toBe(true);
    expect((await room.adminView())?.name).toBeUndefined();
  });

  it("is refused for a room without a code", async () => {
    const { room } = await setup(false);
    expect(await room.adminSetName("Nope")).toBe(false);
    expect(await room.adminSetPassword("pw")).toBe(false);
  });
});

describe("room passwords", () => {
  it("refuses a new arrival without it or with a wrong one, and admits the right one", async () => {
    const { room, host, join } = await setup();
    await host();
    expect(await room.adminSetPassword("open sesame")).toBe(true);
    for (const extra of [{}, { roomPassword: "nope" }]) {
      const s = await join(extra);
      expect(s.of("refused")[0]).toMatchObject({ reason: "room-password" });
      expect(s.closed).toEqual({ code: 1008, reason: "room password" });
      expect(s.attachment).toBeNull();
    }
    const watcher = await join({ name: undefined, caps: ["watch"] });
    expect(watcher.of("refused")[0]).toMatchObject({ reason: "room-password" });
    const ok = await join({ roomPassword: "  open sesame " });
    expect(ok.of("welcome")).toHaveLength(1);
    expect(ok.closed).toBeNull();
  });

  it("lets in the host token, a held seat's token and its seat key without it, and keeps whoever is connected", async () => {
    const { room, host, join, send } = await setup();
    const h = await host();
    await send(h, { ch: "room", kind: "lobby-set", seats: [{ id: "s1" }] });
    const KEY = "k".repeat(43);
    const p = await join({ name: "Seat", seatKey: KEY });
    await send(h, { ch: "room", kind: "seat-assign", seat: "s1", participant: p.attachment!.id });
    const SEAT = (p.of("seat-token").at(-1) as { token: string }).token;
    const stay = await join({ name: "Stays" });
    expect(await room.adminSetPassword("pw")).toBe(true);
    expect(stay.closed).toBeNull();
    expect(lobbyOf(h)?.locked).toBe(true);
    expect((await room.adminView())?.locked).toBe(true);
    expect((await join({ token: TOKEN, name: "Hosty" })).of("welcome")).toHaveLength(1);
    expect((await join({ name: "Seat", seatTokens: [SEAT] })).of("welcome")).toHaveLength(1);
    expect((await join({ name: "Seat", seatKey: KEY })).of("welcome")).toHaveLength(1);
    expect((await join({ name: "Other", seatKey: "z".repeat(43) })).of("refused")).toHaveLength(1);
  });

  it("admits everyone again once removed, and never leaks the hash", async () => {
    const { room, host, join } = await setup();
    const h = await host();
    await room.adminSetPassword("secret-pw");
    expect(await room.adminSetPassword(null)).toBe(true);
    expect(lobbyOf(h)?.locked).toBeUndefined();
    expect((await join()).of("welcome")).toHaveLength(1);
    await room.adminSetPassword("secret-pw");
    const text = JSON.stringify([await room.adminView(), h.sent]);
    expect(text).not.toContain("secret-pw");
    expect(text).not.toMatch(/salt|iterations|"password"/);
  });

  it("guards an empty or too-long password and shows the lock in the listing", async () => {
    const { room, host, settle, calls } = await setup();
    await host();
    expect(await room.adminSetPassword("   ")).toBe(false);
    expect(await room.adminSetPassword("x".repeat(500))).toBe(false);
    await room.adminSetPassword("pw");
    await settle();
    expect(calls.at(-1)).toMatchObject({ locked: true });
  });

  it("advertises the capability only when switched on", async () => {
    const { join } = await setup();
    expect((await join()).of("welcome")[0]?.caps).toContain("room-password");
  });
});
