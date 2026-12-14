import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  GameRoomLogic,
  resetServerHashBudget,
  spendServerHashBudget,
  sha256Hex,
  type RoomDirectoryHooks,
  type RoomSocket,
} from "./game-room.js";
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
  /** The door's answer to a typed password, from an address. */
  const knock = (password: unknown, address?: string) => room.door(password, address);
  /** A ticket the door gives for the right password. */
  const ticket = async (password: string, address?: string) => {
    const answer = await room.door(password, address);
    expect(answer.status).toBe(200);
    return answer.body.ticket as string;
  };
  const settle = async () => {
    await vi.advanceTimersByTimeAsync(LIVE_PUBLISH_MIN_MS);
    await vi.advanceTimersByTimeAsync(0);
  };
  return {
    room,
    calls,
    host,
    join,
    send,
    settle,
    storage,
    knock,
    ticket,
    advance: (ms: number) => void (clockNow += ms),
  };
}

const lobbyOf = (s: FakeSocket) =>
  s.of("lobby").at(-1) as { name?: string; locked?: true; passwordRequired?: true } | undefined;

beforeEach(() => {
  vi.useFakeTimers();
  resetServerHashBudget();
});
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
  it("refuses a new arrival without a ticket or with a forged one, and admits one from the door", async () => {
    const { room, host, join, ticket } = await setup();
    await host();
    expect(await room.adminSetPassword("open sesame")).toBe(true);
    for (const extra of [{}, { roomTicket: "1234.forged" }]) {
      const s = await join(extra);
      expect(s.of("refused")[0]).toMatchObject({ reason: "room-password" });
      expect(s.closed).toEqual({ code: 1008, reason: "room password" });
      expect(s.attachment).toBeNull();
    }
    // A watch link (`caps: ["watch"]`, no name) cannot bring a password and is turned away like any build that cannot ask.
    const watcher = await join({ name: undefined, caps: ["watch"] });
    expect(watcher.of("refused")[0]).toMatchObject({ reason: "full" });
    const ok = await join({ roomTicket: await ticket("  open sesame ") });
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
    const { room, host, join, ticket } = await setup();
    await host();
    await room.adminSetPassword("pw");
    // Older builds end on `full` and `name-required` only; `room-password` would make them reconnect forever.
    const old = await join({ caps: ["watch", "chat", "seats"], roomTicket: await ticket("pw") });
    expect(old.of("refused")).toEqual([expect.objectContaining({ reason: "full" })]);
    expect(old.closed?.code).toBe(1013);
    expect(old.attachment).toBeNull();
    // An unlocked room still takes it, and the host's token is let in whatever it says.
    expect((await join({ token: TOKEN, name: "Hosty", caps: ["watch"] })).of("welcome")).toHaveLength(1);
  });

  it("lets a build without the capability knock at an unlocked room's door and ignores its ticket there", async () => {
    const { room, host, join, ticket } = await setup();
    await host();
    const t = await ticket("anything");
    expect((await join({ roomTicket: t })).of("welcome")).toHaveLength(1);
    // The ticket is for the key the room had; setting a password replaces the key, so the old ticket is dead at once.
    await room.adminSetPassword("pw");
    expect((await join({ roomTicket: t })).of("refused")[0]).toMatchObject({ reason: "room-password" });
  });

  it("spends from the address's tries, then refuses without hashing again", async () => {
    const { room, host, knock, advance } = await setup();
    await host();
    await room.adminSetPassword("pw");
    const derive = vi.spyOn(crypto.subtle, "deriveBits");
    for (let i = 0; i < 5; i++) expect(await knock(`guess ${i}`, "9.9.9.9")).toMatchObject({ status: 401 });
    const hashed = derive.mock.calls.length;
    const blocked = await knock("pw", "9.9.9.9");
    expect(blocked).toMatchObject({ status: 429, body: { reason: "rate-limited" } });
    expect(blocked.body.retryAfterMs).toBeGreaterThan(0);
    expect(blocked.body.retryAfterMs).toBeLessThanOrEqual(10_000);
    expect(derive.mock.calls.length).toBe(hashed);
    // Another address is untouched, and the first one gets a try back as time passes.
    expect((await knock("pw", "8.8.8.8")).status).toBe(200);
    advance(10_000);
    expect((await knock("pw", "9.9.9.9")).status).toBe(200);
    derive.mockRestore();
  });

  it("does not charge the room's tries for a try its limited address was refused", async () => {
    const { room, host, knock } = await setup();
    await host();
    await room.adminSetPassword("pw");
    for (let i = 0; i < 100; i++) await knock(`guess ${i}`, "9.9.9.9");
    expect((await knock("pw", "8.8.8.8")).status).toBe(200);
  });

  it("counts addresses of one IPv6 /64 as one client", async () => {
    const { room, host, knock } = await setup();
    await host();
    await room.adminSetPassword("pw");
    for (let i = 0; i < 5; i++) await knock(`guess ${i}`, `2001:db8:1:2:${i}::${i + 1}`);
    expect(await knock("pw", "2001:db8:1:2:ffff::1")).toMatchObject({ status: 429, body: { reason: "rate-limited" } });
    expect((await knock("pw", "2001:db8:1:3::1")).status).toBe(200);
  });

  it("says the room is busy when the room's own tries are spent, never hashes for it, and still spends the address's try", async () => {
    const { room, host, knock, advance } = await setup();
    await host();
    await room.adminSetPassword("pw");
    // Thirty wrong tries (five addresses of five, one of four, one of one) empty the room's bucket without limiting any
    // address; the sixth's last try is the one the refusal must still spend.
    for (let a = 0; a < 5; a++) for (let i = 0; i < 5; i++) await knock(`guess ${a}-${i}`, `7.7.7.${a}`);
    for (let i = 0; i < 4; i++) await knock(`guess 6-${i}`, "6.6.6.6");
    await knock("guess 5", "5.5.5.5");
    const derive = vi.spyOn(crypto.subtle, "deriveBits");
    const busy = await knock("pw", "6.6.6.6");
    expect(busy).toMatchObject({ status: 429, body: { reason: "room-busy" } });
    expect(busy.body.retryAfterMs).toBeGreaterThan(0);
    expect(derive).not.toHaveBeenCalled();
    derive.mockRestore();
    // The refusal cost that address its try: it has used five of its five and is limited, though the room has one again.
    advance(1_000);
    expect(await knock("pw", "6.6.6.6")).toMatchObject({ status: 429, body: { reason: "rate-limited" } });
  });

  it("limits the whole room when no address is known", async () => {
    const { room, host, knock } = await setup();
    await host();
    await room.adminSetPassword("pw");
    for (let i = 0; i < 30; i++) expect((await knock("no")).status).toBe(401);
    expect(await knock("pw")).toMatchObject({ status: 429, body: { reason: "room-busy" } });
  });

  it("shares one hash budget between every room in the process, and says busy when it is spent", async () => {
    const derive = vi.spyOn(crypto.subtle, "deriveBits");
    const rooms = [];
    for (let r = 0; r < 3; r++) {
      const one = await setup();
      await one.host();
      await one.room.adminSetPassword("pw");
      rooms.push(one);
    }
    derive.mockClear();
    // Forty hashes in a burst, from many rooms and addresses (none of which is limited by itself).
    let answered = 0;
    for (let i = 0; i < 40; i++) {
      const one = rooms[i % 3]!;
      expect((await one.knock("no", `3.3.${Math.floor(i / 3)}.${i % 3}`)).status).toBe(401);
      answered++;
    }
    expect(derive).toHaveBeenCalledTimes(answered);
    const refused = await rooms[0]!.knock("pw", "3.3.99.1");
    expect(refused).toMatchObject({ status: 429, body: { reason: "room-busy" } });
    expect(refused.body.retryAfterMs).toBeLessThanOrEqual(100);
    expect(derive).toHaveBeenCalledTimes(answered);
    // Ten a second come back.
    rooms[0]!.advance(1_000);
    expect((await rooms[0]!.knock("pw", "3.3.99.1")).status).toBe(200);
    derive.mockRestore();
  });

  it("answers a no such room, a watch room, a bad body and a blank password", async () => {
    const { room, host, knock } = await setup();
    await host();
    await room.adminSetPassword("pw");
    for (const bad of [undefined, 7, "x".repeat(500), "ab\ud800", null]) {
      expect(await knock(bad, "1.1.1.1")).toMatchObject({ status: 400, body: { reason: "bad-request" } });
    }
    const derive = vi.spyOn(crypto.subtle, "deriveBits");
    // Nothing visible is no password anyone set: refused without hashing or a try.
    for (let i = 0; i < 20; i++) expect(await knock("   ", "1.1.1.1")).toMatchObject({ status: 401 });
    expect(derive).not.toHaveBeenCalled();
    derive.mockRestore();
    expect((await knock("pw", "1.1.1.1")).status).toBe(200);
    const watch = await setup(false);
    expect(await watch.knock("pw")).toMatchObject({ status: 409, body: { reason: "watch-only" } });
    const off = await setup(true, { roomPasswords: false });
    expect((await off.knock("pw")).status).toBe(404);
    const none = new GameRoomLogic(new MemoryStorage(), {
      maxParticipants: 25,
      maxMessageBytes: 1,
      maxLogBytes: 1,
      roomPasswords: true,
    });
    expect((await none.door("pw", undefined)).status).toBe(404);
  });

  it("gives a ticket to a room with no password, and a stored password with no ticket key gets one lazily", async () => {
    const { room, host, knock, storage } = await setup();
    await host();
    expect((await knock("")).status).toBe(200);
    // A room stored before tickets: a password and no key.
    await room.adminSetPassword("pw");
    const set = (await storage.get<Record<string, unknown>>("meta"))!;
    const { ticketKey: _gone, ...old } = set;
    const legacyStorage = new MemoryStorage();
    await legacyStorage.put("meta", old);
    const legacy = new GameRoomLogic(
      legacyStorage,
      {
        maxParticipants: 25,
        maxMessageBytes: 64 * 1024,
        maxLogBytes: 8 * 1024 * 1024,
        roomPasswords: true,
        listAll: true,
      },
      () => 1_000,
    );
    expect((await legacy.door("nope", undefined)).status).toBe(401);
    const got = await legacy.door("pw", undefined);
    expect(got.status).toBe(200);
    expect((await legacyStorage.get<Record<string, unknown>>("meta"))?.ticketKey).toMatch(/^[0-9a-f]{64}$/);
    const s = new FakeSocket();
    await legacy.message(
      s,
      JSON.stringify({
        v: 1,
        ch: "room",
        kind: "hello",
        caps: ["watch", "room-password"],
        build: BUILD,
        name: "Pat",
        roomTicket: got.body.ticket,
      }),
    );
    expect(s.of("welcome")).toHaveLength(1);
  });

  it("takes a ticket in hello and refuses one that is expired, tampered, another room's or from before a password change", async () => {
    const { room, host, join, ticket, advance } = await setup();
    await host();
    await room.adminSetPassword("pw");
    const good = await ticket("pw");
    const [expires, mac] = good.split(".") as [string, string];
    expect((await join({ roomTicket: good })).of("welcome")).toHaveLength(1);
    // Tampered: another expiry with the same MAC, a flipped MAC, a bare number, junk.
    for (const bad of [`${Number(expires) + 60_000}.${mac}`, `${expires}.${mac.slice(0, -2)}AA`, expires, "x.y.z"]) {
      const s = await join({ roomTicket: bad });
      expect(s.of("refused")[0] ?? s.closed).toBeTruthy();
      expect(s.attachment).toBeNull();
    }
    // Another room's ticket (its own key and code) is no good here.
    const other = await setup();
    await other.host();
    await other.room.adminSetPassword("pw");
    const foreign = await other.ticket("pw");
    expect((await join({ roomTicket: foreign })).attachment).toBeNull();
    // It runs out after an hour, to the millisecond.
    advance(60 * 60_000 - 1);
    expect((await join({ roomTicket: good })).of("welcome")).toHaveLength(1);
    advance(1);
    expect((await join({ roomTicket: good })).of("refused")[0]).toMatchObject({ reason: "room-password" });
    // A fresh ticket, then every way the password can change replaces the key and kills it.
    const before = await ticket("pw");
    expect((await join({ roomTicket: before })).of("welcome")).toHaveLength(1);
    await room.adminSetPassword("pw"); // the same word set again is still a change
    expect((await join({ roomTicket: before })).of("refused")[0]).toMatchObject({ reason: "room-password" });
    const next = await ticket("pw");
    await room.adminSetPassword("other");
    expect((await join({ roomTicket: next })).attachment).toBeNull();
    const third = await ticket("other");
    await room.adminSetPassword(null);
    await room.adminSetPassword("other");
    expect((await join({ roomTicket: third })).attachment).toBeNull();
  });

  it("lets a watch link that also says it can ask for the password in as a watcher, with passwords on or off", async () => {
    for (const roomPasswords of [true, false]) {
      const { host, join, room, ticket } = await setup(true, { roomPasswords });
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
        const ok = await join({ name: undefined, caps: ["watch", "room-password"], roomTicket: await ticket("pw") });
        expect(ok.of("welcome")[0]).toMatchObject({ you: { watchOnly: true } });
      }
    }
  });

  it("refuses a lone-surrogate password as a new password and a lone-surrogate ticket as no ticket", async () => {
    const { room, host, join } = await setup();
    await host();
    expect(await room.adminSetPassword("\ud800")).toBe(false);
    await room.adminSetPassword("pw");
    expect((await join({ roomTicket: "1.\ud800" })).attachment).toBeNull();
  });
});

