import { LIVE_PING, LIVE_PONG, LIVE_ROOMS_SOCKET_PATH } from "@mc/sync-worker/room-directory-protocol";
import type { LiveRoomEntry } from "@mc/sync-worker/room-protocol";
import { describe, expect, it, vi } from "vitest";
import { FakeRoomAccess } from "../live/test-support/fake-room-access.js";
import type { LiveRoomsPoll } from "./live-rooms.js";
import {
  LIVE_SOCKET_CONNECT_TIMEOUT_MS,
  LIVE_SOCKET_PING_MS,
  LIVE_SOCKET_SILENCE_MS,
  liveRoomsSocketUrl,
  watchLiveRooms,
  type LiveRoomsSocketDeps,
  type LiveSocketLike,
} from "./live-rooms-socket.js";

const entry = (code: string): LiveRoomEntry => ({
  code,
  host: "Ann",
  mode: "strict",
  seatsTaken: 1,
  seatsTotal: 2,
  started: false,
  updatedAt: 5,
});
const msg = (...codes: string[]): string => JSON.stringify({ type: "rooms", rooms: codes.map(entry) });

class FakeSocket implements LiveSocketLike {
  onopen: (() => void) | null = null;
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onclose: ((event?: { readonly code?: number }) => void) | null = null;
  onerror: (() => void) | null = null;
  sent: string[] = [];
  closed = false;
  constructor(
    readonly url: string,
    readonly token: string | null = null,
  ) {}
  send(data: string): void {
    this.sent.push(data);
  }
  close(): void {
    this.closed = true;
  }
}

function setup(over: Partial<LiveRoomsSocketDeps> = {}) {
  const sockets: FakeSocket[] = [];
  const timers = new Map<number, { run: () => void; ms: number }>();
  let id = 0;
  const state = { hidden: false, now: 0 };
  const onlineRuns = new Set<() => void>();
  const poll: LiveRoomsPoll = { stop: vi.fn(), refresh: vi.fn() };
  const startPoll = vi.fn<LiveRoomsSocketDeps["startPoll"]>(() => poll);
  const deps: LiveRoomsSocketDeps = {
    baseUrl: () => "https://sync.test",
    openSocket: (url, token) => {
      const s = new FakeSocket(url, token);
      sockets.push(s);
      return s;
    },
    hidden: () => state.hidden,
    online: () => true,
    now: () => state.now,
    listenOnline: (run) => {
      onlineRuns.add(run);
      return () => void onlineRuns.delete(run);
    },
    setTimer: (run, ms) => {
      timers.set(++id, { run, ms });
      return id;
    },
    clearTimer: (h) => void timers.delete(h as number),
    startPoll,
    ...over,
  };
  const got: string[][] = [];
  const locked: boolean[] = [];
  const watch = watchLiveRooms(
    (rooms) => got.push(rooms.map((r) => r.code)),
    deps,
    undefined,
    (is) => locked.push(is),
  );
  const fire = (ms?: number): void => {
    const [key, t] = [...timers.entries()].find(([, v]) => ms === undefined || v.ms === ms) ?? [];
    if (key === undefined || !t) throw new Error("no timer");
    timers.delete(key);
    t.run();
  };
  const goOnline = (): void => onlineRuns.forEach((run) => run());
  return { sockets, timers, state, poll, startPoll, got, locked, watch, fire, onlineRuns, goOnline };
}

