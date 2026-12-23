import { describe, expect, it, vi } from "vitest";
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

describe("a room's table rules changed before the room answers (#1655)", () => {
  const rulesSent = (t: Awaited<ReturnType<typeof open>>) =>
    (t.socket.sent.filter((m) => m.kind === "lobby-set").at(-1)?.settings as { tableRules?: object } | undefined)
      ?.tableRules;
  const lobby = (t: Awaited<ReturnType<typeof open>>, tableRules: object, mode = "epic") =>
    t.socket.receive({
      v: 1,
      ch: "room",
      kind: "lobby",
      rev: 1,
      settings: {
        mode,
        tableRules,
        playMode: "host",
        undo: "host",
        mods: [],
        multiSeat: false,
        chat: true,
        listed: false,
      },
      seats: [],
    });
  const press = (t: Awaited<ReturnType<typeof open>>, rule: string, rulesSeen = {}) =>
    t.session.lobbySet({ settings: { tableRules: { ...rulesSeen, [rule]: true } }, rulesSeen });

  it("keeps the first change when a second is made, until the room shows them", async () => {
    const t = await open("host", ["watch"]);
    lobby(t, {});
    press(t, "a");
    press(t, "b");
    expect(rulesSent(t)).toEqual({ a: true, b: true });
    lobby(t, { a: true });
    press(t, "c", { a: true });
    expect(rulesSent(t)).toEqual({ a: true, b: true, c: true });
    lobby(t, { a: true, b: true, c: true });
    lobby(t, { b: true });
    press(t, "d", { b: true });
    expect(rulesSent(t)).toEqual({ b: true, d: true });
  });

  it("keeps it in the message that starts an Epic game", async () => {
    const t = await open("host", ["watch"]);
    lobby(t, {});
    press(t, "a");
    t.session.startEpic({ id: "game", seed: 1 });
    expect(rulesSent(t)).toMatchObject({ a: true, epic: { start: { id: "game" } } });
  });

  it("forgets a refused change, but not over the refusal of something else", async () => {
    const t = await open("host", ["watch"]);
    lobby(t, {});
    press(t, "a");
    t.socket.receive({ v: 1, ch: "room", kind: "refused", reason: "rate-limited", ref: 3 });
    press(t, "b");
    expect(rulesSent(t)).toEqual({ a: true, b: true });
    t.socket.receive({ v: 1, ch: "room", kind: "refused", reason: "rate-limited" });
    press(t, "c");
    expect(rulesSent(t)).toEqual({ c: true });
  });

  it("does not bring back a change pressed while the connection was down", async () => {
    const t = await open("host", ["watch"]);
    lobby(t, {});
    const count = t.socket.sent.length;
    t.socket.readyState = 3;
    press(t, "a");
    expect(t.socket.sent).toHaveLength(count);
    t.socket.readyState = 1;
    press(t, "b");
    expect(rulesSent(t)).toEqual({ b: true });
  });
});

describe("removing a participant reaches the wire (#1598)", () => {
  const removals = (t: Awaited<ReturnType<typeof open>>) =>
    t.socket.sent.filter((m) => m.kind === "participant-remove" || m.kind === "participants-unblock");

  it("sends the host's removal, with or without keeping them out, and the unblock", async () => {
    const t = await open("host", ["remove"]);
    t.session.participantRemove("p2", false);
    t.session.participantRemove("p3", true);
    t.session.participantsUnblock();
    expect(removals(t)).toEqual([
      { v: 1, ch: "room", kind: "participant-remove", participant: "p2", block: false },
      { v: 1, ch: "room", kind: "participant-remove", participant: "p3", block: true },
      { v: 1, ch: "room", kind: "participants-unblock" },
    ]);
  });

  it("sends nothing from a guest", async () => {
    const t = await open("watcher", ["remove"]);
    t.session.participantRemove("p2", true);
    t.session.participantsUnblock();
    expect(removals(t)).toEqual([]);
  });

  it("ends the session on a removal and does not reconnect", async () => {
    const t = await open("watcher", ["remove"]);
    const before = FakeSocket.all.length;
    t.socket.receive({ v: 1, ch: "room", kind: "closed", reason: "removed" });
    await flush();
    expect(t.states.at(-1)).toMatchObject({ connection: "ended", problem: "removed" });
    expect(FakeSocket.all.length).toBe(before);
  });
});
