import { describe, expect, it } from "vitest";
import { MemorySeatTokenStore } from "./room-seat-store.js";
import { RoomSession } from "./room-session.js";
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
  welcome(): void {
    this.readyState = 1;
    this.onopen?.({});
    this.receive({
      v: 1,
      ch: "room",
      kind: "welcome",
      you: { id: "me", role: "host", name: "Me" },
      caps: ["watch"],
      participants: [{ id: "me", role: "host", name: "Me" }],
      tables: [],
    });
  }
}

const flush = async (): Promise<void> => {
  for (let i = 0; i < 8; i++) await Promise.resolve();
};

async function open() {
  FakeSocket.all = [];
  const session = new RoomSession("host", "Me", {
    syncUrl: "https://sync.example",
    linkBase: "https://web.example/",
    build: { appVersion: "1", contentVersion: "1" },
    seatStore: new MemorySeatTokenStore(),
    onState: () => undefined,
    socket: { WebSocket: FakeSocket, setTimer: () => ({}), clearTimer: () => undefined, random: () => 0.5 },
  });
  session.resumeHost("room00000001", "h".repeat(32), "ABC234");
  await flush();
  const socket = FakeSocket.all[0]!;
  socket.welcome();
  await flush();
  return { session, socket };
}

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
    const t = await open();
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
    const t = await open();
    lobby(t, {});
    press(t, "a");
    t.session.startEpic({ id: "game", seed: 1 });
    expect(rulesSent(t)).toMatchObject({ a: true, epic: { start: { id: "game" } } });
  });

  it("forgets a refused change, but not over the refusal of something else", async () => {
    const t = await open();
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
    const t = await open();
    lobby(t, {});
    const count = t.socket.sent.length;
    t.socket.readyState = 3;
    press(t, "a");
    expect(t.socket.sent).toHaveLength(count);
    t.socket.readyState = 1;
    press(t, "b");
    expect(rulesSent(t)).toEqual({ b: true });
  });

  it("forgets a change the connection dropped after it was sent", async () => {
    const t = await open();
    lobby(t, {});
    press(t, "a");
    t.socket.welcome();
    lobby(t, {});
    press(t, "b");
    expect(rulesSent(t)).toEqual({ b: true });
  });
});