describe("the host naming and locking its own room (room-set)", () => {
  const set = (room: { message: GameRoomLogic["message"] }, s: RoomSocket, body: object) =>
    room.message(s, JSON.stringify({ v: 1, ch: "room", kind: "room-set", ...body }));

  it("lets the organizer name and lock the room; the host and whoever is in stay, a newcomer needs it", async () => {
    const { room, host, join, settle, calls, ticket } = await setup();
    const h = await host();
    const early = await join({ name: "Early" });
    await set(room, h, { name: "  Friday   night ", password: "tesseract" });
    expect(lobbyOf(h)).toMatchObject({ name: "Friday night", locked: true });
    expect(await room.adminView()).toMatchObject({ name: "Friday night", locked: true });
    expect(early.closed).toBeNull();
    expect(h.of("refused")).toEqual([]);
    expect((await join({})).of("refused")[0]).toMatchObject({ reason: "room-password" });
    expect((await join({ roomTicket: await ticket("tesseract") })).of("welcome")).toHaveLength(1);
    expect((await join({ token: TOKEN, name: "Hosty" })).of("welcome")).toHaveLength(1);
    await settle();
    expect(calls.at(-1)).toMatchObject({ name: "Friday night", locked: true });
    expect(JSON.stringify(h.sent)).not.toContain("tesseract");
  });

  it("spends from the server-wide hash budget when it sets a password, and not for a name alone", async () => {
    const { room, host } = await setup();
    const h = await host();
    spendServerHashBudget(1_000);
    await set(room, h, { password: "tesseract" });
    expect(h.of("refused").at(-1)).toMatchObject({ reason: "rate-limited" });
    expect(lobbyOf(h)?.locked).toBeFalsy();
    await set(room, h, { name: "Table" });
    expect(lobbyOf(h)).toMatchObject({ name: "Table" });
    expect(lobbyOf(h)?.locked).toBeFalsy();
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
