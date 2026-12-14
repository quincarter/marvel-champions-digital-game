import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GameRoomLogic, sha256Hex, type RoomDirectoryHooks, type RoomSocket } from "./game-room.js";
import { LIVE_PUBLISH_MIN_MS, type Participant } from "./room-protocol.js";
import { MemoryStorage } from "./test-support.js";

const TOKEN = "T".repeat(32);
const BUILD = { appVersion: "1.2.3", contentVersion: "c9" };
const CODE = "K7M2PQ";

class FakeSocket implements RoomSocket {
  attachment: Participant | null = null;
  address: string | undefined;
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

async function setup(withCode = true, rules: { roomPasswords?: boolean; roomsNeedPassword?: boolean } = {}) {
  let clockNow = 1_000;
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
    ...rules,
  };
  const room = new GameRoomLogic(storage, limits, () => clockNow, undefined, hooks);
  await room.create(await sha256Hex(TOKEN), 1_000, withCode ? { code: CODE, roomId: "AAAAAAAAAAAA" } : undefined);
  const send = (s: RoomSocket, m: object) => room.message(s, JSON.stringify({ v: 1, ...m }));
  const join = async (hello: object = {}, address?: string) => {
    const s = new FakeSocket();
    s.address = address;
    await send(s, {
      ch: "room",
      kind: "hello",
      caps: ["watch", "chat", "seats", "room-password"],
      build: BUILD,
      name: "Pat",
      ...hello,
    });
    return s;
  };
  const host = () => join({ token: TOKEN, name: "Hosty" });
  const settle = async () => {
    await vi.advanceTimersByTimeAsync(LIVE_PUBLISH_MIN_MS);
    await vi.advanceTimersByTimeAsync(0);
  };
  return { room, calls, host, join, send, settle, storage, advance: (ms: number) => void (clockNow += ms) };
}

