/** The host puts a participant out of a room and keeps them out (#1598, docs/live-game-rooms.md "Removing someone"). */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clientKey } from "./client-key.js";
import { GameRoomLogic, LOBBY_ROOM_CAPS, resetServerHashBudget, sha256Hex, type RoomSocket } from "./game-room.js";
import {
  MAX_BLOCKED_PEOPLE,
  parseClientMessage,
  type Participant,
  type RoomBuild,
  type ServerMessage,
} from "./room-protocol.js";
import { MemoryStorage } from "./test-support.js";

const TOKEN = "T".repeat(32);
const BUILD: RoomBuild = { appVersion: "1.2.3", contentVersion: "c9" };
const ANN_KEY = "a".repeat(43);
const BEA_KEY = "b".repeat(43);

class FakeSocket implements RoomSocket {
  readonly sent: ServerMessage[] = [];
  closed = false;
  attachment: Participant | null = null;
  constructor(
    readonly address?: string,
    readonly player?: string,
  ) {}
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

/** A storage whose writes can be made to fail (wrapped, not subclassed: the room server swaps the store behind `MemoryStorage`). */
function flaky(): MemoryStorage & { failing: boolean } {
  const storage = new MemoryStorage() as MemoryStorage & { failing: boolean };
  storage.failing = false;
  const put = storage.put.bind(storage) as (key: string | Record<string, unknown>, value?: unknown) => Promise<void>;
  storage.put = ((key: string | Record<string, unknown>, value?: unknown) => {
    if (storage.failing) return Promise.reject(new Error("storage down"));
    return put(key, value);
  }) as typeof storage.put;
  return storage;
}

interface Join {
  token?: string;
  seatTokens?: string[];
  seatKey?: string;
  deviceKey?: string;
  address?: string;
  player?: string;
  caps?: string[];
  roomTicket?: string;
  tableTokens?: string[];
}

async function table({ start = false, handover = true }: { start?: boolean; handover?: boolean } = {}) {
  const storage = flaky();
  const clock = { now: 1_000 };
  const limits = {
    maxParticipants: 25,
    maxMessageBytes: 64 * 1024,
    maxLogBytes: 8 * 1024 * 1024,
    hostMigration: true,
    roomPasswords: true,
  };
  const at = { room: new GameRoomLogic(storage, limits, () => clock.now) };
  await at.room.create(await sha256Hex(TOKEN), clock.now, { code: "K7M2PQ", roomId: "AAAAAAAAAAAA" });
  const send = (s: RoomSocket, m: object) => at.room.message(s, JSON.stringify({ v: 1, ch: "room", ...m }));
  const join = async (name: string, extra: Join = {}) => {
    const s = new FakeSocket(extra.address, extra.player);
    const { address: _a, player: _p, ...rest } = extra;
    await send(s, { kind: "hello", caps: ["watch", "chat", "seats"], name, build: BUILD, ...rest });
    return s;
  };
  const host = await join("Hosty", { token: TOKEN, address: "9.9.9.9" });
  await send(host, {
    kind: "lobby-set",
    settings: { askToSit: true, handover },
    seats: [{ id: "s1" }, { id: "s2" }, { id: "s3" }],
  });
  const assign = (seat: string, to: FakeSocket) => send(host, { kind: "seat-assign", seat, participant: to.id });
  await assign("s1", host);
  const game = { ch: "game", table: "t1" };
  if (start) {
    await send(host, { ...game, kind: "start", header: { h: 1 }, gid: "g1" });
    await send(host, { ...game, kind: "commands", from: 0, commands: [{ n: 0 }], checksums: { "0": "a", "1": "b" } });
  }
  const remove = (by: FakeSocket, who: FakeSocket | string, block = false) =>
    send(by, { kind: "participant-remove", participant: typeof who === "string" ? who : who.id, block });
  const holder = (seat: string) => host.last("lobby")!.seats.find((x) => x.id === seat)!.holder;
  const names = () => host.last("roster")!.participants.map((p) => p.name);
  /** Rejoins and says whether the room let the socket in. */
  const rejoin = async (name: string, extra: Join = {}) => {
    const s = await join(name, extra);
    return {
      socket: s,
      kept: s.last("closed")?.reason === "removed" && s.closed,
      welcomed: s.last("welcome") !== undefined,
    };
  };
  return { storage, clock, at, limits, send, join, host, assign, remove, holder, names, rejoin };
}

beforeEach(() => resetServerHashBudget());
afterEach(() => vi.restoreAllMocks());

/**
 * Parks every hello at the room's password door: the HMAC check of its ticket waits until `release`, so the hello stands
 * part-way in (past its first keep-out judgment, short of being let in) while the test does something else.
 */
function parkAtTheDoor() {
  let release!: () => void;
  let reached!: () => void;
  const held = new Promise<void>((resolve) => (release = resolve));
  const arrived = new Promise<void>((resolve) => (reached = resolve));
  const real = crypto.subtle.verify.bind(crypto.subtle) as (...args: unknown[]) => Promise<boolean>;
  vi.spyOn(crypto.subtle, "verify").mockImplementation((async (...args: unknown[]) => {
    reached();
    await held;
    return real(...args);
  }) as never);
  return { release, arrived };
}

/** A locked room, and a ticket for its door. */
async function lock(t: Awaited<ReturnType<typeof table>>) {
  await t.send(t.host, { kind: "room-set", password: "pw" });
  const answer = await t.at.room.door("pw", undefined);
  return answer.body.ticket as string;
}

describe("removing someone", () => {
  it("advertises the capability and parses the messages", async () => {
    const t = await table();
    expect(LOBBY_ROOM_CAPS).toContain("remove");
    expect(t.host.last("welcome")!.caps).toContain("remove");
    expect(
      parseClientMessage(
        JSON.stringify({ v: 1, ch: "room", kind: "participant-remove", participant: "ab", block: true }),
      ),
    ).not.toBeNull();
    expect(
      parseClientMessage(JSON.stringify({ v: 1, ch: "room", kind: "participant-remove", participant: "ab" })),
    ).toBeNull();
    expect(
      parseClientMessage(
        JSON.stringify({ v: 1, ch: "room", kind: "participant-remove", participant: "", block: false }),
      ),
    ).toBeNull();
    expect(parseClientMessage(JSON.stringify({ v: 1, ch: "room", kind: "participants-unblock" }))).not.toBeNull();
  });

  it("puts a watcher out: told, closed and gone from the roster", async () => {
    const t = await table();
    const watcher = await t.join("Wat");
    expect(t.names()).toContain("Wat");
    await t.remove(t.host, watcher);
    expect(watcher.last("closed")).toMatchObject({ reason: "removed" });
    expect(watcher.closed).toBe(true);
    expect(t.names()).not.toContain("Wat");
    expect(t.at.room.participantCount).toBe(1);
    // No block asked: nothing kept, the host's count stays 0.
    expect(t.host.last("blocked")).toMatchObject({ count: 0 });
  });

  it("opens a seated player's seat before the game starts, and their old seat token opens nothing", async () => {
    const t = await table();
    const ann = await t.join("Ann", { seatKey: ANN_KEY });
    await t.assign("s2", ann);
    const oldToken = ann.last("seat-token")!.token;
    expect(t.holder("s2")).toBe(ann.id);
    const rev = t.host.last("lobby")!.rev;

    await t.remove(t.host, ann);
    expect(ann.last("closed")).toMatchObject({ reason: "removed" });
    expect(t.holder("s2")).toBeUndefined();
    expect(t.host.last("lobby")!.rev).toBeGreaterThan(rev);

    // Not kept out: back under the same name with the old token and key, and the seat stays open.
    const back = await t.rejoin("Ann", { seatKey: ANN_KEY, seatTokens: [oldToken] });
    expect(back.welcomed).toBe(true);
    expect(t.holder("s2")).toBeUndefined();
    expect(back.socket.of("seat-token")).toHaveLength(0);
    // Told there is nothing of theirs on another device.
    expect(back.socket.last("seat-elsewhere")!.seats).toEqual([]);
  });

  it("is the host's alone, and never for oneself, the host or an unknown id", async () => {
    const t = await table();
    const ann = await t.join("Ann", { seatKey: ANN_KEY });
    const bea = await t.join("Bea", { seatKey: BEA_KEY });
    await t.remove(ann, bea);
    expect(ann.last("refused")).toMatchObject({ reason: "not-allowed" });
    expect(bea.closed).toBe(false);
    expect(t.names()).toContain("Bea");

    await t.remove(t.host, t.host);
    expect(t.host.last("refused")).toMatchObject({ reason: "not-allowed" });
    await t.remove(ann, t.host);
    expect(ann.last("refused")).toMatchObject({ reason: "not-allowed" });
    expect(t.host.closed).toBe(false);

    await t.remove(t.host, "nobody");
    expect(t.host.last("refused")).toMatchObject({ reason: "no-such-participant" });
    expect(t.at.room.participantCount).toBe(3);
  });

  it("with block, refuses a later hello by seat key under a new name, even with a seat token", async () => {
    const t = await table();
    const ann = await t.join("Ann", { seatKey: ANN_KEY });
    await t.assign("s2", ann);
    const token = ann.last("seat-token")!.token;
    await t.remove(t.host, ann, true);
    expect(t.host.last("blocked")).toEqual({ v: 1, ch: "room", kind: "blocked", count: 1 });

    for (const extra of [{ seatKey: ANN_KEY }, { seatKey: ANN_KEY, seatTokens: [token] }]) {
      const again = await t.rejoin("Somebody Else", extra);
      expect(again.kept).toBe(true);
      expect(again.welcomed).toBe(false);
      expect(again.socket.attachment).toBeNull();
    }
    expect(t.names()).not.toContain("Somebody Else");
    // Someone else is let in.
    expect((await t.rejoin("Bea", { seatKey: BEA_KEY })).welcomed).toBe(true);
  });

  it("with block, refuses by the server pass's player, and a hello with no seat key at all", async () => {
    const t = await table();
    const ann = await t.join("Ann", { player: "P".repeat(20) });
    await t.remove(t.host, ann, true);
    expect((await t.rejoin("New Name", { player: "P".repeat(20) })).kept).toBe(true);
    // A watch link's hello (no name, no seat key) is judged too.
    expect((await t.rejoin("Other", { player: "Q".repeat(20) })).welcomed).toBe(true);
  });

  it("with block, refuses by network address, but never the host or a holder of the host token", async () => {
    const t = await table();
    const ann = await t.join("Ann", { address: "1.2.3.4" });
    await t.remove(t.host, ann, true);
    expect((await t.rejoin("New Name", { address: "1.2.3.4" })).kept).toBe(true);
    expect((await t.rejoin("Elsewhere", { address: "5.6.7.8" })).welcomed).toBe(true);
    // The block's address matches the host's own device (same network): the host's token is let in.
    const ann2 = await t.join("Ann2", { address: "9.9.9.9" });
    await t.remove(t.host, ann2, true);
    const hostAgain = await t.rejoin("Hosty", { token: TOKEN, address: "9.9.9.9" });
    expect(hostAgain.welcomed).toBe(true);
    // The host's own address was never kept, so a second device there is let in too.
    expect((await t.rejoin("Hosty phone", { address: "9.9.9.9" })).welcomed).toBe(true);
    // A host token holder is let in even when the address was kept (an address block made while the host was elsewhere).
    const ann3 = await t.join("Ann3", { address: "8.8.8.8" });
    await t.remove(hostAgain.socket, ann3, true);
    expect((await t.rejoin("Hosty away", { token: TOKEN, address: "8.8.8.8" })).welcomed).toBe(true);
  });

  it("spares a player already seated behind a blocked address, but still turns away new joiners there", async () => {
    const t = await table();
    const bea = await t.join("Bea", { seatKey: BEA_KEY, address: "1.2.3.4" });
    await t.assign("s2", bea);
    const beaToken = bea.last("seat-token")!.token;
    const ann = await t.join("Ann", { address: "1.2.3.4" });
    await t.remove(t.host, ann, true);
    expect(bea.closed).toBe(false);
    expect(t.host.last("blocked")).toMatchObject({ count: 1 });

    // Bea drops and comes back with her seat token, then with her seat key alone: her seat is still hers.
    await t.at.room.close(bea);
    const byToken = await t.rejoin("Bea", { seatTokens: [beaToken], address: "1.2.3.4" });
    expect(byToken.welcomed).toBe(true);
    expect(t.holder("s2")).toBe(byToken.socket.id);
    await t.at.room.close(byToken.socket);
    const byKey = await t.rejoin("Bea", { seatKey: BEA_KEY, address: "1.2.3.4" });
    expect(byKey.welcomed).toBe(true);
    // A new joiner behind that address, with no seat of theirs, is still turned away; so is the person put out.
    expect((await t.rejoin("Cy", { address: "1.2.3.4" })).kept).toBe(true);
    expect((await t.rejoin("Cy", { seatKey: "c".repeat(43), address: "1.2.3.4" })).kept).toBe(true);
    expect((await t.rejoin("Ann", { address: "1.2.3.4" })).kept).toBe(true);
  });

  describe("seats held by a dropped connection", () => {
    it("with a sync identity: a seat its holder's dropped phone keeps opens when the laptop is kept out", async () => {
      const t = await table();
      const phone = await t.join("Ann", { seatKey: ANN_KEY, address: "1.2.3.4" });
      await t.assign("s2", phone);
      const token = phone.last("seat-token")!.token;
      await t.at.room.close(phone);
      expect(t.holder("s2")).toBe(phone.id);
      const laptop = await t.join("Ann", { seatKey: ANN_KEY, address: "5.6.7.8" });
      await t.remove(t.host, laptop, true);
      // The dropped phone's seat is open, its token is nothing, and the phone is refused.
      expect(t.holder("s2")).toBeUndefined();
      expect((await t.rejoin("Ann", { seatKey: ANN_KEY })).kept).toBe(true);
      // The phone's token alone (its address was never kept) is let in as anyone, and holds nothing.
      const byToken = await t.rejoin("Ann", { seatTokens: [token], address: "1.2.3.4" });
      expect(byToken.welcomed).toBe(true);
      expect(t.holder("s2")).toBeUndefined();
    });

    it("with no sync identity, behind one address: the device key finds the dropped seat, and the old token opens nothing", async () => {
      const t = await table();
      const DEVICE = "d".repeat(22);
      const ann = await t.join("Ann", { deviceKey: DEVICE, address: "1.2.3.4" });
      await t.assign("s2", ann);
      const token = ann.last("seat-token")!.token;
      await t.at.room.close(ann);
      // Back on the same device as a plain watcher (no token), then put out and kept out.
      const again = await t.join("Ann", { deviceKey: DEVICE, address: "1.2.3.4" });
      await t.remove(t.host, again, true);
      expect(t.holder("s2")).toBeUndefined();
      // Another device behind the same address, with the old seat token: the seat is gone, so the address is refused.
      expect((await t.rejoin("Ann", { deviceKey: "e".repeat(22), seatTokens: [token], address: "1.2.3.4" })).kept).toBe(
        true,
      );
    });

    it("never opens the host's own seat, whatever the person put out shares with the host", async () => {
      const t = await table();
      const HOST_KEY = "h".repeat(43);
      const hostAgain = await t.rejoin("Hosty", { token: TOKEN, seatKey: HOST_KEY, player: "H".repeat(20) });
      await t.send(hostAgain.socket, { kind: "seat-assign", seat: "s3", participant: hostAgain.socket.id });
      const seatHolder = () => hostAgain.socket.last("lobby")!.seats.find((x) => x.id === "s3")!.holder;
      const twin = await t.join("Twin", { seatKey: HOST_KEY, player: "H".repeat(20) });
      await t.remove(hostAgain.socket, twin, true);
      expect(twin.closed).toBe(true);
      // Nothing the host is known by was kept: nothing identifies the twin, so the host is told so.
      expect(hostAgain.socket.last("blocked")).toMatchObject({ unmatched: true });
      expect(seatHolder()).toBe(hostAgain.socket.id);
      expect((await t.rejoin("Hosty", { token: TOKEN, seatKey: HOST_KEY, player: "H".repeat(20) })).welcomed).toBe(
        true,
      );
      expect((await t.rejoin("Twin again", { seatKey: HOST_KEY, player: "H".repeat(20) })).welcomed).toBe(true);
    });
  });

  it("refuses a hello that arrives while the block is still being written, and a failed write lifts it", async () => {
    const t = await table();
    const DEVICE = "d".repeat(22);
    const ann = await t.join("Ann", { deviceKey: DEVICE });
    // Hold the block's write: the room counts the block from the moment the host asks, not once it is stored.
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    const put = t.storage.put.bind(t.storage) as (
      key: string | Record<string, unknown>,
      value?: unknown,
    ) => Promise<void>;
    let fail = false;
    t.storage.put = (async (key: string | Record<string, unknown>, value?: unknown) => {
      await held;
      if (fail) throw new Error("storage down");
      return put(key, value);
    }) as typeof t.storage.put;
    const removing = t.remove(t.host, ann, true);
    await new Promise((r) => setTimeout(r, 5));
    const late = await t.rejoin("Ann again", { deviceKey: DEVICE });
    expect(late.kept).toBe(true);
    expect(late.welcomed).toBe(false);
    release();
    await removing;
    expect(t.host.last("blocked")).toMatchObject({ count: 1 });

    // The same with a write that fails: nothing is kept afterwards.
    const t2 = await table();
    const bea = await t2.join("Bea", { deviceKey: DEVICE });
    t2.storage.failing = true;
    await t2.remove(t2.host, bea, true);
    t2.storage.failing = false;
    expect(t2.host.last("refused")).toMatchObject({ reason: "not-saved" });
    expect((await t2.rejoin("Bea", { deviceKey: DEVICE })).welcomed).toBe(true);
  });

  it("keeps two people out behind one address as two, and the first still cannot return from another address", async () => {
    const t = await table();
    const ann = await t.join("Ann", { deviceKey: "d".repeat(22), address: "1.2.3.4" });
    const bea = await t.join("Bea", { deviceKey: "e".repeat(22), address: "1.2.3.4" });
    await t.remove(t.host, ann, true);
    t.clock.now += 10_000;
    await t.remove(t.host, bea, true);
    expect(t.host.last("blocked")).toEqual({ v: 1, ch: "room", kind: "blocked", count: 2 });
    expect(t.storage.map.get("blocked")).toHaveLength(2);
    // Ann, from another network, with her device key: still out.
    expect((await t.rejoin("Ann", { deviceKey: "d".repeat(22), address: "5.6.7.8" })).kept).toBe(true);
    expect((await t.rejoin("Bea", { deviceKey: "e".repeat(22), address: "5.6.7.8" })).kept).toBe(true);
  });

  it("never sends the seat's device hash or a participant's deviceIdent to anyone", async () => {
    const t = await table();
    const DEVICE = "d".repeat(22);
    const ann = await t.join("Ann", { deviceKey: DEVICE, seatKey: ANN_KEY });
    await t.assign("s2", ann);
    const bea = await t.join("Bea");
    const hash = await sha256Hex(DEVICE);
    for (const socket of [t.host, ann, bea]) {
      const wire = JSON.stringify(socket.sent);
      expect(wire).not.toContain(hash);
      expect(wire).not.toContain("deviceIdent");
    }
    // The seat did record it (so the room can find a dropped player's seat), and the roster and welcome carry no copy.
    expect(JSON.stringify(t.storage.map.get("lobby"))).toContain(hash);
    expect(ann.last("welcome")!.you).not.toHaveProperty("deviceIdent");
    expect(t.host.last("roster")!.participants.every((p) => !("deviceIdent" in p))).toBe(true);
    expect(t.host.last("lobby")!.seats.every((seat) => !("device" in seat))).toBe(true);
  });

  it("judges again a hello that was part-way in at the password door when the block landed", async () => {
    const t = await table();
    const DEVICE = "d".repeat(22);
    const ann = await t.join("Ann", { deviceKey: DEVICE });
    const ticket = await lock(t);
    const door = parkAtTheDoor();
    const caps = ["watch", "chat", "seats", "room-password"];
    const parked = t.join("Ann again", { deviceKey: DEVICE, roomTicket: ticket, caps });
    await door.arrived;
    // The hello was judged (nothing kept yet) and waits at the door; the block lands now.
    await t.remove(t.host, ann, true);
    expect(t.host.last("blocked")).toMatchObject({ count: 1 });
    door.release();
    const late = await parked;
    expect(late.last("closed")).toMatchObject({ reason: "removed" });
    expect(late.last("welcome")).toBeUndefined();
    expect(late.attachment).toBeNull();
    expect(t.at.room.participantCount).toBe(1);
  });

  it("judges again a hello whose first judgment was part-way through hashing when a block landed", async () => {
    const t = await table();
    const DEVICE = "d".repeat(22);
    const zed = await t.join("Zed", { deviceKey: "z".repeat(22), address: "4.4.4.4" });
    await t.remove(t.host, zed, true);
    t.clock.now += 10_000;
    const ann = await t.join("Ann", { deviceKey: DEVICE, address: "1.2.3.4" });
    // The hello's first judgment (against a row that holds Zed) stops while it hashes the address.
    let release!: () => void;
    let reached!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    const arrived = new Promise<void>((resolve) => (reached = resolve));
    const real = crypto.subtle.digest.bind(crypto.subtle) as (...args: unknown[]) => Promise<ArrayBuffer>;
    let armed = true;
    vi.spyOn(crypto.subtle, "digest").mockImplementation((async (...args: unknown[]) => {
      if (armed && new TextDecoder().decode(args[1] as Uint8Array).startsWith("ip:")) {
        armed = false;
        reached();
        await held;
      }
      return real(...args);
    }) as never);
    const knocking = t.join("Ann again", { deviceKey: DEVICE, address: "5.5.5.5" });
    await arrived;
    await t.remove(t.host, ann, true);
    release();
    const late = await knocking;
    expect(late.last("closed")).toMatchObject({ reason: "removed" });
    expect(late.attachment).toBeNull();
    expect(t.at.room.participantCount).toBe(1);
  });

  it("puts out a hello of the same device that is let in while the removal is still looking", async () => {
    const t = await table();
    const DEVICE = "d".repeat(22);
    const ann = await t.join("Ann", { deviceKey: DEVICE, address: "1.2.3.4" });
    const ticket = await lock(t);
    const door = parkAtTheDoor();
    const caps = ["watch", "chat", "seats", "room-password"];
    const parked = t.join("Ann again", { deviceKey: DEVICE, roomTicket: ticket, caps });
    await door.arrived;
    // The removal has found Ann's connections; its first address hash is held until the parked hello is in the room.
    const real = crypto.subtle.digest.bind(crypto.subtle) as (...args: unknown[]) => Promise<ArrayBuffer>;
    let armed = true;
    vi.spyOn(crypto.subtle, "digest").mockImplementation((async (...args: unknown[]) => {
      const text = new TextDecoder().decode(args[1] as Uint8Array);
      if (armed && text.startsWith("ip:")) {
        armed = false;
        door.release();
        for (let i = 0; i < 500 && t.at.room.participantCount < 3; i += 1) await new Promise((r) => setTimeout(r, 1));
        expect(t.at.room.participantCount).toBe(3);
      }
      return real(...args);
    }) as never);
    await t.remove(t.host, ann, true);
    const late = await parked;
    expect(ann.closed).toBe(true);
    expect(late.closed).toBe(true);
    expect(late.last("closed")).toMatchObject({ reason: "removed" });
    expect(t.at.room.participantCount).toBe(1);
  });

  it("takes the table of a kept-out table host from their dropped connection, and their old table token opens nothing", async () => {
    const t = await table();
    const BO_KEY = "o".repeat(43);
    const BO_DEVICE = "o".repeat(22);
    const bo = await t.join("Bo", { seatKey: BO_KEY, deviceKey: BO_DEVICE, address: "7.7.7.7" });
    await t.send(t.host, {
      kind: "lobby-set",
      settings: { mode: "epic", playMode: "host", multiSeat: true, askToSit: true, mods: [] },
      tables: [
        { id: "t1", name: "One", pod: "pa" },
        { id: "t2", name: "Two", pod: "pb" },
      ],
      seats: [
        { id: "s1", label: "H1", table: "t1", player: "p1" },
        { id: "s3", label: "H3", table: "t2", player: "p1" },
      ],
    });
    await t.assign("s1", t.host);
    await t.assign("s3", bo);
    await t.send(t.host, {
      kind: "lobby-set",
      tables: [
        { id: "t1", name: "One", pod: "pa", host: t.host.id },
        { id: "t2", name: "Two", pod: "pb", host: bo.id },
      ],
    });
    const tableToken = bo.last("table-host-token")!.token;
    const tableRow = () =>
      (t.storage.map.get("lobby") as { tables: { id: string; host?: string; hostTokenHash?: string }[] }).tables.find(
        (x) => x.id === "t2",
      )!;
    expect(tableRow()).toMatchObject({ host: bo.id });
    expect(tableRow().hostTokenHash).toBeDefined();

    // Their phone's connection drops (the table keeps its host); the host puts out the person's laptop.
    await t.at.room.close(bo);
    const laptop = await t.join("Bo", { seatKey: BO_KEY, deviceKey: BO_DEVICE, address: "8.8.8.8" });
    await t.remove(t.host, laptop, true);
    expect(tableRow().host).toBeUndefined();
    expect(tableRow().hostTokenHash).toBeUndefined();
    const back = await t.rejoin("Bo", { deviceKey: BO_DEVICE, tableTokens: [tableToken], address: "7.7.7.7" });
    expect(back.kept).toBe(true);
    expect(back.welcomed).toBe(false);
  });

  it("tells the host when nothing identifies the person put out, and not otherwise", async () => {
    const t = await table();
    const ghost = await t.join("Ghost");
    await t.remove(t.host, ghost, true);
    expect(ghost.closed).toBe(true);
    expect(t.host.last("blocked")).toEqual({ v: 1, ch: "room", kind: "blocked", count: 0, unmatched: true });
    const ann = await t.join("Ann", { deviceKey: "d".repeat(22) });
    await t.remove(t.host, ann, true);
    expect(t.host.last("blocked")).toEqual({ v: 1, ch: "room", kind: "blocked", count: 1 });
  });

  it("does not spare a seat key or device key the host kept out, whatever address they come from", async () => {
    const t = await table();
    const ann = await t.join("Ann", { seatKey: ANN_KEY, deviceKey: "d".repeat(22), address: "1.2.3.4" });
    await t.assign("s2", ann);
    await t.remove(t.host, ann, true);
    expect((await t.rejoin("Ann", { seatKey: ANN_KEY, address: "5.6.7.8" })).kept).toBe(true);
    expect((await t.rejoin("Ann", { deviceKey: "d".repeat(22), address: "5.6.7.8" })).kept).toBe(true);
  });

  describe("by the device key (a guest with no sync identity, no pass, and the host's own address)", () => {
    const DEVICE = "d".repeat(22);
    const OTHER_DEVICE = "e".repeat(22);

    it("keeps them out under a new name, lets another device in, and unblock lets them back", async () => {
      const t = await table();
      const ann = await t.join("Ann", { deviceKey: DEVICE, address: "9.9.9.9" });
      await t.remove(t.host, ann, true);
      expect(t.host.last("blocked")).toMatchObject({ count: 1 });
      const again = await t.rejoin("Somebody Else", { deviceKey: DEVICE, address: "9.9.9.9" });
      expect(again.kept).toBe(true);
      expect(again.welcomed).toBe(false);
      expect(t.names()).not.toContain("Somebody Else");
      // Same network, other device: let in (the address was never kept).
      expect((await t.rejoin("Bea", { deviceKey: OTHER_DEVICE, address: "9.9.9.9" })).welcomed).toBe(true);
      // No key at all: nothing to match on.
      expect((await t.rejoin("Keyless", { address: "9.9.9.9" })).welcomed).toBe(true);
      await t.send(t.host, { kind: "participants-unblock" });
      expect((await t.rejoin("Ann", { deviceKey: DEVICE, address: "9.9.9.9" })).welcomed).toBe(true);
    });

    it("never stores the raw key, only its hash", async () => {
      const t = await table();
      const ann = await t.join("Ann", { deviceKey: DEVICE });
      await t.remove(t.host, ann, true);
      const stored = t.storage.map.get("blocked") as { device?: string }[];
      expect(stored[0]!.device).toBe(await sha256Hex(DEVICE));
      expect(JSON.stringify([...t.storage.map.entries()])).not.toContain(DEVICE);
      expect(JSON.stringify(t.host.last("roster"))).not.toContain(await sha256Hex(DEVICE));
    });

    it("puts out the same device's other connections, and never keeps out the host's own device", async () => {
      const t = await table();
      const one = await t.join("Ann", { deviceKey: DEVICE });
      const two = await t.join("Ann", { deviceKey: DEVICE });
      const bea = await t.join("Bea", { deviceKey: OTHER_DEVICE });
      await t.remove(t.host, one, true);
      expect(one.closed).toBe(true);
      expect(two.closed).toBe(true);
      expect(bea.closed).toBe(false);
      // A guest that shares the host's browser (one device key): not kept out, the host's own device never is.
      const shared = await t.rejoin("Hosty", { token: TOKEN, deviceKey: "h".repeat(22) });
      const guest = await t.join("Guest", { deviceKey: "h".repeat(22) });
      await t.remove(shared.socket, guest, true);
      expect((await t.rejoin("Guest again", { deviceKey: "h".repeat(22) })).welcomed).toBe(true);
    });

    it("refuses a malformed key like a malformed seat key, and takes none as no key", async () => {
      const hello = (extra: object) =>
        parseClientMessage(JSON.stringify({ v: 1, ch: "room", kind: "hello", caps: ["watch"], ...extra }));
      expect(hello({ deviceKey: DEVICE })).not.toBeNull();
      expect(hello({})).not.toBeNull();
      expect(hello({ deviceKey: "short" })).toBeNull();
      expect(hello({ deviceKey: 7 })).toBeNull();
    });
  });

  it("with block, also puts out the same person's other connections", async () => {
    const t = await table();
    const phone = await t.join("Ann", { seatKey: ANN_KEY });
    const pc = await t.join("Ann", { seatKey: ANN_KEY });
    const bea = await t.join("Bea", { seatKey: BEA_KEY });
    await t.remove(t.host, phone, true);
    expect(pc.last("closed")).toMatchObject({ reason: "removed" });
    expect(phone.closed && pc.closed).toBe(true);
    expect(bea.closed).toBe(false);
    expect(t.host.last("blocked")!.count).toBe(1);
  });

  it("without block, the person may rejoin straight away", async () => {
    const t = await table();
    const ann = await t.join("Ann", { seatKey: ANN_KEY, address: "1.2.3.4" });
    await t.remove(t.host, ann, false);
    expect((await t.rejoin("Ann", { seatKey: ANN_KEY, address: "1.2.3.4" })).welcomed).toBe(true);
  });

  it("lets the kept-out back in when the host unblocks, and tells only the host the count", async () => {
    const t = await table();
    const ann = await t.join("Ann", { seatKey: ANN_KEY });
    const bea = await t.join("Bea", { seatKey: BEA_KEY });
    await t.remove(t.host, ann, true);
    await t.send(bea, { kind: "participants-unblock" });
    expect(bea.last("refused")).toMatchObject({ reason: "not-allowed" });
    expect((await t.rejoin("Ann", { seatKey: ANN_KEY })).kept).toBe(true);
    expect(bea.of("blocked")).toHaveLength(0);

    await t.send(t.host, { kind: "participants-unblock" });
    expect(t.host.last("blocked")).toMatchObject({ count: 0 });
    expect((await t.rejoin("Ann", { seatKey: ANN_KEY })).welcomed).toBe(true);
  });

  it("tells a host who comes back the count, and a guest nothing", async () => {
    const t = await table();
    const ann = await t.join("Ann", { seatKey: ANN_KEY });
    await t.remove(t.host, ann, true);
    const hostAgain = await t.join("Hosty", { token: TOKEN });
    expect(hostAgain.last("blocked")).toMatchObject({ count: 1 });
    const guest = await t.join("Bea");
    expect(guest.of("blocked")).toHaveLength(0);
  });

  it("keeps the block through a wake, reading its row on the first hello", async () => {
    const t = await table();
    const ann = await t.join("Ann", { seatKey: ANN_KEY, address: "1.2.3.4" });
    await t.remove(t.host, ann, true);
    // Only hashes are stored.
    const stored = JSON.stringify(t.storage.map.get("blocked"));
    expect(stored).not.toContain(ANN_KEY);
    expect(stored).not.toContain("1.2.3.4");
    // Not even the bare hash of the address: it is salted with the room's own random salt, kept in its own row.
    expect(stored).not.toContain(await sha256Hex("ip:1.2.3.4"));
    expect(stored).not.toContain(await sha256Hex("ip:" + clientKey("1.2.3.4")));
    const salt = t.storage.map.get("blockSalt") as string;
    expect(salt).toMatch(/^[0-9a-f]{32}$/);
    const block = (t.storage.map.get("blocked") as { ip?: string }[])[0]!;
    expect(block.ip).toBe(await sha256Hex(`ip:${salt}:${clientKey("1.2.3.4")}`));

    const woken = new GameRoomLogic(t.storage, t.limits, () => t.clock.now);
    const send = (s: RoomSocket, m: object) => woken.message(s, JSON.stringify({ v: 1, ch: "room", ...m }));
    const stranger = new FakeSocket("5.6.7.8");
    await send(stranger, { kind: "hello", caps: ["watch"], name: "Whoever", build: BUILD, seatKey: ANN_KEY });
    expect(stranger.last("closed")).toMatchObject({ reason: "removed" });
    const byAddress = new FakeSocket("1.2.3.4");
    await send(byAddress, { kind: "hello", caps: ["watch"], name: "Whoever", build: BUILD });
    expect(byAddress.last("closed")).toMatchObject({ reason: "removed" });
    const host = new FakeSocket();
    await send(host, { kind: "hello", caps: ["watch"], name: "Hosty", build: BUILD, token: TOKEN });
    expect(host.last("blocked")).toMatchObject({ count: 1 });
  });

  it("keeps the last MAX_BLOCKED_PEOPLE, the oldest dropped", async () => {
    const t = await table();
    for (let i = 0; i < MAX_BLOCKED_PEOPLE + 2; i += 1) {
      const key = String(i).padStart(43, "k");
      const p = await t.join(`P${i}`, { seatKey: key });
      await t.send(t.host, { kind: "participant-remove", participant: p.id, block: true });
      // The room keeps hosts to a burst of lobby messages: refill between removals.
      t.clock.now += 10_000;
    }
    expect(t.host.last("blocked")!.count).toBe(MAX_BLOCKED_PEOPLE);
    expect((await t.rejoin("Old", { seatKey: "0".padStart(43, "k") })).welcomed).toBe(true);
    expect((await t.rejoin("New", { seatKey: String(MAX_BLOCKED_PEOPLE + 1).padStart(43, "k") })).kept).toBe(true);
  });

  it("completes the organizer's reconnect when the read of the blocked row fails", async () => {
    const t = await table();
    const ann = await t.join("Ann", { deviceKey: "d".repeat(22) });
    await t.remove(t.host, ann, true);
    const woken = new GameRoomLogic(t.storage, t.limits, () => t.clock.now);
    const get = t.storage.get.bind(t.storage) as (key: string | string[]) => Promise<unknown>;
    t.storage.get = ((key: string | string[]) =>
      key === "blocked" ? Promise.reject(new Error("storage down")) : get(key)) as typeof t.storage.get;
    const host = new FakeSocket();
    await woken.message(
      host,
      JSON.stringify({ v: 1, ch: "room", kind: "hello", caps: ["watch"], name: "Hosty", build: BUILD, token: TOKEN }),
    );
    expect(host.last("welcome")).toBeDefined();
    expect(host.closed).toBe(false);
  });

  it("changes nothing when the write fails: the person stays, nothing is kept", async () => {
    const t = await table();
    const ann = await t.join("Ann", { seatKey: ANN_KEY });
    await t.assign("s2", ann);
    t.storage.failing = true;
    await t.remove(t.host, ann, true);
    t.storage.failing = false;
    expect(t.host.last("refused")).toMatchObject({ reason: "not-saved" });
    expect(ann.closed).toBe(false);
    expect(t.holder("s2")).toBe(ann.id);
    expect(t.storage.map.get("blocked")).toBeUndefined();
    expect((await t.rejoin("Ann Again", { seatKey: ANN_KEY })).welcomed).toBe(true);
  });

  it("stores the kept-out and the freed seat in one write", async () => {
    const t = await table();
    const ann = await t.join("Ann", { seatKey: ANN_KEY });
    await t.assign("s2", ann);
    const before = t.storage.rowsWritten;
    await t.remove(t.host, ann, true);
    // The lobby row, the blocked row and the room's first salt: three rows, one put.
    expect(t.storage.rowsWritten - before).toBe(3);
    expect(
      (t.storage.map.get("lobby") as { seats: { id: string; holder?: string }[] }).seats.find((s) => s.id === "s2")!
        .holder,
    ).toBeUndefined();
    expect(t.storage.map.get("blocked")).toHaveLength(1);
  });

  describe("once the game has started", () => {
    it("leaves a removed player's seat vacant for the host to take over, as when the player leaves", async () => {
      const t = await table({ start: true });
      const ann = await t.join("Ann", { seatKey: ANN_KEY });
      await t.assign("s2", ann);
      const token = ann.last("seat-token")!.token;
      await t.remove(t.host, ann, true);
      expect(ann.last("closed")).toMatchObject({ reason: "removed" });
      expect(t.holder("s2")).toBeUndefined();
      // Their token and key are spent and they are kept out.
      expect((await t.rejoin("Ann", { seatKey: ANN_KEY, seatTokens: [token] })).kept).toBe(true);
      // The host acts for the seat now.
      await t.send(t.host, { kind: "take-over", seat: "s2" });
      expect(t.host.last("lobby")!.seats.find((s) => s.id === "s2")).toMatchObject({ takenOver: true });
    });

    it("frees the seat too when handover is off (it does not stay reserved for someone put out)", async () => {
      const t = await table({ start: true, handover: false });
      const ann = await t.join("Ann", { seatKey: ANN_KEY });
      await t.assign("s2", ann);
      await t.remove(t.host, ann, false);
      const seat = t.host.last("lobby")!.seats.find((s) => s.id === "s2")!;
      expect(seat.holder).toBeUndefined();
      expect(seat.left).toBeUndefined();
      // Vacant: the host may seat somebody else.
      const bea = await t.join("Bea", { seatKey: BEA_KEY });
      await t.assign("s2", bea);
      expect(t.holder("s2")).toBe(bea.id);
    });

    it("removes a watcher without touching the game", async () => {
      const t = await table({ start: true });
      const watcher = await t.join("Wat");
      const length = t.at.room.logLength();
      await t.remove(t.host, watcher, true);
      expect(watcher.closed).toBe(true);
      expect(t.at.room.logLength()).toBe(length);
    });
  });
});
