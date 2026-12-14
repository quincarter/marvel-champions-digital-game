import { describe, expect, it } from "vitest";
import { GameRoomLogic, sha256Hex, type RoomSocket } from "./game-room.js";
import type { ChatLine, Participant, ServerMessage } from "./room-protocol.js";
import { MemoryStorage } from "./test-support.js";

const TOKEN = "T".repeat(32);
const BUILD = { appVersion: "1.2.3", contentVersion: "c9" };
const LIMITS = { maxParticipants: 25, maxMessageBytes: 64 * 1024, maxLogBytes: 8 * 1024 * 1024 };

class FakeSocket implements RoomSocket {
  attachment: Participant | null = null;
  readonly got: ServerMessage[] = [];
  closed: string | null = null;
  send(text: string) {
    this.got.push(JSON.parse(text) as ServerMessage);
  }
  close(_code?: number, reason?: string) {
    this.closed ??= reason ?? "";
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
  get id() {
    return this.attachment!.id;
  }
  last<K extends ServerMessage["kind"]>(kind: K) {
    return this.got.findLast((m) => m.kind === kind) as Extract<ServerMessage, { kind: K }> | undefined;
  }
}

async function setUp(limits: Partial<ConstructorParameters<typeof GameRoomLogic>[1]> = {}) {
  let now = 1_000;
  const storage = new MemoryStorage();
  const room = new GameRoomLogic(storage, { ...LIMITS, ...limits }, () => now);
  await room.create(await sha256Hex(TOKEN), now, { code: "K7M2PQ", roomId: "AAAAAAAAAAAA" });
  const send = (socket: FakeSocket, message: object) => room.message(socket, JSON.stringify({ v: 1, ...message }));
  const join = async (name: string, more: object = {}) => {
    const socket = new FakeSocket();
    await send(socket, { ch: "room", kind: "hello", caps: ["watch", "tables"], build: BUILD, name, ...more });
    return socket;
  };
  const host = await join("Hosty", { token: TOKEN });
  const lobby = (more: object) => send(host, { ch: "room", kind: "lobby-set", ...more });
  await lobby({
    settings: { mode: "standard", playMode: "host", multiSeat: false, askToSit: false, chat: true, mods: [] },
    seats: [
      { id: "s1", label: "One", player: "p1" },
      { id: "s2", label: "Two", player: "p2" },
    ],
  });
  const sit = (socket: FakeSocket, seat: string) => send(socket, { ch: "room", kind: "seat-request", seat });
  const say = async (socket: FakeSocket, text: string) => {
    now += 1_000;
    await send(socket, { ch: "chat", kind: "say", text });
  };
  const seats = async () => (await room.adminView())?.seats;
  /** The same room after the server restarted. */
  const restarted = () => new GameRoomLogic(storage, { ...LIMITS, ...limits }, () => now);
  return { room, storage, host, join, send, lobby, sit, say, seats, restarted };
}

describe("an admin removing someone from a room", () => {
  it("tells them so, opens their seat for others, and leaves the rest of the room as it was", async () => {
    const { room, host, join, sit, seats } = await setUp();
    const sam = await join("Sam");
    await sit(sam, "s2");
    expect(await room.adminRemovePerson(sam.id)).toEqual({ name: "Sam", closed: false });
    expect(sam.last("closed")?.reason).toBe("removed");
    expect(sam.closed).toBe("removed");
    expect(await seats()).toEqual([{ id: "s1" }, { id: "s2" }]);
    expect((await room.adminView())?.people.map((p) => p.name)).toEqual(["Hosty"]);
    expect(host.last("lobby")?.seats[1]).not.toHaveProperty("holder");
    expect(host.last("roster")?.participants).toHaveLength(1);
    expect(host.closed).toBeNull();
    const kim = await join("Kim");
    await sit(kim, "s2");
    expect((await seats())?.[1]).toMatchObject({ holderName: "Kim" });
  });

  it("says it before the seat opens, so their game still knows the seat was theirs", async () => {
    const { room, join, sit } = await setUp();
    const sam = await join("Sam");
    await sit(sam, "s2");
    const heard = sam.got.length;
    await room.adminRemovePerson(sam.id);
    expect(sam.got.slice(heard).map((m) => m.kind)).toEqual(["closed"]);
  });

  it("makes the seat's token worthless: they come back as anybody else", async () => {
    const { room, join, sit, seats } = await setUp();
    const sam = await join("Sam");
    await sit(sam, "s2");
    const token = sam.last("seat-token")!.token;
    await room.adminRemovePerson(sam.id);
    await join("Sam", { seatTokens: [token] });
    expect((await seats())?.[1]).toEqual({ id: "s2" });
  });

  it("works on someone who dropped out and still holds a seat, and on someone with none", async () => {
    const { room, join, sit, seats } = await setUp();
    const sam = await join("Sam");
    await sit(sam, "s2");
    const { id } = sam;
    await room.close(sam);
    expect(await room.adminRemovePerson(id)).toEqual({ name: "Sam", closed: false });
    expect((await seats())?.[1]).toEqual({ id: "s2" });
    const eve = await join("Eve");
    expect(await room.adminRemovePerson(eve.id)).toEqual({ name: "Eve", closed: false });
    expect(await room.adminRemovePerson(eve.id)).toBeNull();
  });

  it("closes the room when it is the host, since the game runs on their device", async () => {
    const { room, storage, host, join } = await setUp();
    const sam = await join("Sam");
    expect(await room.adminRemovePerson(host.id)).toEqual({ name: "Hosty", closed: true });
    expect(sam.last("closed")?.reason).toBe("admin");
    expect(storage.map.size).toBe(0);
  });

  it("closes the room for a host who dropped out, unless they are back as somebody new", async () => {
    const { room, storage, host, join, sit, seats } = await setUp();
    await sit(host, "s1");
    const sam = await join("Sam");
    expect(sam.last("lobby")?.seats[0]).not.toHaveProperty("hostGen");
    const { id } = host;
    await room.close(host);
    expect((await seats())?.[0]).toMatchObject({ holder: id, hosts: "room" });
    const back = await join("Hosty", { token: TOKEN });
    expect((await seats())?.[0]).not.toHaveProperty("hosts");
    expect(await room.adminRemovePerson(id)).toEqual({ name: "Hosty", closed: false });
    await sit(back, "s1");
    const again = back.id;
    await room.close(back);
    expect(await room.adminRemovePerson(again)).toEqual({ name: "Hosty", closed: true });
    expect(sam.last("closed")?.reason).toBe("admin");
    expect(storage.map.size).toBe(0);
  });

  it("still knows a dropped host after a reconnect, a change to the seats and a restart of the server", async () => {
    const { room, storage, host, join, send, sit, restarted } = await setUp();
    await sit(host, "s1");
    const { token } = host.last("seat-token")!;
    await room.close(host);
    const back = await join("Hosty", { token: TOKEN, seatTokens: [token] });
    const seats = ["s1", "s2", "s3"].map((id, at) => ({ id, label: id, player: `p${at + 1}` }));
    await send(back, { ch: "room", kind: "lobby-set", seats });
    await room.close(back);
    const woken = restarted();
    expect((await woken.adminView())?.seats[0]).toMatchObject({ holder: back.id, hosts: "room" });
    expect(await woken.adminRemovePerson(back.id)).toEqual({ name: "Hosty", closed: true });
    expect(storage.map.size).toBe(0);
  });

  it("takes an Epic table from its host, whose token no longer opens it", async () => {
    const { room, host, join, lobby, send } = await setUp();
    const sam = await join("Sam");
    const tables = [
      { id: "t1", name: "One", pod: "pa", host: host.id },
      { id: "t2", name: "Two", pod: "pb" },
    ];
    await lobby({
      settings: { mode: "epic", playMode: "host", multiSeat: true, askToSit: true, mods: [] },
      tables,
      seats: [
        { id: "s1", label: "H1", table: "t1", player: "p1" },
        { id: "s2", label: "H2", table: "t2", player: "p1" },
      ],
    });
    await send(host, { ch: "room", kind: "seat-assign", seat: "s1", participant: host.id });
    await send(host, { ch: "room", kind: "seat-assign", seat: "s2", participant: sam.id });
    await lobby({ tables: [tables[0], { ...tables[1], host: sam.id }] });
    const { token } = sam.last("table-host-token")!;
    const { id } = sam;
    await room.close(sam);
    expect((await room.adminView())?.seats[1], "dropped out, and still the table's host").toMatchObject({
      hosts: "table",
    });
    expect(await room.adminRemovePerson(id)).toEqual({ name: "Sam", closed: false });
    const back = await join("Sam", { tableTokens: [token] });
    expect(back.attachment?.role).toBe("watcher");
    expect(host.closed).toBeNull();
  });

  it("changes nothing when the lobby can't be stored", async () => {
    const { room, storage, join, sit, seats } = await setUp();
    const sam = await join("Sam");
    await sit(sam, "s2");
    const put = storage.put.bind(storage);
    storage.put = () => Promise.reject(new Error("disk full"));
    await expect(room.adminRemovePerson(sam.id)).rejects.toThrow();
    storage.put = put;
    expect((await seats())?.[1]).toMatchObject({ holderName: "Sam" });
    expect(sam.closed).toBeNull();
  });
});

describe("an admin and a room's chat", () => {
  it("reads what the room keeps, and takes out one line for everyone, for good", async () => {
    const { room, storage, host, join, say } = await setUp();
    const sam = await join("Sam");
    await say(sam, "hello");
    await say(sam, "nasty");
    await say(host, "now then");
    const lines = (await room.adminChat())!;
    expect(lines.map((line) => line.text)).toEqual(["hello", "nasty", "now then"]);
    const { from, at, text } = lines[1]!;
    expect(await room.adminRemoveChatLine({ from, at, text })).toMatchObject({ name: "Sam", text: "nasty" });
    const left = ["hello", "now then"];
    const textsOf = (said: readonly ChatLine[] | undefined) => said?.map((line) => line.text);
    expect(textsOf(host.last("backlog")?.lines)).toEqual(left);
    expect(textsOf((await join("Kim")).last("backlog")?.lines)).toEqual(left);
    expect(textsOf(storage.map.get("chat") as ChatLine[])).toEqual(left);
    expect(await room.adminRemoveChatLine({ from, at, text })).toBeNull();
  });

  it("has no lines left for someone who comes back after the only one was taken out", async () => {
    const { room, host, join, say } = await setUp({ adminReadsChat: true });
    await say(host, "nasty");
    const [line] = (await room.adminChat())!;
    await room.adminRemoveChatLine(line!);
    expect((await join("Sam")).last("backlog")?.lines).toEqual([]);
  });

  it("is told to players where admins can read it, and only there", async () => {
    const elsewhere = await setUp();
    expect(elsewhere.host.last("welcome")?.caps).not.toContain("admin-reads-chat");
    const here = await setUp({ adminReadsChat: true });
    expect(here.host.last("welcome")?.caps).toContain("admin-reads-chat");
  });

  it("is told to players where the server does not list rooms, and only there", async () => {
    const lists = await setUp({ liveList: true });
    expect(lists.host.last("welcome")?.caps).not.toContain("no-live-list");
    expect((await setUp()).host.last("welcome")?.caps).not.toContain("no-live-list");
    const doesNot = await setUp({ liveList: false });
    expect(doesNot.host.last("welcome")?.caps).toContain("no-live-list");
  });
});

describe("an admin closing a room", () => {
  it("tells everyone and forgets the room", async () => {
    const { room, storage, host, join } = await setUp();
    const sam = await join("Sam");
    expect(await room.adminClose()).toBe(true);
    expect([host, sam].map((socket) => socket.last("closed")?.reason)).toEqual(["admin", "admin"]);
    expect(storage.map.size).toBe(0);
    expect(await room.adminClose()).toBe(false);
    expect(await room.adminChat()).toBeNull();
    expect(await room.adminRemovePerson("anyone")).toBeNull();
  });
});
