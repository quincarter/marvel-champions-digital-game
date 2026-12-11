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

async function open(role: "host" | "watcher", caps: string[]) {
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