describe("watchLiveRooms", () => {
  it("opens the ws path with http turned into ws", () => {
    expect(liveRoomsSocketUrl("http://localhost:8787/")).toBe(`ws://localhost:8787${LIVE_ROOMS_SOCKET_PATH}`);
    expect(setup().sockets[0]?.url).toBe(`wss://sync.test${LIVE_ROOMS_SOCKET_PATH}`);
  });

  it("applies a snapshot, then an update replaces the list", () => {
    const t = setup();
    t.sockets[0]!.onopen?.();
    t.sockets[0]!.onmessage?.({ data: msg("AAAAAA", "BBBBBB") });
    t.sockets[0]!.onmessage?.({ data: msg("BBBBBB") });
    expect(t.got).toEqual([["AAAAAA", "BBBBBB"], ["BBBBBB"]]);
  });

  it("ignores bad messages", () => {
    const t = setup();
    t.sockets[0]!.onopen?.();
    for (const data of ["nope", "{}", JSON.stringify({ type: "x", rooms: [] }), 5, null]) {
      t.sockets[0]!.onmessage?.({ data });
    }
    expect(t.got).toEqual([]);
  });

  it("pings as it opens and every 30 seconds", () => {
    const t = setup();
    t.sockets[0]!.onopen?.();
    expect(t.sockets[0]!.sent).toEqual([LIVE_PING]);
    // One ping in flight at a time: an unanswered one holds the next back.
    t.fire(LIVE_SOCKET_PING_MS);
    expect(t.sockets[0]!.sent).toEqual([LIVE_PING]);
    t.sockets[0]!.onmessage?.({ data: LIVE_PONG });
    t.fire(LIVE_SOCKET_PING_MS);
    expect(t.sockets[0]!.sent).toEqual([LIVE_PING, LIVE_PING]);
  });

  it("times a pong that comes back after the next tick against its own ping (#1422 review)", () => {
    const pings: (number | null)[] = [];
    const sockets: FakeSocket[] = [];
    const state = { now: 0 };
    const timers = new Map<number, { run: () => void; ms: number }>();
    let id = 0;
    watchLiveRooms(
      () => {},
      {
        baseUrl: () => "https://sync.test",
        openSocket: (url) => {
          const s = new FakeSocket(url);
          sockets.push(s);
          return s;
        },
        hidden: () => false,
        online: () => true,
        now: () => state.now,
        listenOnline: () => () => {},
        setTimer: (run, ms) => {
          timers.set(++id, { run, ms });
          return id;
        },
        clearTimer: (h) => void timers.delete(h as number),
        startPoll: () => ({ stop: () => {}, refresh: () => {} }),
      },
      (ms) => pings.push(ms),
    );
    const ws = sockets[0]!;
    ws.onopen?.();
    ws.onmessage?.({ data: msg("AAAAAA") });
    state.now = 30_000;
    const [key, tick] = [...timers.entries()].find(([, v]) => v.ms === LIVE_SOCKET_PING_MS)!;
    timers.delete(key);
    tick.run();
    state.now = 30_400;
    ws.onmessage?.({ data: LIVE_PONG });
    expect(ws.sent).toEqual([LIVE_PING]);
    expect(pings).toEqual([30_400]);
  });

  it("times each pong as the ping to the service, and says null once the socket is down (#1419)", () => {
    const pings: (number | null)[] = [];
    const sockets: FakeSocket[] = [];
    const state = { now: 1_000 };
    const timers = new Map<number, { run: () => void; ms: number }>();
    let id = 0;
    watchLiveRooms(
      () => {},
      {
        baseUrl: () => "https://sync.test",
        openSocket: (url) => {
          const s = new FakeSocket(url);
          sockets.push(s);
          return s;
        },
        hidden: () => false,
        online: () => true,
        now: () => state.now,
        listenOnline: () => () => {},
        setTimer: (run, ms) => {
          timers.set(++id, { run, ms });
          return id;
        },
        clearTimer: (h) => void timers.delete(h as number),
        startPoll: () => ({ stop: () => {}, refresh: () => {} }),
      },
      (ms) => pings.push(ms),
    );
    const ws = sockets[0]!;
    ws.onopen?.();
    state.now = 1_037;
    ws.onmessage?.({ data: LIVE_PONG });
    // A pong nobody asked for, and the same value again, say nothing new.
    ws.onmessage?.({ data: LIVE_PONG });
    expect(pings).toEqual([37]);
    ws.onclose?.();
    expect(pings).toEqual([37, null]);
  });

  it("closes when hidden and reopens on resume", () => {
    const t = setup();
    t.sockets[0]!.onopen?.();
    t.state.hidden = true;
    t.watch.refresh();
    expect(t.sockets[0]!.closed).toBe(true);
    expect(t.sockets).toHaveLength(1);
    t.state.hidden = false;
    t.watch.refresh();
    expect(t.sockets).toHaveLength(2);
  });

  it("reconnects after a drop with a doubling backoff, reset by a delivered list", () => {
    const t = setup();
    t.sockets[0]!.onopen?.();
    t.sockets[0]!.onclose?.();
    t.fire(1000);
    expect(t.sockets).toHaveLength(2);
    t.sockets[1]!.onopen?.();
    t.sockets[1]!.onclose?.();
    t.fire(2000);
    t.sockets[2]!.onopen?.();
    t.sockets[2]!.onclose?.();
    t.fire(4000);
    expect(t.sockets).toHaveLength(4);
    t.sockets[3]!.onopen?.();
    t.sockets[3]!.onmessage?.({ data: msg("AAAAAA") });
    t.sockets[3]!.onclose?.();
    t.fire(1000);
    expect(t.sockets).toHaveLength(5);
  });

  it("falls back to the poll on a refusal, with no retry timer, and stops it once a later socket delivers", () => {
    const t = setup();
    t.sockets[0]!.onclose?.();
    expect(t.startPoll).toHaveBeenCalledTimes(1);
    expect(t.timers.size).toBe(0);
    t.watch.refresh();
    expect(t.sockets).toHaveLength(2);
    t.sockets[1]!.onclose?.();
    expect(t.startPoll).toHaveBeenCalledTimes(1);
    expect(t.timers.size).toBe(0);
    t.goOnline();
    expect(t.sockets).toHaveLength(3);
    t.sockets[2]!.onopen?.();
    t.sockets[2]!.onmessage?.({ data: msg("AAAAAA") });
    expect(t.poll.stop).toHaveBeenCalled();
    expect(t.got).toEqual([["AAAAAA"]]);
  });

  it("treats a connect that never opens as refused after the timeout", () => {
    const t = setup();
    t.fire(LIVE_SOCKET_CONNECT_TIMEOUT_MS);
    expect(t.sockets[0]!.closed).toBe(true);
    expect(t.startPoll).toHaveBeenCalledTimes(1);
    expect(t.timers.size).toBe(0);
    const ok = setup();
    ok.sockets[0]!.onopen?.();
    ok.sockets[0]!.onopen?.();
    ok.sockets[0]!.onmessage?.({ data: msg("AAAAAA") });
    expect([...ok.timers.values()].some((x) => x.ms === LIVE_SOCKET_CONNECT_TIMEOUT_MS)).toBe(false);
  });

  it("keeps the poll running through repeated open-then-close, and stops it on the first snapshot", () => {
    const t = setup();
    t.sockets[0]!.onopen?.();
    t.sockets[0]!.onclose?.();
    expect(t.startPoll).toHaveBeenCalledTimes(1);
    t.fire(1000);
    t.sockets[1]!.onopen?.();
    t.sockets[1]!.onclose?.();
    expect(t.startPoll).toHaveBeenCalledTimes(1);
    expect(t.poll.stop).not.toHaveBeenCalled();
    t.fire(2000);
    t.sockets[2]!.onopen?.();
    t.sockets[2]!.onmessage?.({ data: msg("AAAAAA") });
    expect(t.poll.stop).toHaveBeenCalledTimes(1);
  });

  it("an opened socket that sends no list within the connect timeout starts the poll and reconnects", () => {
    const t = setup();
    t.sockets[0]!.onopen?.();
    t.fire(LIVE_SOCKET_CONNECT_TIMEOUT_MS);
    expect(t.sockets[0]!.closed).toBe(true);
    expect(t.startPoll).toHaveBeenCalledTimes(1);
    t.fire(1000);
    expect(t.sockets).toHaveLength(2);
  });

  it("drops a half-open socket that has been silent for two ping intervals, and keeps one that hears pongs", () => {
    const t = setup();
    t.sockets[0]!.onopen?.();
    t.state.now = LIVE_SOCKET_PING_MS;
    t.fire(LIVE_SOCKET_PING_MS);
    t.sockets[0]!.onmessage?.({ data: "pong" });
    t.state.now = LIVE_SOCKET_SILENCE_MS;
    t.fire(LIVE_SOCKET_PING_MS);
    expect(t.sockets).toHaveLength(1);
    t.state.now = LIVE_SOCKET_PING_MS + LIVE_SOCKET_SILENCE_MS;
    t.fire(LIVE_SOCKET_PING_MS);
    expect(t.sockets[0]!.closed).toBe(true);
    expect(t.startPoll).toHaveBeenCalledTimes(1);
    t.fire(1000);
    expect(t.sockets).toHaveLength(2);
  });

  it("reconnects at once when the browser comes online, and stops listening on stop", () => {
    const t = setup({ online: () => true });
    t.sockets[0]!.onopen?.();
    t.sockets[0]!.onclose?.();
    t.goOnline();
    expect(t.sockets).toHaveLength(2);
    t.watch.stop();
    expect(t.onlineRuns.size).toBe(0);
  });

  it("stop also stops a running fallback poll; hiding stops it too", () => {
    const t = setup();
    t.sockets[0]!.onclose?.();
    t.watch.stop();
    expect(t.poll.stop).toHaveBeenCalledTimes(1);
    const h = setup();
    h.sockets[0]!.onclose?.();
    h.state.hidden = true;
    h.watch.refresh();
    expect(h.poll.stop).toHaveBeenCalledTimes(1);
  });

  it("a failure while hidden starts neither a poll nor a retry", () => {
    const t = setup();
    t.state.hidden = true;
    t.sockets[0]!.onclose?.();
    expect(t.startPoll).not.toHaveBeenCalled();
    expect(t.timers.size).toBe(0);
  });

  it("falls back with no WebSocket, and stays quiet with no service", () => {
    const none = setup({ openSocket: () => null });
    expect(none.startPoll).toHaveBeenCalledTimes(1);
    const off = setup({ baseUrl: () => null });
    expect(off.sockets).toHaveLength(0);
    expect(off.startPoll).not.toHaveBeenCalled();
    const offline = setup({ online: () => false });
    expect(offline.sockets).toHaveLength(0);
    expect(offline.startPoll).toHaveBeenCalledTimes(1);
  });

  it("stop closes everything and nothing reconnects", () => {
    const t = setup();
    t.sockets[0]!.onclose?.();
    t.watch.stop();
    expect(t.timers.size).toBe(0);
    t.watch.refresh();
    expect(t.sockets).toHaveLength(1);
  });
});

