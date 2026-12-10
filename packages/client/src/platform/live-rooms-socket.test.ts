import { LIVE_PING, LIVE_ROOMS_SOCKET_PATH } from "@mc/sync-worker/room-directory-protocol";
import type { LiveRoomEntry } from "@mc/sync-worker/room-protocol";
import { describe, expect, it, vi } from "vitest";
import type { LiveRoomsPoll } from "./live-rooms.js";
import {
  LIVE_SOCKET_PING_MS,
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
  onclose: (() => void) | null = null;
  onerror: (() => void) | null = null;
  sent: string[] = [];
  closed = false;
  constructor(readonly url: string) {}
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
  const state = { hidden: false };
  const poll: LiveRoomsPoll = { stop: vi.fn(), refresh: vi.fn() };
  const startPoll = vi.fn(() => poll);
  const deps: LiveRoomsSocketDeps = {
    baseUrl: () => "https://sync.test",
    openSocket: (url) => {
      const s = new FakeSocket(url);
      sockets.push(s);
      return s;
    },
    hidden: () => state.hidden,
    online: () => true,
    setTimer: (run, ms) => {
      timers.set(++id, { run, ms });
      return id;
    },
    clearTimer: (h) => void timers.delete(h as number),
    startPoll,
    ...over,
  };
  const got: string[][] = [];
  const watch = watchLiveRooms((rooms) => got.push(rooms.map((r) => r.code)), deps);
  const fire = (ms?: number): void => {
    const [key, t] = [...timers.entries()].find(([, v]) => ms === undefined || v.ms === ms) ?? [];
    if (key === undefined || !t) throw new Error("no timer");
    timers.delete(key);
    t.run();
  };
  return { sockets, timers, state, poll, startPoll, got, watch, fire };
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

  it("pings every 30 seconds", () => {
    const t = setup();
    t.sockets[0]!.onopen?.();
    t.fire(LIVE_SOCKET_PING_MS);
    expect(t.sockets[0]!.sent).toEqual([LIVE_PING]);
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

  it("reconnects after a drop with a doubling backoff, reset by a good open", () => {
    const t = setup();
    t.sockets[0]!.onopen?.();
    t.sockets[0]!.onclose?.();
    expect(t.startPoll).not.toHaveBeenCalled();
    t.fire(1000);
    expect(t.sockets).toHaveLength(2);
    t.sockets[1]!.onclose?.();
    t.fire(2000);
    t.sockets[2]!.onclose?.();
    t.fire(4000);
    expect(t.sockets).toHaveLength(4);
    t.sockets[3]!.onopen?.();
    t.sockets[3]!.onclose?.();
    t.fire(1000);
    expect(t.sockets).toHaveLength(5);
  });

  it("falls back to the poll on a refusal and stops it once the socket delivers", () => {
    const t = setup();
    t.sockets[0]!.onclose?.();
    expect(t.startPoll).toHaveBeenCalledTimes(1);
    t.fire(1000);
    t.sockets[1]!.onclose?.();
    expect(t.startPoll).toHaveBeenCalledTimes(1);
    t.fire(2000);
    t.sockets[2]!.onopen?.();
    t.sockets[2]!.onmessage?.({ data: msg("AAAAAA") });
    expect(t.poll.stop).toHaveBeenCalled();
    expect(t.got).toEqual([["AAAAAA"]]);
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
