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

describe("the lobby's list pass reaches the wire (#1598)", () => {
  const lobbySets = (t: Awaited<ReturnType<typeof open>>) => t.socket.sent.filter((m) => m.kind === "lobby-set");

  it("sends listPass when the change turns listed on", async () => {
    const t = await open("host", ["watch", "list-pass"]);
    t.session.lobbySet({ settings: { listed: true }, listPass: "the.pass" });
    expect(lobbySets(t)).toHaveLength(1);
    expect(lobbySets(t)[0]).toMatchObject({ settings: { listed: true }, listPass: "the.pass" });
  });

  it("drops it when listed is not turned on", async () => {
    const t = await open("host", ["watch", "list-pass"]);
    t.session.lobbySet({ settings: { listed: false }, listPass: "the.pass" });
    t.session.lobbySet({ settings: { difficulty: "expert" } as never, listPass: "the.pass" });
    expect(lobbySets(t)).toHaveLength(2);
    for (const m of lobbySets(t)) expect(m).not.toHaveProperty("listPass");
  });

  it("sends no listPass when none is given", async () => {
    const t = await open("host", ["watch", "list-pass"]);
    t.session.lobbySet({ settings: { listed: true } });
    expect(lobbySets(t)[0]).not.toHaveProperty("listPass");
  });
});