const lobbyOf = (s: FakeSocket) =>
  s.of("lobby").at(-1) as { name?: string; locked?: true; passwordRequired?: true } | undefined;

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
    // A watch link (`caps: ["watch"]`, no name) cannot bring a password and is turned away like any build that cannot ask.
    const watcher = await join({ name: undefined, caps: ["watch"] });
    expect(watcher.of("refused")[0]).toMatchObject({ reason: "full" });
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
    const off = await setup(true, { roomPasswords: false });
    expect((await off.join()).of("welcome")[0]?.caps).not.toContain("room-password");
  });

  it("turns a build that cannot ask for the password away with the refusal every build treats as final", async () => {
    const { room, host, join } = await setup();
    await host();
    await room.adminSetPassword("pw");
    // Older builds end on `full` and `name-required` only; `room-password` would make them reconnect forever.
    const old = await join({ caps: ["watch", "chat", "seats"], roomPassword: "pw" });
    expect(old.of("refused")).toEqual([expect.objectContaining({ reason: "full" })]);
    expect(old.closed?.code).toBe(1013);
    expect(old.attachment).toBeNull();
    // An unlocked room still takes it, and the host's token is let in whatever it says.
    expect((await join({ token: TOKEN, name: "Hosty", caps: ["watch"] })).of("welcome")).toHaveLength(1);
  });

  it("spends from the address's tries, then refuses without hashing again", async () => {
    const { room, host, join, advance } = await setup();
    await host();
    await room.adminSetPassword("pw");
    const derive = vi.spyOn(crypto.subtle, "deriveBits");
    for (let i = 0; i < 5; i++) {
      expect((await join({ roomPassword: `guess ${i}` }, "9.9.9.9")).of("refused")[0]).toMatchObject({
        reason: "room-password",
      });
    }
    const hashed = derive.mock.calls.length;
    const blocked = await join({ roomPassword: "pw" }, "9.9.9.9");
    expect(blocked.of("refused")[0]).toMatchObject({ reason: "rate-limited" });
    expect(blocked.closed?.code).toBe(1008);
    expect(derive.mock.calls.length).toBe(hashed);
    // Another address is untouched, and the first one gets a try back as time passes.
    expect((await join({ roomPassword: "pw" }, "8.8.8.8")).of("welcome")).toHaveLength(1);
    advance(10_000);
    expect((await join({ roomPassword: "pw" }, "9.9.9.9")).of("welcome")).toHaveLength(1);
    derive.mockRestore();
  });

  it("does not charge the room's tries for a try its limited address was refused", async () => {
    const { room, host, join } = await setup();
    await host();
    await room.adminSetPassword("pw");
    for (let i = 0; i < 100; i++) await join({ roomPassword: `guess ${i}` }, "9.9.9.9");
    const ok = await join({ roomPassword: "pw" }, "8.8.8.8");
    expect(ok.of("welcome")).toHaveLength(1);
  });

  it("counts addresses of one IPv6 /64 as one client", async () => {
    const { room, host, join } = await setup();
    await host();
    await room.adminSetPassword("pw");
    for (let i = 0; i < 5; i++) {
      await join({ roomPassword: `guess ${i}` }, `2001:db8:1:2:${i}::${i + 1}`);
    }
    const sameNet = await join({ roomPassword: "pw" }, "2001:db8:1:2:ffff::1");
    expect(sameNet.of("refused")[0]).toMatchObject({ reason: "rate-limited" });
    const other = await join({ roomPassword: "pw" }, "2001:db8:1:3::1");
    expect(other.of("welcome")).toHaveLength(1);
  });

  it("lets a watch link that also says it can ask for the password in as a watcher, with passwords on or off", async () => {
    for (const roomPasswords of [true, false]) {
      const { host, join, room } = await setup(true, { roomPasswords });
      await host();
      const w = await join({ name: undefined, caps: ["watch", "room-password"] });
      expect(w.of("welcome")[0]).toMatchObject({ you: { role: "watcher", watchOnly: true } });
      expect(w.closed).toBeNull();
      // A room-password cap alone is not a watch link, and still needs a name.
      const nameless = await join({ name: undefined, caps: ["room-password"] });
      expect(nameless.of("refused")[0]).toMatchObject({ reason: "name-required" });
      if (roomPasswords) {
        await room.adminSetPassword("pw");
        const locked = await join({ name: undefined, caps: ["watch", "room-password"] });
        expect(locked.of("refused")[0]).toMatchObject({ reason: "room-password" });
        const ok = await join({ name: undefined, caps: ["watch", "room-password"], roomPassword: "pw" });
        expect(ok.of("welcome")[0]).toMatchObject({ you: { watchOnly: true } });
      }
    }
  });

  it("limits the whole room when no address is known, and a hello with no password is not a try", async () => {
    const { room, host, join } = await setup();
    await host();
    await room.adminSetPassword("pw");
    for (let i = 0; i < 40; i++) await join({}, undefined);
    for (let i = 0; i < 30; i++) {
      expect((await join({ roomPassword: "no" })).of("refused")[0]).toMatchObject({ reason: "room-password" });
    }
    expect((await join({ roomPassword: "pw" })).of("refused")[0]).toMatchObject({ reason: "room-busy" });
  });

  it("says the room is busy, not that the joiner guessed too much, when the room's own tries are spent, and still spends the address's try", async () => {
    const { room, host, join, advance } = await setup();
    await host();
    await room.adminSetPassword("pw");
    // Thirty wrong tries (five addresses of five, one of four, one of one) empty the room's bucket without limiting any
    // address; the sixth's last try is the one the refusal must still spend.
    for (let a = 0; a < 5; a++) {
      for (let i = 0; i < 5; i++) await join({ roomPassword: `guess ${a}-${i}` }, `7.7.7.${a}`);
    }
    for (let i = 0; i < 4; i++) await join({ roomPassword: `guess 6-${i}` }, "6.6.6.6");
    await join({ roomPassword: "guess 5" }, "5.5.5.5");
    const busy = await join({ roomPassword: "pw" }, "6.6.6.6");
    expect(busy.of("refused")[0]).toMatchObject({ reason: "room-busy" });
    expect(busy.closed?.code).toBe(1008);
    // The refusal cost that address its try: with the room's refill, it has used five of its five and is limited.
    advance(1_000);
    expect((await join({ roomPassword: "pw" }, "6.6.6.6")).of("refused")[0]).toMatchObject({ reason: "rate-limited" });
  });

  it("never limits a guest who typed two wrong tries and then the right one while the room is busy, when the retries come at the client's busy pace (#1454)", async () => {
    const { room, host, join, advance } = await setup();
    await host();
    await room.adminSetPassword("pw");
    const guest = "6.6.6.6";
    for (let i = 0; i < 2; i++) await join({ roomPassword: `wrong ${i}` }, guest);
    // Other addresses empty the room's thirty tries, and keep spending what it gets back each second.
    let other = 0;
    const drain = async (n: number) => {
      for (let i = 0; i < n; i++) await join({ roomPassword: "no" }, `4.4.${Math.floor(other / 200)}.${other++ % 200}`);
    };
    await drain(28);
    // The client waits 10 to 15 s after each busy answer (ROOM_BUSY_RETRY_MIN_MS and the jitter on it in the client).
    for (const wait of [10_000, 10_000, 12_000, 15_000, 10_000, 10_000, 10_000, 10_000]) {
      advance(wait);
      await drain(Math.floor(wait / 1_000) + 2);
      const answer = (await join({ roomPassword: "pw" }, guest)).of("refused")[0];
      expect(answer).toMatchObject({ reason: "room-busy" });
    }
    // Once the room has its tries back, the same guest gets in with the right password.
    advance(40_000);
    expect((await join({ roomPassword: "pw" }, guest)).of("welcome")).toHaveLength(1);
  });

  it("refuses a lone-surrogate password as a wrong one and takes none as a new password", async () => {
    const { room, host, join } = await setup();
    await host();
    expect(await room.adminSetPassword("\ud800")).toBe(false);
    await room.adminSetPassword("pw");
    expect((await join({ roomPassword: "\ud800" })).attachment).toBeNull();
  });
});

