import { describe, expect, it, vi } from "vitest";
import type { ServerMessage } from "@mc/sync-worker/room-protocol";
import { MemorySeatTokenStore } from "./room-seat-store.js";
import { RoomSession } from "./room-session.js";
import type { RoomState } from "./room-state.js";
import type { WebSocketLike } from "./room-socket.js";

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
  receive(message: unknown): void {
    this.onmessage?.({ data: JSON.stringify(message) });
  }
  welcome(role: "host" | "watcher", caps: string[]): void {
    this.readyState = 1;
    this.onopen?.({});
    this.receive({
      v: 1,
      ch: "room",
      kind: "welcome",
      you: { id: "me", role, name: "Me" },
      caps,
      participants: [{ id: "me", role, name: "Me" }],
      tables: [],
    });
  }
}

const flush = async (): Promise<void> => {
  for (let i = 0; i < 8; i++) await Promise.resolve();
};

async function open(role: "host" | "watcher", caps: string[], onMirror?: () => void) {
  FakeSocket.all = [];
  const states: RoomState[] = [];
  const host = vi.fn();
  const session = new RoomSession(role === "host" ? "host" : "guest", "Me", {
    syncUrl: "https://sync.example",
    linkBase: "https://web.example/",
    build: { appVersion: "1", contentVersion: "1" },
    seatStore: new MemorySeatTokenStore(),
    onState: (s) => states.push(s),
    onHost: host,
    ...(onMirror ? { onMirror } : {}),
    socket: { WebSocket: FakeSocket, setTimer: () => ({}), clearTimer: () => undefined, random: () => 0.5 },
  });
  if (role === "host") session.resumeHost("room00000001", "h".repeat(32), "ABC234");
  else void session.startGuest("room00000001");
  await flush();
  const socket = FakeSocket.all[0]!;
  socket.welcome(role, caps);
  await flush();
  return { session, socket, states, host, sent: () => socket.sent.filter((m) => m.kind.startsWith("host-")) };
}

