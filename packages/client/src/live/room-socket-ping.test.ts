import { describe, expect, it } from "vitest";
import { ROOM_PING, ROOM_PING_INTERVAL_MS, ROOM_PONG } from "@mc/sync-worker/room-protocol";
import { RoomSocket, type RoomSocketDeps, type WebSocketLike } from "./room-socket.js";

class FakeSocket implements WebSocketLike {
  static all: FakeSocket[] = [];
  readyState = 0;
  onopen: ((event: unknown) => void) | null = null;
  onmessage: ((event: { readonly data: unknown }) => void) | null = null;
  onclose: ((event: unknown) => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;
  sent: string[] = [];
  closedWith: number | undefined;
  constructor(readonly url: string) {
    FakeSocket.all.push(this);
  }
  send(data: string): void {
    this.sent.push(data);
  }
  close(code?: number): void {
    this.readyState = 3;
    this.closedWith = code;
  }
  open(): void {
    this.readyState = 1;
    this.onopen?.({});
  }
  receive(message: unknown): void {
    this.onmessage?.({ data: typeof message === "string" ? message : JSON.stringify(message) });
  }
  pings(): number {
    return this.sent.filter((s) => s === ROOM_PING).length;
  }
  reports(): number[] {
    return this.sent
      .filter((s) => s.startsWith("{"))
      .map((s) => JSON.parse(s) as { kind: string; ms?: number })
      .filter((m) => m.kind === "latency")
      .map((m) => m.ms!);
  }
}

const welcomeWith = (caps: string[]) => ({
  v: 1,
  ch: "room",
  kind: "welcome",
  you: { id: "p1", role: "host" },
  caps,
  participants: [],
  tables: [],
});

function setup() {
  FakeSocket.all = [];
  const clock = { now: 0 };
  const timers: { run: () => void; ms: number; live: boolean }[] = [];
  const deps: RoomSocketDeps = {
    WebSocket: FakeSocket,
    setTimer: (run, ms) => {
      const timer = { run, ms, live: true };
      timers.push(timer);
      return timer;
    },
    clearTimer: (handle) => {
      (handle as { live: boolean }).live = false;
    },
    random: () => 0.5,
    now: () => clock.now,
  };
  const latencies: number[] = [];
  const connection: boolean[] = [];
  const socket = new RoomSocket({
    baseUrl: "https://sync.example",
    roomId: "abcdefghijkl",
    onConnection: (c) => connection.push(c),
    onMessage: () => {},
    onLatency: (ms) => latencies.push(ms),
    deps,
  });
  /** Runs the newest live keepalive timer. */
  const tick = (): void => {
    const timer = timers.filter((t) => t.live && t.ms === ROOM_PING_INTERVAL_MS).at(-1)!;
    timer.live = false;
    timer.run();
  };
  const liveTimers = () => timers.filter((t) => t.live);
  return { socket, clock, latencies, connection, tick, liveTimers };
}

function welcomed(caps: string[] = ["watch", "ping"]) {
  const s = setup();
  s.socket.connect();
  const ws = FakeSocket.all[0]!;
  ws.open();
  ws.receive(welcomeWith(caps));
  return { ...s, ws };
}

describe("room socket keepalive (#1419)", () => {
  it("sends nothing to a room that does not list ping", () => {
    const { ws, liveTimers } = welcomed(["watch"]);
    expect(ws.pings()).toBe(0);
    expect(liveTimers()).toEqual([]);
  });

  it("pings on the welcome and every interval, and times the pong", () => {
    const { ws, clock, latencies, tick } = welcomed();
    expect(ws.pings()).toBe(1);
    clock.now = 42;
    ws.receive(ROOM_PONG);
    expect(latencies).toEqual([42]);
    clock.now = 30_000;
    tick();
    expect(ws.pings()).toBe(2);
    clock.now = 30_060;
    ws.receive(ROOM_PONG);
    // The median of the samples so far (42, 60).
    expect(latencies).toEqual([42, 42]);
  });

  it("takes the median of the last three, so one slow answer does not swing it", () => {
    const { ws, clock, latencies, tick } = welcomed();
    const answer = (ms: number) => {
      clock.now += ms;
      ws.receive(ROOM_PONG);
      clock.now += 30_000 - ms;
      tick();
    };
    answer(40);
    answer(45);
    answer(900);
    answer(50);
    expect(latencies).toEqual([40, 40, 45, 50]);
  });

  it("reports to the room only when the ping changed enough", () => {
    const { ws, clock, tick } = welcomed();
    const answer = (ms: number) => {
      clock.now += ms;
      ws.receive(ROOM_PONG);
      clock.now += 30_000 - ms;
      tick();
    };
    answer(40);
    answer(48);
    answer(52);
    expect(ws.reports()).toEqual([40]);
    answer(300);
    answer(310);
    expect(ws.reports()).toEqual([40, 300]);
  });

  it("ignores a pong it did not ask for", () => {
    const { ws, latencies } = welcomed();
    ws.receive(ROOM_PONG);
    ws.receive(ROOM_PONG);
    expect(latencies).toHaveLength(1);
  });

  it("drops a socket that answers neither the ping nor anything else for two intervals, and reconnects", () => {
    const { ws, clock, connection, tick, liveTimers } = welcomed();
    clock.now = 30_000;
    tick();
    // One unanswered interval is not enough: a busy worker may hold the pong.
    expect(ws.closedWith).toBeUndefined();
    clock.now = 60_000;
    tick();
    expect(ws.closedWith).toBe(4001);
    expect(connection).toEqual([true, false]);
    // A reconnect is scheduled, and no keepalive is left running for the dead socket.
    expect(liveTimers().filter((t) => t.ms === ROOM_PING_INTERVAL_MS)).toEqual([]);
    expect(liveTimers()).toHaveLength(1);
  });

  it("only pings again on a late tick (a frozen page), however long it has been quiet, and writes off the old ping", () => {
    const { ws, clock, connection, tick, latencies } = welcomed();
    clock.now = 30_000;
    tick();
    clock.now = 600_000;
    tick();
    expect(ws.closedWith).toBeUndefined();
    expect(connection).toEqual([true]);
    expect(ws.pings()).toBe(2);
    // The old ping's queued pong lands first and times nothing; the new ping's pong is measured on its own.
    clock.now = 600_010;
    ws.receive(ROOM_PONG);
    expect(latencies).toEqual([]);
    clock.now = 600_050;
    ws.receive(ROOM_PONG);
    expect(latencies).toEqual([50]);
  });

  it("times a pong that comes back after the next tick against its own ping, not a newer one (#1422 review)", () => {
    const { ws, clock, tick, latencies } = welcomed();
    clock.now = 30_000;
    tick();
    // One ping in flight at a time: the tick sent nothing new.
    expect(ws.pings()).toBe(1);
    clock.now = 30_500;
    ws.receive(ROOM_PONG);
    expect(latencies).toEqual([30_500]);
  });

  it("forgets the old connection's samples on a reconnect", () => {
    const { ws, clock, socket, latencies } = welcomed();
    clock.now = 900;
    ws.receive(ROOM_PONG);
    ws.readyState = 3;
    ws.onclose?.({});
    socket.connect();
    const next = FakeSocket.all[1]!;
    next.open();
    clock.now = 1_000;
    next.receive(welcomeWith(["watch", "ping"]));
    clock.now = 1_040;
    next.receive(ROOM_PONG);
    expect(latencies).toEqual([900, 40]);
  });

  it("keeps a socket that is busy sending other messages even when a pong is late", () => {
    const { ws, clock, connection, tick } = welcomed();
    clock.now = 10_000;
    ws.receive({ v: 1, ch: "chat", kind: "said", line: {} });
    clock.now = 30_000;
    tick();
    expect(ws.closedWith).toBeUndefined();
    expect(connection).toEqual([true]);
    expect(ws.pings()).toBe(1);
  });

  it("reports again from scratch after a reconnect, as the room's new participant", () => {
    const { ws, clock, socket } = welcomed();
    clock.now = 40;
    ws.receive(ROOM_PONG);
    expect(ws.reports()).toEqual([40]);
    ws.readyState = 3;
    ws.onclose?.({});
    socket.connect();
    const next = FakeSocket.all[1]!;
    next.open();
    next.receive(welcomeWith(["watch", "ping"]));
    clock.now = 80;
    next.receive(ROOM_PONG);
    expect(next.reports()).toHaveLength(1);
  });

  it("stops the keepalive on close", () => {
    const { socket, liveTimers } = welcomed();
    socket.close();
    expect(liveTimers()).toEqual([]);
  });
});