describe("the host naming and locking its own room (room-set)", () => {
  const set = (room: { message: GameRoomLogic["message"] }, s: RoomSocket, body: object) =>
    room.message(s, JSON.stringify({ v: 1, ch: "room", kind: "room-set", ...body }));

  it("lets the organizer name and lock the room; the host and whoever is in stay, a newcomer needs it", async () => {
    const { room, host, join, settle, calls } = await setup();
    const h = await host();
    const early = await join({ name: "Early" });
    await set(room, h, { name: "  Friday   night ", password: "tesseract" });
    expect(lobbyOf(h)).toMatchObject({ name: "Friday night", locked: true });
    expect(await room.adminView()).toMatchObject({ name: "Friday night", locked: true });
    expect(early.closed).toBeNull();
    expect(h.of("refused")).toEqual([]);
    expect((await join({})).of("refused")[0]).toMatchObject({ reason: "room-password" });
    expect((await join({ roomPassword: "tesseract" })).of("welcome")).toHaveLength(1);
    expect((await join({ token: TOKEN, name: "Hosty" })).of("welcome")).toHaveLength(1);
    await settle();
    expect(calls.at(-1)).toMatchObject({ name: "Friday night", locked: true });
    expect(JSON.stringify(h.sent)).not.toContain("tesseract");
  });

  it("leaves a field that is left out as it is, and null takes the name or the password away", async () => {
    const { room, host } = await setup();
    const h = await host();
    await set(room, h, { name: "Table", password: "pw" });
    await set(room, h, { name: "Table 2" });
    expect(lobbyOf(h)).toMatchObject({ name: "Table 2", locked: true });
    await set(room, h, { password: null });
    expect(lobbyOf(h)?.locked).toBeUndefined();
    expect(lobbyOf(h)?.name).toBe("Table 2");
    await set(room, h, { name: null });
    expect(lobbyOf(h)?.name).toBeUndefined();
  });

  it("refuses everyone but the organizer", async () => {
    const { room, host, join } = await setup();
    await host();
    const guest = await join({ name: "Guest" });
    await set(room, guest, { name: "Mine" });
    expect(guest.of("refused")[0]).toMatchObject({ reason: "not-allowed" });
    expect((await room.adminView())?.name).toBeUndefined();
  });

  it("is not allowed on a server without room passwords", async () => {
    const { room, host } = await setup(true, { roomPasswords: false });
    const h = await host();
    await set(room, h, { name: "Nope" });
    expect(h.of("refused")[0]).toMatchObject({ reason: "not-allowed" });
    expect(await room.adminView()).not.toMatchObject({ name: "Nope" });
  });

  it("refuses a blank or too long password as a bad message and changes nothing", async () => {
    const { room, host } = await setup();
    const h = await host();
    await set(room, h, { name: "Kept", password: "   " });
    await set(room, h, { password: "x".repeat(500) });
    expect(h.of("refused").map((m) => m.reason)).toEqual(["bad-message", "bad-message"]);
    expect((await room.adminView())?.name).toBeUndefined();
  });

  it("will not take the password away while the server asks one of every room, but an admin still can", async () => {
    const { room, host } = await setup(true, { roomsNeedPassword: true });
    const h = await host();
    await set(room, h, { password: "pw" });
    expect(lobbyOf(h)?.locked).toBe(true);
    await set(room, h, { password: null });
    expect(h.of("refused")[0]).toMatchObject({ reason: "password-required" });
    expect(lobbyOf(h)?.locked).toBe(true);
    await set(room, h, { password: "other", name: "Still allowed" });
    expect(lobbyOf(h)).toMatchObject({ locked: true, name: "Still allowed" });
    expect(await room.adminSetPassword(null)).toBe(true);
    expect(lobbyOf(h)?.locked).toBeUndefined();
  });

  it("says in the lobby that the password cannot be removed only while the server asks one of every room", async () => {
    for (const roomsNeedPassword of [true, false]) {
      const { room, host } = await setup(true, { roomsNeedPassword });
      const h = await host();
      await set(room, h, { password: "pw" });
      expect(lobbyOf(h)?.passwordRequired).toBe(roomsNeedPassword ? true : undefined);
    }
  });

  it("stores a password given at create, hashed, and asks it of a newcomer", async () => {
    const storage = new MemoryStorage();
    const room = new GameRoomLogic(
      storage,
      { maxParticipants: 25, maxMessageBytes: 64 * 1024, maxLogBytes: 8 * 1024 * 1024, roomPasswords: true },
      () => 1_000,
    );
    await room.create(await sha256Hex(TOKEN), 1_000, { code: CODE, roomId: "AAAAAAAAAAAA" }, "from the start");
    expect((await room.adminView())?.locked).toBe(true);
    const guest = new FakeSocket();
    await room.message(
      guest,
      JSON.stringify({
        v: 1,
        ch: "room",
        kind: "hello",
        caps: ["watch", "chat", "room-password"],
        build: BUILD,
        name: "Pat",
      }),
    );
    expect(guest.of("refused")[0]).toMatchObject({ reason: "room-password" });
    expect(JSON.stringify(await storage.get("meta"))).not.toContain("from the start");
  });

  it("ignores a create password on a server without room passwords and on a watch room", async () => {
    for (const [limits, lobby] of [
      [{ roomPasswords: false }, { code: CODE, roomId: "AAAAAAAAAAAA" }],
      [{ roomPasswords: true }, undefined],
    ] as const) {
      const room = new GameRoomLogic(
        new MemoryStorage(),
        { maxParticipants: 25, maxMessageBytes: 64 * 1024, maxLogBytes: 8 * 1024 * 1024, ...limits },
        () => 1_000,
      );
      await room.create(await sha256Hex(TOKEN), 1_000, lobby, "pw");
      expect((await room.adminView())?.locked).toBe(false);
    }
  });
});