describe("host hand-over messages of the room session (#884)", () => {
  it("sends order, hand-off, claim and decline, and closes the offer on a decline", async () => {
    const t = await open("host", ["watch", "succession"]);
    t.session.hostOrder("t1", ["s2"]);
    t.session.hostHandoff("t1", "s2");
    const stamp = { gid: "g", epoch: 0, count: 12, sum: "abc" };
    expect(
      t.session.hostClaim("t1", 3, { stamp, proof: { at: 10, sum: "x" }, mods: [{ id: "m", version: "1" }] }),
    ).toBe(true);
    t.socket.receive({ v: 1, ch: "room", kind: "host-offer", slot: "t1", gen: 4, count: 12, epoch: 0, gid: "g" });
    expect(t.states.at(-1)?.hostOffer?.gen).toBe(4);
    t.session.hostDecline("t1", 4, "mods");
    expect(t.states.at(-1)?.hostOffer).toBeNull();
    expect(t.sent()).toEqual([
      { v: 1, ch: "room", kind: "host-order", slot: "t1", order: ["s2"] },
      { v: 1, ch: "room", kind: "host-handoff", slot: "t1", to: "s2" },
      {
        v: 1,
        ch: "room",
        kind: "host-claim",
        slot: "t1",
        gen: 3,
        stamp,
        proof: { at: 10, sum: "x" },
        mods: [{ id: "m", version: "1" }],
      },
      { v: 1, ch: "room", kind: "host-decline", slot: "t1", gen: 4, why: "mods" },
    ]);
  });

  it("sends nothing in a room without the succession capability", async () => {
    const t = await open("host", ["watch"]);
    t.session.hostOrder("t1", ["s2"]);
    t.session.hostHandoff("t1", "s2");
    expect(t.session.hostClaim("t1", 1, { stamp: { gid: "g", epoch: 0, count: 1, sum: "a" }, mods: [] })).toBe(false);
    t.session.hostDecline("t1", 1);
    t.socket.receive({ v: 1, ch: "room", kind: "host-token", slot: "t1", gen: 2, token: "T" });
    expect(t.sent()).toEqual([]);
    expect(t.host).not.toHaveBeenCalled();
  });

  it("a guest's mirror epoch is that of the log it applied: a rewind it could not take leaves it behind", async () => {
    const t = await open("watcher", ["succession"]);
    const cmds = (n: number) => Array.from({ length: n }, () => ({ type: "endTurn" }));
    const log = (n: number, epoch: number) =>
      ({
        v: 1,
        ch: "game",
        kind: "log",
        table: "t1",
        header: {},
        commands: cmds(n),
        checksums: { "0": "a" },
        epoch,
      }) as unknown as ServerMessage;
    t.socket.receive(log(5, 1));
    expect(t.session.takeoverView().epoch).toBe(1);
    // A rewind to a count past what this mirror holds (a delayed or lost log) is not applied: the epoch stays.
    t.socket.receive({ v: 1, ch: "game", kind: "rewind", table: "t1", to: 9, epoch: 2 } as unknown as ServerMessage);
    expect(t.session.takeoverView().epoch).toBe(1);
    // A rewind that cuts the held log is applied and takes the room's epoch; a replacement log does too.
    t.socket.receive({ v: 1, ch: "game", kind: "rewind", table: "t1", to: 3, epoch: 3 } as unknown as ServerMessage);
    expect(t.session.takeoverView().epoch).toBe(3);
    t.socket.receive(log(4, 4));
    expect(t.session.takeoverView().epoch).toBe(4);
  });

  it("a rewind to the held count takes the new epoch and wakes a waiting offer; a reconnect forgets the epochs", async () => {
    const onMirror = vi.fn();
    const t = await open("watcher", ["succession"], onMirror);
    const log = (n: number, epoch: number) =>
      ({
        v: 1,
        ch: "game",
        kind: "log",
        table: "t1",
        header: {},
        commands: Array.from({ length: n }, () => ({ type: "endTurn" })),
        checksums: {},
        epoch,
      }) as unknown as ServerMessage;
    t.socket.receive(log(5, 1));
    t.socket.receive({ v: 1, ch: "room", kind: "host-offer", slot: "t1", gen: 4, count: 5, epoch: 2, gid: "g" });
    expect(t.session.takeoverView().epoch).toBe(1);
    onMirror.mockClear();
    t.socket.receive({ v: 1, ch: "game", kind: "rewind", table: "t1", to: 5, epoch: 2 } as unknown as ServerMessage);
    expect(t.session.takeoverView().epoch).toBe(2);
    expect(onMirror).toHaveBeenCalledTimes(1);
    // A batch that starts past the held end is a gap: the session reconnects and the epoch is not carried over.
    t.socket.receive({
      v: 1,
      ch: "game",
      kind: "commands",
      table: "t1",
      from: 9,
      commands: [{ type: "endTurn" }],
    } as unknown as ServerMessage);
    expect(t.session.takeoverView().epoch).toBeUndefined();
  });

  it("a guest may not order or hand off", async () => {
    const t = await open("watcher", ["succession"]);
    t.session.hostOrder("t1", ["s2"]);
    t.session.hostHandoff("t1", "s2");
    expect(t.sent()).toEqual([]);
  });

  it("surfaces the host token privately and host-changed with who it is", async () => {
    const t = await open("watcher", ["succession"]);
    t.socket.receive({ v: 1, ch: "room", kind: "host-token", slot: "t1", gen: 2, token: "T" } satisfies ServerMessage);
    t.socket.receive({ v: 1, ch: "room", kind: "host-changed", slot: "t1", gen: 2, host: "me", hostSeat: "s1" });
    expect(t.host.mock.calls.map((c) => c[0])).toEqual([
      { kind: "room-host-token", slot: "t1", gen: 2, token: "T" },
      { kind: "room-host-changed", slot: "t1", gen: 2, host: "me", hostSeat: "s1", mine: true },
    ]);
    expect(JSON.stringify(t.states)).not.toContain('"T"');
  });

  it("drops a stale host-changed and a host-token for an older generation", async () => {
    const t = await open("watcher", ["succession"]);
    t.socket.receive({ v: 1, ch: "room", kind: "host-changed", slot: "t1", gen: 3, host: "me", hostSeat: "s1" });
    t.host.mockClear();
    t.socket.receive({ v: 1, ch: "room", kind: "host-changed", slot: "t1", gen: 2, host: "me", hostSeat: "s1" });
    t.socket.receive({ v: 1, ch: "room", kind: "host-token", slot: "t1", gen: 2, token: "OLD" });
    expect(t.host).not.toHaveBeenCalled();
  });

  it("republishes when the open host offer lapses", async () => {
    vi.useFakeTimers();
    try {
      const t = await open("watcher", ["succession"]);
      t.socket.receive({
        v: 1,
        ch: "room",
        kind: "host-offer",
        slot: "t1",
        gen: 1,
        count: 1,
        epoch: 0,
        gid: "g1",
      });
      expect(t.states.at(-1)?.hostOffer).not.toBeNull();
      await vi.advanceTimersByTimeAsync(10 * 60_000);
      expect(t.states.at(-1)?.hostOffer).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
});
