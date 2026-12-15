import { describe, expect, test, vi } from "vitest";
import { ROOM_TICKET_LIFETIME_MS, type ServerMessage } from "@mc/sync-worker/room-protocol";
import type { ReplayInfo } from "../replay/replay-session.js";
import type { ReplayOpened, ReplayOpenSource } from "../replay/replay-core.js";
import type { WebSocketLike } from "./room-socket.js";
import type { RoomAccess } from "./room-access.js";
import { FakeRoomAccess } from "./test-support/fake-room-access.js";
import {
  LiveWatcher,
  WATCH_OPEN_TIMEOUT_MS,
  WATCH_WAIT_TIMEOUT_MS,
  type LiveWatchCore,
  type LiveWatcherOptions,
} from "./watch-controller.js";
import type { LiveWatchEvent } from "./watch-events.js";

class FakeSocket implements WebSocketLike {
  static all: FakeSocket[] = [];
  readyState = 1;
  onopen: ((event: unknown) => void) | null = null;
  onmessage: ((event: { readonly data: unknown }) => void) | null = null;
  onclose: ((event: unknown) => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;
  sent: unknown[] = [];
  constructor(readonly url: string) {
    FakeSocket.all.push(this);
  }
  send(data: string): void {
    this.sent.push(JSON.parse(data));
  }
  close(): void {}
  /** The room says something. */
  say(message: object): void {
    this.onmessage?.({ data: JSON.stringify({ v: 1, ...message }) });
  }
}

const info = (length: number, extra: Partial<ReplayInfo> = {}): ReplayInfo =>
  ({ length, total: length, ...extra }) as ReplayInfo;

function fakeCore() {
  let length = 0;
  const calls: string[] = [];
  const core: LiveWatchCore = {
    open: async (source: ReplayOpenSource) => {
      if (source.kind !== "live") throw new Error("not live");
      length = source.commands.length;
      calls.push(`open ${length}`);
      return { cardPool: {}, info: info(length) } as unknown as ReplayOpened;
    },
    liveAppend: (commands) => {
      length += commands.length;
      calls.push(`append ${commands.length}`);
      return info(length);
    },
    liveRewind: (to, adjusted) => {
      length = to;
      calls.push(`rewind ${to}${adjusted ? " adjusted" : ""}`);
      return info(length);
    },
    liveEnd: (_outcome, adjusted) => {
      calls.push(adjusted ? "end adjusted" : "end");
      return info(length, { outcome: {} as never });
    },
  };
  return { core, calls };
}

const welcome = {
  ch: "room",
  kind: "welcome",
  you: { id: "w", role: "watcher" },
  caps: ["watch"],
  participants: [{ id: "w", role: "watcher" }],
  tables: [{ id: "t1", hostConnected: true, commands: 2, ended: false, hasHeader: true }],
};
const log = (commands: unknown[]) => ({
  ch: "game",
  kind: "log",
  table: "t1",
  header: { h: 1 },
  commands,
  checksums: {},
});

function watcher(openTimeoutMs?: number, access?: RoomAccess, extra: Partial<LiveWatcherOptions> = {}) {
  FakeSocket.all = [];
  const { core, calls } = fakeCore();
  const events: LiveWatchEvent[] = [];
  const timers: (() => void)[] = [];
  const delays: number[] = [];
  const w = new LiveWatcher({
    core,
    baseUrl: "http://sync",
    roomId: "A".repeat(12),
    packs: [],
    emit: (event) => events.push(event),
    ...(openTimeoutMs ? { openTimeoutMs } : {}),
    ...extra,
    deps: {
      WebSocket: FakeSocket as never,
      setTimer: (run, ms) => (delays.push(ms), timers.push(run)),
      clearTimer: () => undefined,
      random: () => 0.5,
      ...(access ? { access } : {}),
    },
  });
  const socket = () => FakeSocket.all.at(-1)!;
  return { w, calls, events, socket, timers, delays };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("LiveWatcher", () => {
  test("joins as a watcher with no token, opens on the log, then follows appends, a rewind and the end", async () => {
    const { w, calls, events, socket } = watcher();
    const opening = w.open();
    const s = socket();
    expect(s.url).toBe(`ws://sync/room/${"A".repeat(12)}/ws`);
    s.onopen?.({});
    expect(s.sent[0]).toEqual({ v: 1, ch: "room", kind: "hello", caps: ["watch"] });
    s.say(welcome);
    s.say(log([1, 2]));
    const opened = await opening;
    expect(opened.info.length).toBe(2);
    // The presence the room reported while opening arrives once the game is open.
    expect(events).toEqual([{ type: "presence", hostConnected: true, watchers: 1 }]);

    s.say({ ch: "game", kind: "commands", table: "t1", from: 2, commands: [3] });
    s.say({ ch: "game", kind: "rewind", table: "t1", to: 1 });
    s.say({ ch: "game", kind: "end", table: "t1", outcome: { result: "defeat" } });
    await flush();
    expect(calls).toEqual(["open 2", "append 1", "rewind 1", "end"]);
    expect(events.slice(1).map((e) => (e.type === "info" ? e.change : e.type))).toEqual(["append", "rewind", "end"]);
    expect(events[1]).toMatchObject({ added: 1 });
    w.dispose();
  });

  test("a locked room (#1454): without a password the open fails asking for it", async () => {
    const { w, socket } = watcher();
    const rejected = w.open().catch((error: unknown) => error);
    socket().onopen?.({});
    socket().say({ ch: "room", kind: "refused", reason: "room-password" });
    expect(await rejected).toMatchObject({ code: "room-password" });
  });

  describe("the door of a locked room (#1454)", () => {
    const EXPIRES = 2_000_000;
    const ticketOf = (n: number, expiresAt = EXPIRES) => ({
      status: 200,
      body: { ticket: `${expiresAt}.tick${n}`, expiresAt },
    });
    type Answer = { status: number; body?: unknown; headers?: Record<string, string> };

    /** A watcher with a typed password on a server that knows room passwords, and a door that answers in turn. */
    function locked(answers: Answer[], without?: "roomPassword" | "roomPasswords") {
      const calls: { url: string; body: unknown; auth: unknown }[] = [];
      const queue = [...answers];
      const clock = { now: 1_000_000 };
      const busy: boolean[] = [];
      const fetchFn = (async (url: string, init?: RequestInit) => {
        calls.push({
          url,
          body: JSON.parse(String(init?.body)),
          auth: (init?.headers as Record<string, string>)?.Authorization,
        });
        const answer = queue.shift() ?? answers.at(-1)!;
        return new Response(JSON.stringify(answer.body ?? {}), {
          status: answer.status,
          ...(answer.headers ? { headers: answer.headers } : {}),
        });
      }) as unknown as typeof fetch;
      const options: Partial<LiveWatcherOptions> = {
        roomPassword: "open sesame",
        roomPasswords: true,
        fetch: fetchFn,
        now: () => clock.now,
        onBusy: (on) => busy.push(on),
      };
      if (without) delete options[without];
      const made = watcher(undefined, undefined, options);
      return { ...made, calls, clock, busy };
    }

    test("a password in hand goes to the door before any socket opens, and the hello carries the ticket, never the password", async () => {
      const { w, socket, calls } = locked([ticketOf(1)]);
      const opening = w.open();
      expect(FakeSocket.all).toHaveLength(0);
      await flush();
      expect(calls).toEqual([
        { url: `http://sync/room/${"A".repeat(12)}/door`, body: { password: "open sesame" }, auth: undefined },
      ]);
      socket().onopen?.({});
      const hello = socket().sent[0] as Record<string, unknown>;
      expect(hello).toMatchObject({ roomTicket: `${EXPIRES}.tick1`, caps: ["watch", "room-password"] });
      expect(JSON.stringify(hello)).not.toContain("open sesame");
      socket().say(welcome);
      socket().say(log([1, 2]));
      expect((await opening).info.length).toBe(2);
    });

    test("a wrong password ends the open as one, so the opener asks again, and nothing connects", async () => {
      const { w, calls } = locked([{ status: 401, body: { reason: "wrong-password" } }]);
      const rejected = w.open().catch((error: unknown) => error);
      expect(await rejected).toMatchObject({ code: "room-password" });
      expect(calls).toHaveLength(1);
      expect(FakeSocket.all).toHaveLength(0);
    });

    test("too many tries from this address end the open as rate-limited, without asking again", async () => {
      const { w, calls } = locked([{ status: 429, body: { reason: "rate-limited", retryAfterMs: 5000 } }]);
      expect(await w.open().catch((error: unknown) => error)).toMatchObject({ code: "rate-limited" });
      expect(calls).toHaveLength(1);
      expect(FakeSocket.all).toHaveLength(0);
    });

    test("no such room, a room with nothing to unlock, a server with rooms off and a dead door end the open as those do", async () => {
      for (const [status, code] of [
        [404, "missing"],
        [409, "missing"],
        [503, "unreachable"],
        [502, "unreachable"],
      ] as const) {
        const { w } = locked([{ status, body: { reason: "x" } }]);
        expect(await w.open().catch((error: unknown) => error)).toMatchObject({ code });
      }
    });

    test("a busy room is asked again after its wait, says so meanwhile, and the open goes on with the ticket", async () => {
      const { w, socket, calls, timers, delays, busy } = locked([
        { status: 429, body: { reason: "room-busy", retryAfterMs: 4000 } },
        ticketOf(1),
      ]);
      const opening = w.open();
      await flush();
      expect(busy).toEqual([true]);
      expect(FakeSocket.all).toHaveLength(0);
      // random is 0.5: the wait is what the room asked, plus half the jitter.
      expect(delays.at(-1)).toBe(4500);
      timers.at(-1)!();
      await flush();
      expect(calls).toHaveLength(2);
      expect(busy).toEqual([true, false]);
      socket().onopen?.({});
      expect(socket().sent[0]).toMatchObject({ roomTicket: `${EXPIRES}.tick1` });
      socket().say(welcome);
      socket().say(log([1]));
      await opening;
    });

    test("a room that stays busy through every retry ends the open as busy", async () => {
      const { w, calls, timers, busy } = locked([{ status: 429, body: { reason: "room-busy", retryAfterMs: 1000 } }]);
      const rejected = w.open().catch((error: unknown) => error);
      for (let i = 0; i < 3; i++) {
        await flush();
        timers.at(-1)!();
      }
      await flush();
      expect(await rejected).toMatchObject({ code: "room-busy" });
      // The first knock and three retries.
      expect(calls).toHaveLength(4);
      expect(busy.at(-1)).toBe(false);
      expect(FakeSocket.all).toHaveLength(0);
    });

    test("the ticket is reused by every reconnect until it lapses: the door is not asked again", async () => {
      const { w, socket, calls, timers } = locked([ticketOf(1)]);
      const opening = w.open();
      await flush();
      socket().onopen?.({});
      socket().say(welcome);
      socket().say(log([1]));
      await opening;
      socket().onclose?.({ code: 1006 });
      timers.at(-1)!();
      socket().onopen?.({});
      expect(socket().sent[0]).toMatchObject({ roomTicket: `${EXPIRES}.tick1` });
      expect(calls).toHaveLength(1);
      w.dispose();
    });

    test("a refusal while holding a ticket (the password changed) goes back to the door with the remembered password", async () => {
      const { w, socket, calls, timers, events } = locked([ticketOf(1), ticketOf(2, EXPIRES + 1)]);
      const opening = w.open();
      await flush();
      socket().onopen?.({});
      socket().say(welcome);
      socket().say(log([1]));
      await opening;
      socket().onclose?.({ code: 1006 });
      timers.at(-1)!();
      const refused = socket();
      refused.onopen?.({});
      refused.say({ ch: "room", kind: "refused", reason: "room-password" });
      await flush();
      expect(calls.map((c) => c.body)).toEqual([{ password: "open sesame" }, { password: "open sesame" }]);
      expect(socket()).not.toBe(refused);
      socket().onopen?.({});
      expect(socket().sent[0]).toMatchObject({ roomTicket: `${EXPIRES + 1}.tick2` });
      expect(events.some((event) => event.type === "failed")).toBe(false);
      w.dispose();
    });

    test("a ticket about to lapse is not sent: the refused hello sends the watcher back to the door", async () => {
      const { w, socket, calls, timers, clock } = locked([ticketOf(1), ticketOf(2, EXPIRES + 3_600_000)]);
      const opening = w.open();
      await flush();
      socket().onopen?.({});
      socket().say(welcome);
      socket().say(log([1]));
      await opening;
      clock.now = 1_000_000 + ROOM_TICKET_LIFETIME_MS - 1_000;
      socket().onclose?.({ code: 1006 });
      timers.at(-1)!();
      const stale = socket();
      stale.onopen?.({});
      expect(stale.sent[0]).not.toHaveProperty("roomTicket");
      stale.say({ ch: "room", kind: "refused", reason: "room-password" });
      await flush();
      expect(calls).toHaveLength(2);
      socket().onopen?.({});
      expect(socket().sent[0]).toMatchObject({ roomTicket: `${EXPIRES + 3_600_000}.tick2` });
      w.dispose();
    });

    test("a device clock an hour fast or slow still sends its ticket: the end is counted from receipt, not the server's time", async () => {
      // Fast: the server's `expiresAt` is already behind this device's clock (1_000_000). Slow: it is hours ahead.
      for (const expiresAt of [500_000, 1_000_000 + 40_000_000]) {
        FakeSocket.all.length = 0;
        const { w, socket, calls } = locked([ticketOf(1, expiresAt)]);
        const opening = w.open();
        await flush();
        socket().onopen?.({});
        expect(socket().sent[0]).toMatchObject({ roomTicket: `${expiresAt}.tick1` });
        socket().say(welcome);
        socket().say(log([1]));
        await opening;
        expect(calls).toHaveLength(1);
        w.dispose();
      }
    });

    test("a refusal of a hello that carried no ticket is not a refused fresh ticket: the door is gone through again", async () => {
      const { w, socket, calls, timers, clock } = locked([ticketOf(1), ticketOf(2)]);
      const opening = w.open();
      await flush();
      socket().onopen?.({});
      socket().say(welcome);
      socket().say(log([1]));
      await opening;
      // The ticket lapsed on this device's clock while the socket was down.
      clock.now += ROOM_TICKET_LIFETIME_MS;
      socket().onclose?.({ code: 1006 });
      timers.at(-1)!();
      const stale = socket();
      stale.onopen?.({});
      expect(stale.sent[0]).not.toHaveProperty("roomTicket");
      stale.say({ ch: "room", kind: "refused", reason: "room-password" });
      await flush();
      expect(calls).toHaveLength(2);
      w.dispose();
    });

    test("the server's own password gate at the door ends the open asking for it, and a block ends it blocked", async () => {
      for (const [answer, code] of [
        [{ status: 401, body: { reason: "password" } }, "password"],
        [{ status: 403, body: { reason: "blocked" } }, "blocked"],
      ] as const) {
        const { w } = locked([answer]);
        const rejected = w.open().catch((error: unknown) => error);
        await flush();
        expect(await rejected).toMatchObject({ code });
      }
    });

    test("a ticket refused right after it was got is not looped on: the opener is told to ask the viewer again", async () => {
      const { w, socket, calls } = locked([ticketOf(1)]);
      const rejected = w.open().catch((error: unknown) => error);
      await flush();
      socket().onopen?.({});
      socket().say({ ch: "room", kind: "refused", reason: "room-password" });
      expect(await rejected).toMatchObject({ code: "room-password" });
      expect(calls).toHaveLength(1);
    });

    test("a refusal with no password in hand, or on a server without the room-password capability, asks the opener", async () => {
      for (const without of ["roomPassword", "roomPasswords"] as const) {
        const { w, socket, calls } = locked([ticketOf(1)], without);
        const rejected = w.open().catch((error: unknown) => error);
        await flush();
        // Neither goes to the door: it needs both the password and a server that has doors.
        expect(calls).toHaveLength(0);
        socket().onopen?.({});
        socket().say({ ch: "room", kind: "refused", reason: "room-password" });
        expect(await rejected).toMatchObject({ code: "room-password" });
      }
    });
  });

  test("a new server password while watching: says so, and follows on once it is entered (#1457)", async () => {
    const access = new FakeRoomAccess();
    const { w, calls, events, socket } = watcher(undefined, access);
    const opening = w.open();
    await flush();
    socket().onopen?.({});
    socket().say(welcome);
    socket().say(log([1, 2]));
    await opening;
    socket().onclose?.({ code: 4401 });
    await flush();
    const asked = () => events.filter((event) => event.type === "locked").map((event) => event.locked);
    expect(asked()).toEqual([true]);
    expect(events).not.toContainEqual({ type: "failed" });
    access.enter("http://sync");
    await flush();
    expect(asked()).toEqual([true, false]);
    socket().onopen?.({});
    socket().say(welcome);
    socket().say(log([1, 2, 3]));
    await flush();
    expect(calls.at(-1), "the game as it stands now").toBe("open 3");
    w.dispose();
  });

  test("hands the host's adjusted flag on a rewind and on the end to the replay (#909)", async () => {
    const { w, calls, socket } = watcher();
    const opening = w.open();
    const s = socket();
    s.onopen?.({});
    s.say(welcome);
    s.say(log([1, 2]));
    await opening;
    s.say({ ch: "game", kind: "rewind", table: "t1", to: 2, adjusted: true });
    s.say({ ch: "game", kind: "end", table: "t1", outcome: { result: "defeat" }, adjusted: true });
    await flush();
    expect(calls).toEqual(["open 2", "rewind 2 adjusted", "end adjusted"]);
    w.dispose();
  });

  test("reads a log that arrives in parts: the first opens, the rest append", async () => {
    const { w, calls, socket } = watcher();
    const opening = w.open();
    const s = socket();
    s.onopen?.({});
    s.say(welcome);
    s.say(log([1, 2]));
    s.say({ ch: "game", kind: "commands", table: "t1", from: 2, commands: [3, 4] });
    await opening;
    await flush();
    expect(calls).toEqual(["open 2", "append 2"]);
    w.dispose();
  });

  test("a commands batch that skips ahead reconnects for a fresh log, which resets the replay", async () => {
    const { w, calls, events, socket } = watcher();
    const opening = w.open();
    const first = socket();
    first.onopen?.({});
    first.say(welcome);
    first.say(log([1, 2]));
    await opening;
    first.say({ ch: "game", kind: "commands", table: "t1", from: 9, commands: [10] });
    await flush();
    const second = socket();
    expect(second).not.toBe(first);
    second.onopen?.({});
    second.say(welcome);
    second.say(log([1, 2, 3, 4]));
    await flush();
    expect(calls).toEqual(["open 2", "open 4"]);
    expect(events.at(-1)).toMatchObject({ type: "info", change: "reset" });
    w.dispose();
  });

  test("a room that closes before it has a game, or is not known, is gone; one that never answers is unreachable", async () => {
    const closed = watcher();
    const a = closed.w.open();
    closed.socket().onopen?.({});
    closed.socket().say(welcome);
    closed.socket().say({ ch: "room", kind: "closed", reason: "idle" });
    await expect(a).rejects.toMatchObject({ code: "missing" });

    const silent = watcher(50);
    const b = silent.w.open();
    silent.timers[0]!();
    await expect(b).rejects.toMatchObject({ code: "unreachable" });

    const unknown = watcher();
    const c = unknown.w.open();
    unknown.socket().onopen?.({});
    unknown.socket().onclose?.({ code: 1011, reason: "no such room" });
    await expect(c).rejects.toMatchObject({ code: "missing" });

    // It answered, then its game never came.
    const slow = watcher();
    const d = slow.w.open();
    slow.socket().onopen?.({});
    slow.socket().say(welcome);
    await flush();
    for (const run of [...slow.timers]) run();
    await expect(d).rejects.toMatchObject({ code: "missing" });
  });

  test("a damaged header fails the open", async () => {
    const { w, socket } = watcher();
    const core: LiveWatchCore = {
      open: vi.fn().mockRejectedValue(Object.assign(new Error("damaged"), { code: "damaged" })),
    } as never;
    const bad = new LiveWatcher({
      core,
      baseUrl: "http://sync",
      roomId: "A".repeat(12),
      packs: [],
      emit: () => undefined,
      deps: { WebSocket: FakeSocket as never, setTimer: () => 0, clearTimer: () => undefined, random: () => 0.5 },
    });
    void w;
    void socket;
    const opening = bad.open();
    const s = FakeSocket.all.at(-1)!;
    s.onopen?.({});
    s.say(welcome);
    s.say(log([]));
    await expect(opening).rejects.toMatchObject({ code: "damaged" });
  });

  test("a reset that cannot be opened, or an append the core refuses, stops following and says so", async () => {
    for (const breakIt of ["open", "append"] as const) {
      const { w, events, socket } = watcher();
      const real = fakeCore().core;
      let opens = 0;
      const core: LiveWatchCore = {
        ...real,
        open: async (source) => {
          if (breakIt === "open" && ++opens === 2) throw new Error("damaged");
          return real.open(source);
        },
        liveAppend: (commands, checksums) => {
          if (breakIt === "append") throw new Error("too many commands");
          return real.liveAppend(commands, checksums);
        },
      };
      const wrapped = new LiveWatcher({
        core,
        baseUrl: "http://sync",
        roomId: "A".repeat(12),
        packs: [],
        emit: (event) => events.push(event),
        deps: { WebSocket: FakeSocket as never, setTimer: () => 0, clearTimer: () => undefined, random: () => 0.5 },
      });
      void w;
      void socket;
      const opening = wrapped.open();
      const s = FakeSocket.all.at(-1)!;
      s.onopen?.({});
      s.say(welcome);
      s.say(log([1, 2]));
      await opening;
      s.say(
        breakIt === "open" ? log([1, 2, 3]) : { ch: "game", kind: "commands", table: "t1", from: 2, commands: [3] },
      );
      await flush();
      expect(events.at(-1)).toEqual({ type: "failed" });
      // Stopped: nothing after it is applied.
      s.say({ ch: "game", kind: "commands", table: "t1", from: 3, commands: [4] });
      await flush();
      expect(events.filter((e) => e.type === "failed")).toHaveLength(1);
    }
  });

  test("a full room is its own failure, and a room with no game started is waited for longer", async () => {
    const full = watcher();
    const a = full.w.open();
    full.socket().onopen?.({});
    full.socket().say({ ch: "room", kind: "refused", reason: "full" });
    await expect(a).rejects.toMatchObject({ code: "full" });

    const waiting = watcher();
    const b = waiting.w.open();
    waiting.socket().onopen?.({});
    waiting.socket().say({ ...welcome, tables: [{ ...welcome.tables[0], hasHeader: false, commands: 0 }] });
    await flush();
    // The clock was restarted, so the first (short) timer's callback is no longer the live one.
    expect(waiting.timers.length).toBe(2);
    waiting.socket().say(log([1]));
    await expect(b).resolves.toBeDefined();
    waiting.w.dispose();
  });

  test("being turned away as full, or finding the room gone, after the game opened says the feed is lost", async () => {
    const full = watcher();
    const a = full.w.open();
    const s = full.socket();
    s.onopen?.({});
    s.say(welcome);
    s.say(log([1]));
    await a;
    s.say({ ch: "room", kind: "refused", reason: "full" });
    await flush();
    expect(full.events.at(-1)).toEqual({ type: "failed" });

    const gone = watcher();
    const b = gone.w.open();
    const first = gone.socket();
    first.onopen?.({});
    first.say(welcome);
    first.say(log([1]));
    await b;
    first.onclose?.({ code: 1006 });
    gone.timers.at(-1)!();
    gone.socket().onclose?.({ code: 1011 });
    await flush();
    expect(gone.events.at(-1)).toEqual({ type: "failed" });
  });

  test("disposing a watcher that is still opening settles its open", async () => {
    const { w } = watcher();
    const opening = w.open();
    w.dispose();
    await expect(opening).rejects.toMatchObject({ code: "missing" });
  });

  test("tells the host the room closed once the game is open", async () => {
    const { w, events, socket } = watcher();
    const opening = w.open();
    const s = socket();
    s.onopen?.({});
    s.say(welcome);
    s.say(log([1]));
    await opening;
    s.say({ ch: "room", kind: "closed", reason: "ended" } satisfies Partial<ServerMessage>);
    await flush();
    expect(events.at(-1)).toEqual({ type: "closed", reason: "ended" });
  });
});

describe("LiveWatcher on a room worker's feed (issue #880)", () => {
  function feedWatcher() {
    FakeSocket.all = [];
    const { core, calls } = fakeCore();
    const events: LiveWatchEvent[] = [];
    const posted: unknown[] = [];
    const feed = {
      onmessage: null as ((event: { readonly data: unknown }) => void) | null,
      postMessage: (m: unknown) => void posted.push(m),
      close: vi.fn(),
    };
    const w = new LiveWatcher({
      core,
      baseUrl: "http://sync",
      roomId: "A".repeat(12),
      packs: [],
      feed,
      emit: (event) => events.push(event),
    });
    const say = (message: unknown) =>
      feed.onmessage?.({ data: { kind: "server", message: { v: 1, ...(message as object) } } });
    return { w, calls, events, posted, feed, say };
  }

  test("opens and follows what the feed delivers, with no socket of its own", async () => {
    const { w, calls, say, feed } = feedWatcher();
    const opening = w.open();
    say(welcome);
    say(log([1, 2]));
    await opening;
    say({ ch: "game", kind: "commands", table: "t1", from: 2, commands: [3] });
    await flush();
    expect(calls).toEqual(["open 2", "append 1"]);
    expect(FakeSocket.all).toHaveLength(0);
    w.dispose();
    expect(feed.close).toHaveBeenCalled();
  });

  test("asks the worker for the game again on a gap", async () => {
    const { w, say, posted } = feedWatcher();
    const opening = w.open();
    say(log([1, 2]));
    await opening;
    say({ ch: "game", kind: "commands", table: "t1", from: 9, commands: [3] });
    await flush();
    expect(posted).toEqual([{ kind: "resync" }]);
    w.dispose();
  });
});

describe("LiveWatcher hello device", () => {
  test("a watcher's own hello carries the device it was given, and none otherwise", () => {
    for (const device of [{ platform: "web", form: "phone" } as const, undefined]) {
      FakeSocket.all = [];
      const { core } = fakeCore();
      const w = new LiveWatcher({
        core,
        baseUrl: "http://sync",
        roomId: "A".repeat(12),
        packs: [],
        emit: () => undefined,
        ...(device ? { device } : {}),
        deps: {
          WebSocket: FakeSocket as never,
          setTimer: () => undefined,
          clearTimer: () => undefined,
          random: () => 0.5,
        },
      });
      void w.open().catch(() => undefined);
      FakeSocket.all.at(-1)!.onopen?.({});
      expect(FakeSocket.all.at(-1)!.sent[0]).toEqual({
        v: 1,
        ch: "room",
        kind: "hello",
        caps: ["watch"],
        ...(device ? { device } : {}),
      });
      w.dispose();
    }
  });

  test("only a self-hosted room server's hello also says it knows room passwords (#1454)", () => {
    FakeSocket.all = [];
    const { core } = fakeCore();
    const w = new LiveWatcher({
      core,
      baseUrl: "http://room-server",
      roomId: "A".repeat(12),
      packs: [],
      emit: () => undefined,
      roomPasswords: true,
      deps: {
        WebSocket: FakeSocket as never,
        setTimer: () => undefined,
        clearTimer: () => undefined,
        random: () => 0.5,
      },
    });
    void w.open().catch(() => undefined);
    FakeSocket.all.at(-1)!.onopen?.({});
    expect(FakeSocket.all.at(-1)!.sent[0]).toMatchObject({ caps: ["watch", "room-password"] });
    w.dispose();
  });
});

describe("LiveWatcher hello name (#1021)", () => {
  test("a watch link's hello says the viewer's online name when given, so a room game's lobby lets it in", () => {
    for (const name of ["Gareth", undefined]) {
      FakeSocket.all = [];
      const { core } = fakeCore();
      const w = new LiveWatcher({
        core,
        baseUrl: "http://sync",
        roomId: "A".repeat(12),
        packs: [],
        emit: () => undefined,
        ...(name ? { name } : {}),
        deps: {
          WebSocket: FakeSocket as never,
          setTimer: () => undefined,
          clearTimer: () => undefined,
          random: () => 0.5,
        },
      });
      void w.open().catch(() => undefined);
      FakeSocket.all.at(-1)!.onopen?.({});
      expect(FakeSocket.all.at(-1)!.sent[0]).toEqual({
        v: 1,
        ch: "room",
        kind: "hello",
        caps: ["watch"],
        ...(name ? { name } : {}),
      });
      w.dispose();
    }
  });
});

describe("LiveWatcher table (#1021)", () => {
  test("a link to an Epic room's other table follows that table alone, and opens its log", async () => {
    FakeSocket.all = [];
    const { core, calls } = fakeCore();
    const w = new LiveWatcher({
      core,
      baseUrl: "http://sync",
      roomId: "A".repeat(12),
      packs: [],
      emit: () => undefined,
      table: "t2",
      deps: {
        WebSocket: FakeSocket as never,
        setTimer: () => undefined,
        clearTimer: () => undefined,
        random: () => 0.5,
      },
    });
    const opened = w.open();
    const socket = FakeSocket.all.at(-1)!;
    socket.onopen?.({});
    expect(socket.sent[0]).toMatchObject({ kind: "hello", caps: ["watch"], follow: ["t2"] });
    // The first table's log is not the one asked for; the second's opens the watch.
    socket.say({ ch: "game", kind: "log", table: "t1", header: {}, commands: [{ type: "pass" }] });
    socket.say({
      ch: "game",
      kind: "log",
      table: "t2",
      header: {},
      commands: [{ type: "pass" }, { type: "pass" }],
    });
    await opened;
    expect(calls).toEqual(["open 2"]);
    w.dispose();
  });

  const t2Watcher = () => {
    FakeSocket.all = [];
    const { core, calls } = fakeCore();
    const timers: number[] = [];
    const w = new LiveWatcher({
      core,
      baseUrl: "http://sync",
      roomId: "A".repeat(12),
      packs: [],
      emit: () => undefined,
      table: "t2",
      deps: {
        WebSocket: FakeSocket as never,
        setTimer: (_run, ms) => (timers.push(ms), timers.length),
        clearTimer: () => undefined,
        random: () => 0.5,
      },
    });
    const opening = w.open();
    const socket = FakeSocket.all.at(-1)!;
    socket.onopen?.({});
    return { w, opening, socket, calls, timers };
  };

  test("a link to a table the room does not have fails as gone at once, not after waiting for a host", async () => {
    const { opening, socket, calls, timers } = t2Watcher();
    // What the room sends a hello that follows an unknown table: the refusal, then a welcome without that table.
    socket.say({ ch: "room", kind: "refused", reason: "no-such-table" });
    socket.say(welcome);
    await expect(opening).rejects.toMatchObject({ code: "missing" });
    expect(calls).toEqual([]);
    // Only the first open clock was armed: the 45-second wait for a host never started.
    expect(timers).toEqual([WATCH_OPEN_TIMEOUT_MS]);
  });

  test("a welcome that does not list the linked table is gone too, even without the refusal", async () => {
    const { opening, socket } = t2Watcher();
    socket.say(welcome);
    await expect(opening).rejects.toMatchObject({ code: "missing" });
  });

  test("a listed table with no game yet still waits for its host", async () => {
    const { w, opening, socket, timers } = t2Watcher();
    opening.catch(() => undefined);
    socket.say({
      ...welcome,
      tables: [...welcome.tables, { id: "t2", hostConnected: false, commands: 0, ended: false, hasHeader: false }],
    });
    await Promise.resolve();
    expect(timers).toEqual([WATCH_OPEN_TIMEOUT_MS, WATCH_WAIT_TIMEOUT_MS]);
    w.dispose();
  });
});