describe("watchLiveRooms on a server with a password (#1457)", () => {
  const MINE = "https://sync.test";
  const OLD = "old token";
  const NEW = "new token";
  const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
  const refuse = (socket: FakeSocket): void => {
    socket.onopen?.();
    socket.onclose?.({ code: 4401 });
  };
  const start = async (token: string | null, over: Partial<LiveRoomsSocketDeps> = {}) => {
    const access = new FakeRoomAccess(new Map(token ? [[MINE, token]] : []));
    const t = setup({ access, ...over });
    await settle();
    return { ...t, access };
  };

  it("sends this device's token, and after a refusal asks nothing until the player has entered the password", async () => {
    const t = await start(OLD);
    expect(t.sockets[0]!.token).toBe(OLD);
    t.sockets[0]!.onopen?.();
    t.sockets[0]!.onmessage?.({ data: msg("AAAAAA") });
    t.sockets[0]!.onclose?.({ code: 4401 });
    expect(t.locked).toEqual([true]);
    expect(t.got.at(-1), "rooms nobody here can join").toEqual([]);
    expect(t.startPoll).not.toHaveBeenCalled();
    expect(t.timers.size).toBe(0);
    t.goOnline();
    expect(t.sockets).toHaveLength(1);

    t.access.enter(MINE, NEW);
    await settle();
    expect(t.locked).toEqual([true, false]);
    expect(t.sockets[1]!.token).toBe(NEW);
    t.sockets[1]!.onopen?.();
    t.sockets[1]!.onmessage?.({ data: msg("BBBBBB") });
    expect(t.got.at(-1)).toEqual(["BBBBBB"]);
  });

  it("leaves a server that blocked this player alone until they come back to the page (#1454)", async () => {
    const t = await start(OLD);
    t.sockets[0]!.onopen?.();
    t.sockets[0]!.onmessage?.({ data: msg("AAAAAA") });
    t.sockets[0]!.onclose?.({ code: 4403 });
    expect(t.got.at(-1)).toEqual([]);
    expect(t.locked).toEqual([]);
    expect(t.startPoll).not.toHaveBeenCalled();
    expect(t.timers.size).toBe(0);
    t.watch.refresh();
    await settle();
    expect(t.sockets).toHaveLength(2);
  });

  it("goes on at once when the password was entered while the refused answer was on its way", async () => {
    const t = await start(OLD);
    t.access.enter(MINE, NEW);
    refuse(t.sockets[0]!);
    await settle();
    expect(t.sockets[1]!.token).toBe(NEW);
    expect(t.locked).toEqual([true, false]);
  });

  it("waits just the same when only the poll gets through and is refused", async () => {
    const t = await start(null);
    t.sockets[0]!.onclose?.({ code: 1006 });
    expect(t.startPoll).toHaveBeenCalledOnce();
    t.startPoll.mock.calls[0]![1].refused(null);
    expect(t.poll.stop).toHaveBeenCalled();
    expect(t.locked).toEqual([true]);
    t.access.enter(MINE, NEW);
    await settle();
    expect(t.sockets[1]!.token).toBe(NEW);
  });

  it("still says it is locked while the server is down, until it has let this device in", async () => {
    const t = await start(OLD);
    refuse(t.sockets[0]!);
    t.watch.refresh();
    await settle();
    t.sockets[1]!.onclose?.({ code: 1006 });
    const [rooms, heard] = t.startPoll.mock.calls[0]!;
    rooms([]);
    expect(t.locked).toEqual([true]);
    heard.admitted();
    expect(t.locked).toEqual([true, false]);
  });

  it("tries once more when the page comes back, and keeps saying it is locked until the server lets it in", async () => {
    const t = await start(OLD);
    refuse(t.sockets[0]!);
    t.state.hidden = true;
    t.watch.refresh();
    expect(t.access.waiting).toBe(0);
    t.state.hidden = false;
    t.watch.refresh();
    await settle();
    refuse(t.sockets[1]!);
    expect(t.locked).toEqual([true]);
    expect(t.access.waiting).toBe(1);
    t.watch.stop();
    expect(t.access.waiting).toBe(0);
    t.access.enter(MINE, NEW);
    await settle();
    expect(t.sockets).toHaveLength(2);
  });
});
