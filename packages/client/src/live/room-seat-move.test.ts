import { describe, expect, it, vi } from "vitest";
import { FakeRoomAccess } from "./test-support/fake-room-access.js";
import { LiveRoomController } from "./live-room-controller.js";
import { MemorySeatTokenStore } from "./room-seat-store.js";
import type { RoomState } from "./room-state.js";
import type { RoomSocketDeps, WebSocketLike } from "./room-socket.js";
import { seatMovePageOf } from "../scenes/seat-move-page-model.js";
import { seatKeyFor } from "./seat-key.js";
import { SEAT_ANSWER_MS, SEAT_CLAIM_MS } from "./seat-mover.js";

const CAPS = ["watch", "seats", "seat-move"];

/** Moving a seat between a player's devices (#886), from the device's side: the room is this fake socket. */
class FakeSocket implements WebSocketLike {
  static all: FakeSocket[] = [];
  readyState = 0;
  onopen: ((event: unknown) => void) | null = null;
  onmessage: ((event: { readonly data: unknown }) => void) | null = null;
  onclose: ((event: unknown) => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;
  sent: { ch: string; kind: string; [k: string]: unknown }[] = [];
  constructor(readonly url: string) {
    FakeSocket.all.push(this);
  }
  send(data: string): void {
    this.sent.push(JSON.parse(data));
  }
  close(): void {
    this.readyState = 3;
  }
  say(message: object): void {
    this.onmessage?.({ data: JSON.stringify({ v: 1, ch: "room", ...message }) });
  }
  welcome(caps: string[] = CAPS, id = "me"): void {
    this.readyState = 1;
    this.onopen?.({});
    this.say({
      kind: "welcome",
      you: { id, role: "watcher", name: "Ann" },
      caps,
      participants: [{ id, role: "watcher", name: "Ann", build: BUILD }],
      tables: [],
    });
  }
  lobby(holder: string | null, mods: object[] = []): void {
    this.say({
      kind: "lobby",
      code: "ABC234",
      settings: { playMode: "strict", tableRules: {}, mods, multiSeat: false, chat: true, ...BUILD },
      seats: [{ id: "s1", label: "", ...(holder ? { holder } : {}) }],
    });
  }
  of(kind: string) {
    return this.sent.filter((m) => m.kind === kind);
  }
  /** The room's answer to the claim that went out: its own secret back. */
  grant(seat: string): void {
    this.say({ kind: "seat-token", seat, token: this.of("seat-claim").at(-1)!["token"] });
  }
  drop(): void {
    this.readyState = 3;
    this.onclose?.({ code: 1006 });
  }
}

const BUILD = { appVersion: "1.0.0", contentVersion: "p1" };
const MASTER = new Uint8Array(32).fill(7);
const REFS = [{ seat: "s1", gen: 3 }];
const OFFICIAL = "https://sync.example";
/** The key is made by WebCrypto, off the microtask queue. */
const settle = async (): Promise<void> => {
  for (let i = 0; i < 5; i++) await new Promise((resolve) => setTimeout(resolve, 0));
};

const person = (id: string) => ({ id, role: "watcher", name: "Ann", build: BUILD });

function setup(options: { seatMasterComing?: boolean; seatStore?: MemorySeatTokenStore } = {}) {
  FakeSocket.all = [];
  const states: RoomState[] = [];
  const timers: { run: () => void; live: boolean; ms: number }[] = [];
  const clock = { now: 1_000 };
  // (The official server has no password; here it stands for one that does.)
  const access = new FakeRoomAccess();
  const socket: RoomSocketDeps = {
    WebSocket: FakeSocket,
    setTimer: (run, ms) => {
      const timer = { run, live: true, ms };
      timers.push(timer);
      return timer;
    },
    clearTimer: (timer) => {
      (timer as { live: boolean }).live = false;
    },
    random: () => 0.5,
    access,
  };
  const seatStore = options.seatStore ?? new MemorySeatTokenStore();
  const controller = new LiveRoomController({
    syncUrl: OFFICIAL,
    officialUrl: OFFICIAL,
    watchBase: "https://web.example/",
    onStatus: () => undefined,
    socket,
    now: () => clock.now,
    room: {
      build: BUILD,
      seatStore,
      ...(options.seatMasterComing ? { seatMasterComing: true } : {}),
      onState: (state) => states.push(state),
      onDecks: () => undefined,
      resolveRoomCode: async () => ({ ok: true as const, roomId: "room00000002" }),
    },
  });
  controller.setEnabled(true);
  const join = async (extra: object = {}, target = "ABC234", master: Uint8Array | null = MASTER) => {
    if (master) controller.onRoomCommand({ kind: "seat-master", master });
    controller.onRoomCommand({ kind: "room-join", target, name: "Ann", mods: [], ...extra });
    await settle();
    return FakeSocket.all.at(-1)!;
  };
  const fire = (ms: number) => {
    for (const timer of timers.filter((t) => t.live && t.ms === ms)) {
      timer.live = false;
      timer.run();
    }
  };
  /** The socket dropped: its retry comes due, and the next one is returned. */
  const reconnect = async () => {
    const dropped = FakeSocket.all.at(-1)!;
    for (const timer of timers.filter((x) => x.live && x.ms < SEAT_ANSWER_MS)) timer.run();
    await settle();
    const next = FakeSocket.all.at(-1)!;
    expect(next).not.toBe(dropped);
    return next;
  };
  const last = () => states.at(-1)!.seatMove;
  return { controller, states, timers, clock, seatStore, access, join, fire, reconnect, last };
}

describe("the key shown to the room", () => {
  it("goes in the hello, only to the official server, and only with an identity", async () => {
    const t = setup();
    const socket = await t.join();
    socket.welcome();
    expect(socket.sent[0]).toMatchObject({ kind: "hello", seatKey: await seatKeyFor(MASTER, "room00000002") });
    expect(t.last().byKey).toBe(true);

    const none = setup();
    const plain = await none.join({}, "ABC234", null);
    plain.welcome();
    expect(Object.keys(plain.sent[0]!)).not.toContain("seatKey");
    expect(none.last()).toMatchObject({ available: true, byKey: false });

    const lan = setup();
    const home = await lan.join({ syncUrl: "http://192.168.1.5:8787" });
    home.welcome();
    expect(Object.keys(home.sent[0]!)).not.toContain("seatKey");
  });

  it("waits for a master that main said is coming, but not forever", async () => {
    const t = setup({ seatMasterComing: true });
    t.controller.onRoomCommand({ kind: "room-join", target: "ABC234", name: "Ann" });
    await settle();
    expect(FakeSocket.all).toHaveLength(0);
    t.controller.onRoomCommand({ kind: "seat-master", master: MASTER });
    await settle();
    FakeSocket.all[0]!.welcome();
    expect(FakeSocket.all[0]!.sent[0]).toHaveProperty("seatKey");

    const late = setup({ seatMasterComing: true });
    late.controller.onRoomCommand({ kind: "room-join", target: "ABC234", name: "Ann" });
    await settle();
    late.fire(3000);
    await settle();
    expect(FakeSocket.all).toHaveLength(1);
    // The master comes too late for this room: it was shown no key.
    late.controller.onRoomCommand({ kind: "seat-master", master: MASTER });
    FakeSocket.all[0]!.welcome();
    expect(late.last()).toMatchObject({ available: true, byKey: false });
  });
});

describe("Continue here", () => {
  it("claims the seats the room names, once, and ends when they are here", async () => {
    const t = setup();
    const socket = await t.join({ continueSeat: true });
    expect(t.last().claiming).toBe(true);
    socket.welcome();
    socket.lobby("phone");
    await settle();
    expect(socket.of("seat-claim")).toHaveLength(0);
    socket.say({ kind: "seat-elsewhere", seats: REFS, device: { platform: "android", form: "phone" } });
    await settle();
    expect(socket.of("seat-claim")).toMatchObject([{ seats: REFS }]);
    expect(t.last()).toMatchObject({ claiming: true, elsewhere: { seats: ["s1"], device: { platform: "android" } } });
    socket.say({ kind: "seat-elsewhere", seats: REFS });
    await settle();
    expect(socket.of("seat-claim")).toHaveLength(1);
    await settle();
    socket.grant("s1");
    socket.lobby("me");
    expect(t.last()).toMatchObject({ claiming: false, elsewhere: null, moved: null, problem: null });
  });

  it("is never made without the player asking", async () => {
    const t = setup();
    const socket = await t.join();
    socket.welcome();
    socket.lobby("phone");
    socket.say({ kind: "seat-elsewhere", seats: REFS });
    await settle();
    expect(socket.of("seat-claim")).toHaveLength(0);
    t.controller.onRoomCommand({ kind: "room-seat-claim", mods: [] });
    await settle();
    expect(socket.of("seat-claim")).toMatchObject([{ seats: REFS }]);
  });

  it("is asked again on the next connection when the socket dropped before the answer", async () => {
    const t = setup();
    const first = await t.join({ continueSeat: true });
    first.welcome();
    first.lobby("phone");
    first.say({ kind: "seat-elsewhere", seats: REFS });
    await settle();
    first.drop();
    for (const timer of t.timers.filter((x) => x.live && x.ms < SEAT_ANSWER_MS)) timer.run();
    await settle();
    const second = FakeSocket.all.at(-1)!;
    expect(second).not.toBe(first);
    second.welcome();
    second.lobby("phone");
    const again = [{ seat: "s1", gen: 4 }];
    second.say({ kind: "seat-elsewhere", seats: again });
    await settle();
    expect(second.of("seat-claim")).toMatchObject([{ seats: again }]);
  });

  it("says so when no device has a seat there, or this one has no identity", async () => {
    const t = setup();
    const socket = await t.join({ continueSeat: true });
    socket.welcome();
    socket.lobby(null);
    socket.say({ kind: "seat-elsewhere", seats: [] });
    expect(t.last()).toMatchObject({ claiming: false, problem: { what: "claim", reason: "none" } });

    const none = setup();
    const plain = await none.join({ continueSeat: true }, "ABC234", null);
    plain.welcome();
    plain.lobby("phone");
    expect(none.last()).toMatchObject({ claiming: false, problem: { reason: "no-key" } });
  });

  it("never takes the seat onto a device without the room's mods, or from a room that cannot move one", async () => {
    const mods = [{ id: "fan", version: "1" }];
    const t = setup();
    const socket = await t.join({ continueSeat: true });
    socket.welcome();
    socket.lobby("phone", mods);
    socket.say({ kind: "seat-elsewhere", seats: REFS });
    await settle();
    expect(socket.of("seat-claim")).toHaveLength(0);
    expect(t.last().problem).toMatchObject({ reason: "mods" });
    t.controller.onRoomCommand({ kind: "room-seat-claim", mods });
    await settle();
    expect(socket.of("seat-claim")).toHaveLength(1);

    const old = setup();
    const room = await old.join({ continueSeat: true });
    room.welcome(["watch", "seats"]);
    room.lobby("phone");
    expect(old.last()).toMatchObject({ available: false, problem: { reason: "unsupported" } });
  });

  it("keeps a refused claim out of the lobby's own refusal line", async () => {
    const t = setup();
    const socket = await t.join({ continueSeat: true });
    socket.welcome();
    socket.lobby("phone");
    socket.say({ kind: "seat-elsewhere", seats: REFS });
    await settle();
    socket.say({ kind: "refused", reason: "claimed", rid: socket.of("seat-claim")[0]!["rid"] });
    expect(t.last()).toMatchObject({ claiming: false, problem: { what: "claim", reason: "claimed" } });
    expect(t.states.at(-1)!.refusal).toBeNull();
    t.controller.onRoomCommand({ kind: "room-seat-move-dismiss" });
    expect(t.last().problem).toBeNull();
  });
});

describe("a claim that does not go to plan", () => {
  const claimed = async () => {
    const t = setup();
    const socket = await t.join({ continueSeat: true });
    socket.welcome();
    socket.lobby("phone");
    socket.say({ kind: "seat-elsewhere", seats: REFS });
    return { t, socket };
  };

  it("is asked once however often it is pressed, and gives up when the room never answers", async () => {
    const { t, socket } = await claimed();
    t.controller.onRoomCommand({ kind: "room-seat-claim", mods: [] });
    await settle();
    expect(socket.of("seat-claim")).toHaveLength(1);
    t.fire(SEAT_CLAIM_MS);
    expect(t.last()).toMatchObject({ claiming: false, problem: { what: "claim", reason: "no-answer" } });
  });

  it("does not run out while the player types the server's password, and has its full time after that", async () => {
    const { t, socket } = await claimed();
    socket.readyState = 3;
    socket.onclose?.({ code: 4401 });
    t.fire(SEAT_CLAIM_MS);
    expect(t.last()).toMatchObject({ claiming: true, problem: null });
    t.access.enter(OFFICIAL);
    await settle();
    t.fire(SEAT_CLAIM_MS);
    expect(t.last()).toMatchObject({ claiming: false, problem: { what: "claim", reason: "no-answer" } });
  });

  it("is over at once where this device's own token brings the seat back: the room tells a holder of no other", async () => {
    const t = setup();
    const socket = await t.join({ continueSeat: true });
    socket.welcome();
    socket.lobby("me");
    await settle();
    expect(socket.of("seat-claim")).toHaveLength(0);
    expect(t.last()).toMatchObject({ claiming: false, problem: null, arrived: [] });
  });

  it("is asked again when its token came and the seat had moved on by the next connection", async () => {
    const { t, socket } = await claimed();
    await settle();
    socket.grant("s1");
    socket.drop();
    for (const timer of t.timers.filter((x) => x.live && x.ms < SEAT_ANSWER_MS)) timer.run();
    await settle();
    const second = FakeSocket.all.at(-1)!;
    second.welcome();
    second.lobby("phone");
    second.say({ kind: "seat-elsewhere", seats: [{ seat: "s1", gen: 5 }] });
    await settle();
    expect(second.of("seat-claim")).toHaveLength(1);
    t.fire(SEAT_CLAIM_MS);
    expect(t.last().claiming).toBe(false);
  });

  it("names the seats that came by it, so they count as the player's own", async () => {
    const { t, socket } = await claimed();
    await settle();
    socket.grant("s1");
    socket.lobby("me");
    expect(t.last().arrived).toEqual(["s1"]);
    socket.lobby("pc");
    expect(t.last().arrived).toEqual([]);
    // Given by the host: nothing arrived from another device.
    socket.lobby("me");
    expect(t.last().arrived).toEqual([]);
  });

  it("ends well when the socket drops between the token and the lobby", async () => {
    const { t, socket } = await claimed();
    await settle();
    socket.grant("s1");
    socket.drop();
    for (const timer of t.timers.filter((x) => x.live && x.ms < SEAT_ANSWER_MS)) timer.run();
    await settle();
    const second = FakeSocket.all.at(-1)!;
    second.welcome();
    second.lobby("me");
    await settle();
    expect(second.of("seat-claim")).toHaveLength(0);
    expect(t.last()).toMatchObject({ claiming: false, arrived: ["s1"], problem: null });
    // The seat is here: a later reconnect, whose welcome empties `mySeats` for a moment, must not call it elsewhere.
    second.drop();
    for (const timer of t.timers.filter((x) => x.live && x.ms < SEAT_ANSWER_MS)) timer.run();
    await settle();
    const third = FakeSocket.all.at(-1)!;
    expect(third).not.toBe(second);
    third.welcome();
    expect(t.last().elsewhere).toBeNull();
  });

  it("loses nothing with the answer: the claim's own secret is kept first, and opens the seat again", async () => {
    const t = setup();
    const first = await t.join({}, "ABC234-7K4PQ2", null);
    first.welcome();
    expect(first.sent[0]).toMatchObject({ kind: "hello", seatCode: "7K4PQ2" });
    first.lobby("phone");
    await settle();
    const { token } = first.of("seat-claim")[0] as unknown as { token: string };
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const kept = async () => Object.entries((await t.seatStore.load("room00000002"))?.tokens ?? {});
    expect(await kept()).toEqual([["claim:", token]]);
    // The room stored the move, and the socket died before a word of it came.
    first.drop();
    for (const timer of t.timers.filter((x) => x.live && x.ms < SEAT_ANSWER_MS)) timer.run();
    await settle();
    const second = FakeSocket.all.at(-1)!;
    second.welcome();
    expect(second.sent[0]).toMatchObject({ kind: "hello", seatTokens: [token] });
    second.lobby("me");
    await settle();
    expect(second.of("seat-claim")).toHaveLength(0);
    expect(t.last()).toMatchObject({ claiming: false, problem: null, arrived: ["s1"] });
    expect(await kept()).toEqual([["s1", token]]);
  });

  /** A device that had s1 once, and still keeps its token from then. */
  const withOldToken = async () => {
    const seatStore = new MemorySeatTokenStore();
    const old = "o".repeat(43);
    await seatStore.save({ roomId: "room00000002", tokens: { s1: old }, savedAt: 1_000 });
    const kept = async () => (await seatStore.load("room00000002"))?.tokens;
    return { seatStore, old, kept };
  };

  it.each(["a drop", "a reload"])(
    "knows the seat came by the claim after %s, though an older token for it was still kept here",
    async (how) => {
      const { seatStore, old, kept } = await withOldToken();
      let t = setup({ seatStore });
      const first = await t.join({}, "ABC234-7K4PQ2", null);
      first.welcome();
      first.lobby("phone");
      await settle();
      const claim = first.of("seat-claim")[0]!["token"] as string;
      first.drop();
      let second: FakeSocket;
      if (how === "a drop") second = await t.reconnect();
      else {
        t = setup({ seatStore });
        second = await t.join({}, "ABC234-7K4PQ2", null);
      }
      second.welcome();
      expect(second.sent[0]).toMatchObject({ seatTokens: expect.arrayContaining([old, claim]) });
      // The room had stored the claim: it says which of the two opened the seat.
      second.say({ kind: "seat-token", seat: "s1", token: claim });
      second.lobby("me");
      await settle();
      expect(second.of("seat-claim")).toHaveLength(0);
      expect(t.last()).toMatchObject({ claiming: false, problem: null, arrived: ["s1"] });
      expect(await kept()).toEqual({ s1: claim });
    },
  );

  it("keeps the token that opened the seat when a claim for it was out too, and is refused", async () => {
    const { seatStore, old, kept } = await withOldToken();
    const t = setup({ seatStore });
    const socket = await t.join({}, "ABC234-7K4PQ2", null);
    socket.welcome();
    // Someone else's lobby change comes first: the seat is still under another tab's id, and the claim goes out.
    socket.lobby("tab");
    await settle();
    const [claim] = socket.of("seat-claim");
    socket.say({ kind: "seat-token", seat: "s1", token: old });
    socket.lobby("me");
    socket.say({ kind: "refused", reason: "bad-code", rid: claim!["rid"] });
    await settle();
    expect(await kept()).toMatchObject({ s1: old });
    socket.drop();
    const second = await t.reconnect();
    second.welcome();
    expect(second.sent[0]).toMatchObject({ seatTokens: expect.arrayContaining([old]) });
  });

  it("says nothing false when the seat comes by a claim given up on, pressed again or not", async () => {
    for (const again of [true, false]) {
      const t = setup();
      const first = await t.join({}, "ABC234-7K4PQ2", null);
      first.welcome();
      first.lobby("phone");
      first.drop();
      t.fire(SEAT_CLAIM_MS);
      expect(t.last().problem).toMatchObject({ reason: "no-answer" });
      if (again) t.controller.onRoomCommand({ kind: "room-seat-claim", code: "7K4PQ2", mods: [] });
      for (const timer of t.timers.filter((x) => x.live && x.ms < SEAT_ANSWER_MS)) timer.run();
      await settle();
      const second = FakeSocket.all.at(-1)!;
      second.welcome();
      second.lobby("me");
      await settle();
      expect(second.of("seat-claim")).toHaveLength(0);
      expect(t.last()).toMatchObject({ claiming: false, problem: null, arrived: ["s1"] });
    }
  });

  it("is not sent after a reload whose kept secret has opened the seat", async () => {
    const t = setup();
    const token = "k".repeat(43);
    await t.seatStore.save({ roomId: "room00000002", tokens: { "claim:": token }, savedAt: 1_000 });
    const socket = await t.join({}, "ABC234-7K4PQ2", null);
    socket.welcome();
    expect(socket.sent[0]).toMatchObject({ seatTokens: [token] });
    socket.lobby("me");
    await settle();
    expect(socket.of("seat-claim")).toHaveLength(0);
    expect(t.last()).toMatchObject({ claiming: false, problem: null, arrived: ["s1"] });
  });

  it("does not go out until its secret is saved, and not at all where it cannot be", async () => {
    const t = setup();
    const save = t.seatStore.save.bind(t.seatStore);
    let kept: () => void = () => undefined;
    t.seatStore.save = (record) => new Promise((resolve) => (kept = () => resolve(save(record))));
    const socket = await t.join({}, "ABC234-7K4PQ2", null);
    socket.welcome();
    socket.lobby("phone");
    socket.lobby("phone");
    await settle();
    expect(socket.of("seat-claim")).toHaveLength(0);
    kept();
    await settle();
    expect(socket.of("seat-claim")).toHaveLength(1);

    const hung = setup();
    hung.seatStore.save = () => new Promise(() => undefined);
    const slow = await hung.join({}, "ABC234-7K4PQ2", null);
    slow.welcome();
    slow.lobby("phone");
    await settle();
    expect(slow.of("seat-claim")).toHaveLength(0);
    hung.fire(3_000);
    await settle();
    expect(slow.of("seat-claim")).toHaveLength(0);
    expect(hung.last()).toMatchObject({ claiming: false, problem: { what: "claim", reason: "not-kept" } });

    const full = setup();
    const works = full.seatStore.save;
    full.seatStore.save = () => Promise.reject(new Error("full"));
    const other = await full.join({}, "ABC234-7K4PQ2", null);
    other.welcome();
    other.lobby("phone");
    await settle();
    expect(other.of("seat-claim")).toHaveLength(0);
    expect(full.last()).toMatchObject({ claiming: false, problem: { what: "claim", reason: "not-kept" } });
    // Room was made: the code is unspent, and the next press goes through.
    full.seatStore.save = works;
    full.controller.onRoomCommand({ kind: "room-seat-claim", code: "7K4PQ2", mods: [] });
    await settle();
    expect(other.of("seat-claim")).toHaveLength(1);
    expect(full.last().problem).toBeNull();
  });

  it("saves a seat's token though the claim's own save never ends", async () => {
    const t = setup();
    const keep = t.seatStore.keep.bind(t.seatStore);
    t.seatStore.keep = () => new Promise(() => undefined);
    const socket = await t.join({}, "ABC234-7K4PQ2", null);
    socket.welcome();
    socket.lobby("phone");
    await settle();
    socket.say({ kind: "seat-token", seat: "s1", token: "t".repeat(43) });
    socket.lobby("me");
    await settle();
    t.fire(3_000);
    await settle();
    expect(socket.of("seat-claim")).toHaveLength(0);
    expect((await t.seatStore.load("room00000002"))?.tokens).toEqual({ s1: "t".repeat(43) });
    t.seatStore.keep = keep;
    socket.lobby("phone");
    t.controller.onRoomCommand({ kind: "room-seat-claim", code: "7K4PQ2", mods: [] });
    await settle();
    expect(socket.of("seat-claim")).toHaveLength(1);
  });

  it("sends only the newest claim, on the newest connection, once a slow save is done", async () => {
    const t = setup();
    const saves: (() => void)[] = [];
    t.seatStore.save = () => new Promise((resolve) => saves.push(resolve));
    const saved = async () => {
      for (const done of saves.splice(0)) done();
      await settle();
    };
    const first = await t.join({}, "ABC234-7K4PQ2", null);
    first.welcome();
    first.lobby("phone");
    t.controller.onRoomCommand({ kind: "room-seat-claim", code: "ABCDEF", mods: [] });
    for (let i = 0; i < 4; i++) await saved();
    expect(first.of("seat-claim")).toMatchObject([{ code: "ABCDEF" }]);

    const u = setup();
    u.seatStore.save = t.seatStore.save;
    const one = await u.join({}, "ABC234-7K4PQ2", null);
    one.welcome();
    one.lobby("phone");
    one.drop();
    for (let i = 0; i < 4; i++) await saved();
    for (const timer of u.timers.filter((x) => x.live && x.ms < SEAT_ANSWER_MS)) timer.run();
    await settle();
    const two = FakeSocket.all.at(-1)!;
    two.welcome();
    await settle();
    expect([...one.of("seat-claim"), ...two.of("seat-claim")]).toHaveLength(0);
    two.lobby("phone");
    await settle();
    expect(two.of("seat-claim")).toHaveLength(1);

    const v = setup();
    v.seatStore.save = t.seatStore.save;
    const late = await v.join({}, "ABC234-7K4PQ2", null);
    late.welcome();
    late.lobby("phone");
    v.fire(SEAT_CLAIM_MS);
    await saved();
    expect(late.of("seat-claim")).toHaveLength(0);
  });

  it("goes out again with the same secret, since the last one may have been stored", async () => {
    const { t, socket } = await claimed();
    await settle();
    t.fire(SEAT_CLAIM_MS);
    t.controller.onRoomCommand({ kind: "room-seat-claim", mods: [] });
    await settle();
    const [one, two] = socket.of("seat-claim");
    expect(two!["token"]).toBe(one!["token"]);
  });

  it("is asked again with a secret saved before, though storage fails now", async () => {
    const { t, socket } = await claimed();
    await settle();
    t.fire(SEAT_CLAIM_MS);
    t.seatStore.save = () => Promise.reject(new Error("full"));
    t.controller.onRoomCommand({ kind: "room-seat-claim", mods: [] });
    await settle();
    expect(socket.of("seat-claim")).toHaveLength(2);
    expect(t.last().problem).toBeNull();
  });

  it("still names the seat when someone else's lobby change comes first on the new connection", async () => {
    const { t, socket } = await claimed();
    await settle();
    socket.grant("s1");
    socket.drop();
    for (const timer of t.timers.filter((x) => x.live && x.ms < SEAT_ANSWER_MS)) timer.run();
    await settle();
    const second = FakeSocket.all.at(-1)!;
    second.welcome();
    second.lobby("before");
    second.lobby("me");
    expect(t.last()).toMatchObject({ claiming: false, arrived: ["s1"], problem: null });
  });

  it("reports nothing once the seat has come after all", async () => {
    const { t, socket } = await claimed();
    t.fire(SEAT_CLAIM_MS);
    expect(t.last().problem).toMatchObject({ reason: "no-answer" });
    socket.lobby("me");
    expect(t.last().problem).toBeNull();
  });

  it("ends with the room: a room that is gone is all the player is told", async () => {
    const { t, socket } = await claimed();
    socket.say({ kind: "closed", reason: "ended" });
    expect(t.timers.filter((x) => x.live && x.ms === SEAT_CLAIM_MS)).toHaveLength(0);
    expect(t.last()).toMatchObject({ claiming: false, problem: null });
  });

  it("waits for the new connection's lobby, so a seat held all along is not taken for the claim's", async () => {
    const t = setup();
    const seats = (s1: string, s2: string) => ({
      kind: "lobby",
      code: "ABC234",
      settings: { playMode: "strict", tableRules: {}, mods: [], multiSeat: true, chat: true, ...BUILD },
      seats: [
        { id: "s1", label: "", holder: s1 },
        { id: "s2", label: "", holder: s2 },
      ],
    });
    const first = await t.join({}, "ABC234-7K4PQ2", null);
    first.welcome();
    first.say({ kind: "seat-token", seat: "s1", token: "o".repeat(43) });
    first.say(seats("me", "tablet"));
    await settle();
    first.drop();
    for (const timer of t.timers.filter((x) => x.live && x.ms < SEAT_ANSWER_MS)) timer.run();
    await settle();
    const second = FakeSocket.all.at(-1)!;
    second.welcome();
    await settle();
    expect(second.of("seat-claim")).toHaveLength(0);
    second.say(seats("me", "tablet"));
    await settle();
    expect(second.of("seat-claim")).toHaveLength(1);
    expect(t.last().claiming).toBe(true);
    await settle();
    second.say({ kind: "refused", reason: "bad-code", rid: second.of("seat-claim")[0]!["rid"] });
    expect(t.last()).toMatchObject({ claiming: false, problem: { reason: "bad-code" } });
  });

  it("is still made by a device that holds another seat already", async () => {
    const t = setup();
    const socket = await t.join({}, "ABC234-7K4PQ2", null);
    socket.welcome();
    const both = (s2: string) =>
      socket.say({
        kind: "lobby",
        code: "ABC234",
        settings: { playMode: "strict", tableRules: {}, mods: [], multiSeat: true, chat: true, ...BUILD },
        seats: [
          { id: "s1", label: "", holder: "me" },
          { id: "s2", label: "", holder: s2 },
        ],
      });
    socket.say({ kind: "seat-token", seat: "s1", token: "o".repeat(43) });
    both("tablet");
    await settle();
    expect(socket.of("seat-claim")).toMatchObject([{ code: "7K4PQ2" }]);
    both("tablet");
    expect(t.last().claiming).toBe(true);
    both("me");
    expect(t.last()).toMatchObject({ claiming: false, arrived: ["s2"] });
  });

  it("keeps saying where the seat is through a reconnect", async () => {
    const t = setup();
    const first = await t.join();
    first.welcome();
    first.lobby("phone");
    first.say({ kind: "seat-elsewhere", seats: REFS });
    first.drop();
    for (const timer of t.timers.filter((x) => x.live && x.ms < SEAT_ANSWER_MS)) timer.run();
    await settle();
    const second = FakeSocket.all.at(-1)!;
    second.welcome();
    second.lobby("phone");
    expect(t.last().elsewhere).toMatchObject({ seats: ["s1"] });
    second.say({ kind: "seat-elsewhere", seats: [] });
    expect(t.last().elsewhere).toBeNull();
  });
});

describe("a claim code", () => {
  it("is asked for again after a drop, and says so when none comes", async () => {
    const t = setup();
    const first = await t.join();
    first.welcome();
    first.lobby("me");
    t.controller.onRoomCommand({ kind: "room-seat-code" });
    first.drop();
    for (const timer of t.timers.filter((x) => x.live && x.ms < SEAT_ANSWER_MS)) timer.run();
    await settle();
    const second = FakeSocket.all.at(-1)!;
    second.welcome();
    second.lobby("me");
    expect(second.of("seat-code-request")).toHaveLength(1);
    t.fire(SEAT_ANSWER_MS);
    expect(t.last().problem).toMatchObject({ what: "code", reason: "no-answer" });
    t.controller.onRoomCommand({ kind: "room-seat-code" });
    expect(second.of("seat-code-request")).toHaveLength(2);
  });

  it("in the join target is claimed as soon as the lobby is known", async () => {
    const t = setup();
    const socket = await t.join({}, "ABC234-7K4PQ2", null);
    socket.welcome();
    await settle();
    expect(socket.of("seat-claim")).toHaveLength(0);
    socket.lobby("phone");
    await settle();
    expect(socket.of("seat-claim")).toMatchObject([{ code: "7K4PQ2" }]);
  });

  it("is shown to the holder with its link, until it runs out", async () => {
    const t = setup();
    const socket = await t.join();
    socket.welcome();
    socket.lobby("me");
    t.controller.onRoomCommand({ kind: "room-seat-code" });
    t.controller.onRoomCommand({ kind: "room-seat-code" });
    expect(socket.of("seat-code-request")).toHaveLength(1);
    socket.say({ kind: "seat-code", code: "7K4PQ2", ttlMs: 300_000 });
    expect(t.last().code).toEqual({
      code: "7K4PQ2",
      until: 301_000,
      link: "https://web.example/#join=ABC234-7K4PQ2",
    });
    t.clock.now = 301_000;
    t.fire(300_000);
    expect(t.last().code).toBeNull();
  });

  /** A device with seat s1 and a code for it on screen, whose socket then dropped and came back with a new id. */
  const droppedWithCode = async () => {
    const t = setup();
    const first = await t.join();
    first.welcome();
    first.lobby("me");
    t.controller.onRoomCommand({ kind: "room-seat-code" });
    first.say({ kind: "seat-code", code: "7K4PQ2", ttlMs: 300_000 });
    const before = t.states.length;
    first.drop();
    const second = await t.reconnect();
    second.welcome(CAPS, "me2");
    return { t, second, before };
  };
  const codeSheet = (room: RoomState) =>
    seatMovePageOf({
      sheet: "code",
      room,
      now: 1_000,
      synced: false,
      official: OFFICIAL,
      copy: "idle",
      hadCode: true,
    });

  it("stays on its sheet through a reconnect, the same code, until the seat is here again", async () => {
    const { t, second, before } = await droppedWithCode();
    expect(t.states.at(-1)).toMatchObject({ mySeats: [], seatMove: { settling: ["s1"] } });
    // Someone else's change comes first: the seat is still under this device's old id.
    second.lobby("me");
    second.lobby("me2");
    expect(t.states.at(-1)).toMatchObject({ mySeats: ["s1"], seatMove: { settling: [] } });
    const pages = t.states.slice(before).map(codeSheet);
    expect(pages.length).toBeGreaterThan(2);
    for (const page of pages) expect(page).toMatchObject({ sheet: "code", needsCode: false });
    for (const state of t.states.slice(before)) expect(state.seatMove.code?.code).toBe("7K4PQ2");
    expect(second.of("seat-code-request")).toHaveLength(0);
  });

  it("is not asked for before the new connection has the seat, and is then", async () => {
    const { t, second } = await droppedWithCode();
    t.controller.onRoomCommand({ kind: "room-seat-code" });
    second.lobby("me");
    expect(second.of("seat-code-request")).toHaveLength(0);
    second.lobby("me2");
    expect(second.of("seat-code-request")).toHaveLength(1);
  });

  it("is spent once someone else has the seat, also when the seat comes back before it would have run out", async () => {
    const { t, second } = await droppedWithCode();
    second.lobby("pc");
    expect(t.last()).toMatchObject({ code: null, settling: [], lost: ["s1"] });
    expect(codeSheet(t.states.at(-1)!)).toMatchObject({ sheet: "notice" });
    second.lobby("me2");
    expect(t.states.at(-1)).toMatchObject({ mySeats: ["s1"], seatMove: { code: null } });
  });
});

describe("two tabs of one browser, which keep their seats in one place", () => {
  it.each(["before", "after"])("keeps the new tab's secret when the old one lets go %s the lobby", async (when) => {
    const { seatStore, ...b } = setup();
    const pc = await b.join({}, "ABC234-7K4PQ2", null);
    pc.welcome();
    const a = setup({ seatStore });
    const phone = await a.join({}, "ABC234", null);
    phone.welcome();
    phone.say({ kind: "seat-token", seat: "s1", token: "o".repeat(43) });
    phone.lobby("me");
    pc.lobby("phone");
    await settle();
    const token = pc.of("seat-claim")[0]!["token"];
    const letGo = async () => {
      phone.say({ kind: "seat-moved", seats: ["s1"] });
      phone.lobby("pc");
      await settle();
    };
    if (when === "before") await letGo();
    expect(Object.values((await seatStore.load("room00000002"))!.tokens)).toContain(token);
    pc.grant("s1");
    pc.lobby("me");
    await settle();
    if (when === "after") await letGo();
    expect((await seatStore.load("room00000002"))!.tokens).toEqual({ s1: token });
    // Reloaded, the new tab still opens its seat.
    const again = await setup({ seatStore }).join({}, "ABC234", null);
    again.welcome();
    expect(again.sent[0]).toMatchObject({ kind: "hello", seatTokens: [token] });
  });
});

describe("a tab that opened a seat with the secret another tab has too", () => {
  it("still has it after a reload, though the other tab has let go", async () => {
    const a = setup();
    const { seatStore } = a;
    const token = "o".repeat(43);
    const first = await a.join({}, "ABC234", null);
    first.welcome();
    first.say({ kind: "seat-token", seat: "s1", token });
    first.lobby("me");
    await settle();
    const second = await setup({ seatStore }).join({}, "ABC234", null);
    second.welcome();
    expect(second.sent[0]).toMatchObject({ seatTokens: [token] });
    // The room gave the seat to the second tab, which is here.
    first.say({ kind: "roster", participants: [person("me"), person("tab2")] });
    first.lobby("tab2");
    first.lobby("tab2");
    // Something else to save must not take it out after all.
    first.say({ kind: "seat-token", seat: "s9", token: "n".repeat(43) });
    await settle();
    expect((await seatStore.load("room00000002"))!.tokens).toMatchObject({ s1: token });
    // The first tab itself does not ask for the seat again.
    first.drop();
    for (const timer of a.timers.filter((x) => x.live && x.ms < SEAT_ANSWER_MS)) timer.run();
    await settle();
    const back = FakeSocket.all.at(-1)!;
    back.welcome();
    expect(back.sent[0]!["seatTokens"] ?? []).not.toContain(token);
  });

  it("shares one claim secret with a tab that asks at the same moment, and has it after an answer that never came", async () => {
    const a = setup();
    const { seatStore } = a;
    const b = setup({ seatStore });
    const one = await a.join({}, "ABC234", null);
    const two = await b.join({}, "ABC234", null);
    for (const socket of [one, two]) {
      socket.welcome();
      socket.lobby("phone");
    }
    await settle();
    for (const tab of [a, b]) tab.controller.onRoomCommand({ kind: "room-seat-claim", code: "7K4PQ2", mods: [] });
    await settle();
    const token = one.of("seat-claim")[0]!["token"];
    expect(two.of("seat-claim")).toMatchObject([{ token }]);
    // The first tab's claim went through and it was told so; the second then took the seat over, unanswered.
    one.grant("s1");
    one.lobby("me");
    await settle();
    one.say({ kind: "seat-moved", seats: ["s1"] });
    one.lobby("tab2");
    await settle();
    const again = await setup({ seatStore }).join({}, "ABC234", null);
    again.welcome();
    expect(again.sent[0]!["seatTokens"]).toContain(token);
  });

  it("makes a new claim secret once another tab has spent the one it knew", async () => {
    const t = setup();
    const socket = await t.join({}, "ABC234", null);
    socket.welcome();
    socket.lobby("phone");
    const claim = async () => {
      t.controller.onRoomCommand({ kind: "room-seat-claim", code: "7K4PQ2", mods: [] });
      await settle();
    };
    await claim();
    const first = socket.of("seat-claim")[0]!["token"] as string;
    socket.say({ kind: "refused", reason: "bad-code", rid: socket.of("seat-claim")[0]!["rid"] });
    await t.seatStore.save({ roomId: "room00000002", tokens: { s1: first }, savedAt: 1_000 }, { "claim:": first });
    await claim();
    expect(socket.of("seat-claim")).toHaveLength(2);
    expect(socket.of("seat-claim")[1]!["token"]).not.toBe(first);
  });

  it.each(["o", "n"])("is not undone by a save that waited while the seat went (its secret: %s)", async (theirs) => {
    const t = setup();
    const socket = await t.join({}, "ABC234", null);
    socket.welcome();
    const save = t.seatStore.save.bind(t.seatStore);
    socket.say({ kind: "seat-token", seat: "s1", token: "o".repeat(43) });
    socket.lobby("me");
    await settle();
    // One save hangs; the next waits behind it while another tab takes the seat.
    t.seatStore.save = () => new Promise(() => undefined);
    socket.say({ kind: "seat-token", seat: "s8", token: "x".repeat(43) });
    await settle();
    t.seatStore.save = save;
    socket.say({ kind: "seat-token", seat: "s9", token: "y".repeat(43) });
    await save({ roomId: "room00000002", tokens: { s1: theirs.repeat(43) }, savedAt: 1_000 });
    socket.say({ kind: "seat-moved", seats: ["s1"] });
    t.fire(3_000);
    await settle();
    expect((await t.seatStore.load("room00000002"))!.tokens).toMatchObject({
      s1: theirs.repeat(43),
      s9: "y".repeat(43),
    });
  });

  it.each([true, false])(
    "outlives saves still under way when the seat goes (the answer came: %s)",
    async (answered) => {
      const t = setup();
      const socket = await t.join({}, "ABC234", null);
      socket.welcome();
      socket.lobby("phone");
      t.controller.onRoomCommand({ kind: "room-seat-claim", code: "7K4PQ2", mods: [] });
      await settle();
      const token = socket.of("seat-claim")[0]!["token"] as string;
      const save = t.seatStore.save.bind(t.seatStore);
      const going: (() => void)[] = [];
      t.seatStore.save = (...args) => new Promise((resolve) => going.push(() => resolve(save(...args))));
      // Won and lost again before the first save ends: another tab claimed with this same secret right after.
      socket.say({ kind: "seat-token", seat: "s9", token: "y".repeat(43) });
      await settle();
      if (answered) socket.grant("s1");
      socket.lobby("me");
      socket.say({ kind: "seat-moved", seats: ["s1"] });
      socket.lobby("tab2");
      await settle();
      for (let i = 0; i < 5; i++) {
        for (const done of going.splice(0)) done();
        await settle();
      }
      const kept = (await t.seatStore.load("room00000002"))!.tokens;
      expect(Object.values(kept)).toContain(token);
    },
  );

  it("is saved though the store fails at first and nothing else comes to be saved", async () => {
    const t = setup();
    const socket = await t.join({}, "ABC234", null);
    socket.welcome();
    vi.spyOn(t.seatStore, "save").mockRejectedValueOnce(new Error("did not answer"));
    socket.say({ kind: "seat-token", seat: "s1", token: "o".repeat(43) });
    await settle();
    expect((await t.seatStore.load("room00000002"))!.tokens).toEqual({ s1: "o".repeat(43) });
  });

  it("is still shown to the room when the store did not answer at first", async () => {
    const seatStore = new MemorySeatTokenStore();
    await seatStore.save({ roomId: "room00000002", tokens: { s1: "o".repeat(43) }, savedAt: 1_000 });
    vi.spyOn(seatStore, "load").mockRejectedValueOnce(new Error("did not open"));
    const socket = await setup({ seatStore }).join({}, "ABC234", null);
    socket.welcome();
    expect(socket.sent[0]).toMatchObject({ seatTokens: ["o".repeat(43)] });
  });

  it("claims with the secret another tab's claim left behind", async () => {
    const t = setup();
    const token = "k".repeat(43);
    const socket = await t.join({}, "ABC234", null);
    socket.welcome();
    socket.lobby("phone");
    await t.seatStore.save({ roomId: "room00000002", tokens: { "claim:": token }, savedAt: 1_000 });
    t.controller.onRoomCommand({ kind: "room-seat-claim", code: "7K4PQ2", mods: [] });
    await settle();
    expect(socket.of("seat-claim")).toMatchObject([{ token }]);
  });
});

describe("the device the seat left", () => {
  it("stops using its token, is told where the seat went, and can take it back", async () => {
    const t = setup();
    const socket = await t.join();
    socket.welcome();
    socket.say({ kind: "seat-token", seat: "s1", token: "t".repeat(32) });
    socket.lobby("me");
    await settle();
    expect(Object.keys((await t.seatStore.load("room00000002"))?.tokens ?? {})).toEqual(["s1"]);
    socket.say({ kind: "seat-moved", seats: ["s1"], device: { platform: "windows", form: "desktop" } });
    socket.lobby("pc");
    socket.say({ kind: "seat-elsewhere", seats: REFS, device: { platform: "windows", form: "desktop" } });
    await settle();
    // Left in the store, spent: were it another tab's too, that tab would need it there.
    expect(Object.keys((await t.seatStore.load("room00000002"))?.tokens ?? {})).toEqual(["s1"]);
    expect(t.states.at(-1)!.mySeats).toEqual([]);
    expect(t.last()).toMatchObject({ moved: { seats: ["s1"], device: { platform: "windows" } } });
    t.controller.onRoomCommand({ kind: "room-seat-claim", mods: [] });
    await settle();
    expect(socket.of("seat-claim")).toMatchObject([{ seats: REFS }]);
    socket.lobby("me");
    expect(t.last()).toMatchObject({ moved: null, elsewhere: null, claiming: false });
  });
});

describe("a device that was off the air when its seat went", () => {
  const seated = async () => {
    const t = setup();
    const first = await t.join({}, "ABC234", null);
    first.welcome();
    first.say({ kind: "seat-token", seat: "s1", token: "o".repeat(43) });
    first.lobby("me");
    first.drop();
    for (const timer of t.timers.filter((x) => x.live && x.ms < SEAT_ANSWER_MS)) timer.run();
    await settle();
    const second = FakeSocket.all.at(-1)!;
    expect(second).not.toBe(first);
    second.welcome(CAPS, "me2");
    return { t, second };
  };

  it("is not in its seat while the room could not store that it is back, until a connection that is", async () => {
    const { t, second } = await seated();
    expect(t.last().settling).toEqual(["s1"]);
    // Someone else's change can come first, and says nothing of it.
    second.lobby("me");
    expect(t.last().settling).toEqual(["s1"]);
    second.say({ kind: "refused", reason: "not-saved" });
    second.lobby("me");
    // It is still the player's seat, with nothing to be played from it.
    expect(t.last()).toMatchObject({ kept: ["s1"], settling: [], lost: null });
    second.drop();
    const third = await t.reconnect();
    third.welcome(CAPS, "me3");
    expect(t.last().settling).toEqual(["s1"]);
    third.lobby("me3");
    expect(t.states.at(-1)).toMatchObject({ mySeats: ["s1"], seatMove: { settling: [] } });
  });

  it("stays at its Epic table, with the game it follows, through a reconnect and when the seat moves away", async () => {
    const t = setup();
    const feed = { postMessage: vi.fn(), close: vi.fn(), onmessage: null };
    const gone = () => feed.postMessage.mock.calls.some(([message]) => (message as { kind: string }).kind === "gone");
    const say = (socket: FakeSocket, holder: string) =>
      socket.say({
        kind: "lobby",
        code: "ABC234",
        settings: { playMode: "host", mode: "epic", tableRules: {}, mods: [], multiSeat: false, chat: true, ...BUILD },
        tables: ["t1", "t2"].map((id) => ({ id, name: id, pod: "a" })),
        seats: [
          { id: "s1", label: "", table: "t2", holder },
          { id: "s2", label: "", table: "t1", holder: "zed" },
        ],
      });
    const first = await t.join({}, "ABC234", null);
    first.welcome();
    say(first, "me");
    expect(t.states.at(-1)).toMatchObject({ tableId: "t2", epic: { myTable: "t2" } });
    t.controller.onRoomCommand({ kind: "room-follow", port: feed as never, feedId: 1 });
    first.drop();
    const second = await t.reconnect();
    const before = t.states.length;
    second.welcome(CAPS, "me2");
    second.say({ kind: "refused", reason: "not-saved" });
    say(second, "me");
    say(second, "me2");
    const since = t.states.slice(before);
    expect(since.some((state) => state.mySeats.length === 0)).toBe(true);
    expect(since.map((state) => [state.tableId, state.epic?.myTable])).toEqual(since.map(() => ["t2", "t2"]));
    // Asked for by name: the room does not have it in its seat yet.
    expect(second.of("follow").map((message) => message["tables"])).toEqual([["t2"]]);
    // On the player's other device now: this one has no table of its own, and goes on watching the same game.
    say(second, "pc");
    second.say({ kind: "seat-moved", seats: ["s1"] });
    expect(t.states.at(-1)).toMatchObject({ tableId: "t2", epic: { myTable: null } });
    expect(gone()).toBe(false);
    // Until its player picks another table.
    t.controller.onRoomCommand({ kind: "room-watch-table", table: "t1" });
    expect(t.states.at(-1)).toMatchObject({ tableId: "t1" });
    expect(gone()).toBe(true);
  });

  it("learns it from the lobby", async () => {
    const { t, second } = await seated();
    expect(t.last().lost).toBeNull();
    second.lobby("pc");
    expect(t.last()).toMatchObject({ lost: ["s1"], moved: null, elsewhere: null });
    second.lobby("me2");
    expect(t.last().lost).toBeNull();
  });

  it("waits while the seat is still under its old id, and says nothing of one that nobody holds", async () => {
    const one = await seated();
    one.second.lobby("me");
    expect(one.t.last().lost).toBeNull();
    one.second.lobby("me2");
    expect(one.t.last().lost).toBeNull();
    const two = await seated();
    two.second.lobby("me");
    two.second.lobby("pc");
    expect(two.t.last().lost).toEqual(["s1"]);
    const three = await seated();
    three.second.lobby(null);
    three.second.lobby("pc");
    expect(three.t.last().lost).toBeNull();
  });

  it("says no more of it once the player's own device is known to have it, or nobody has", async () => {
    const { t, second } = await seated();
    second.lobby("pc");
    second.say({ kind: "seat-elsewhere", seats: REFS });
    expect(t.last()).toMatchObject({ lost: null, elsewhere: { seats: ["s1"] } });
    second.lobby(null);
    second.say({ kind: "seat-elsewhere", seats: [] });
    expect(t.last()).toMatchObject({ lost: null, elsewhere: null });
    const other = await seated();
    other.second.lobby("pc");
    other.second.lobby(null);
    expect(other.t.last().lost).toBeNull();
  });

  it("knows itself by every id it has gone by since it last saw the seat here", async () => {
    const { t, second } = await seated();
    // The room put it back as me2, and the socket died before that lobby.
    second.drop();
    for (const timer of t.timers.filter((x) => x.live && x.ms < SEAT_ANSWER_MS)) timer.run();
    await settle();
    const third = FakeSocket.all.at(-1)!;
    expect(third).not.toBe(second);
    third.welcome(CAPS, "me3");
    third.lobby("me2");
    expect(t.last().lost).toBeNull();
    third.lobby("pc");
    expect(t.last().lost).toEqual(["s1"]);
  });
});
