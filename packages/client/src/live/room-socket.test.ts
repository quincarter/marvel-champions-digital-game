import { describe, expect, it, vi } from "vitest";
import { FakeRoomAccess } from "./test-support/fake-room-access.js";
import { noRoomAccess } from "./room-access.js";
import {
  MAX_FAILED_ATTEMPTS,
  RECONNECT_CAP_MS,
  RoomSocket,
  createRoom,
  parseServerMessage,
  reconnectDelay,
  resolveRoomCode,
  roomSocketUrl,
  type RoomSocketDeps,
  type WebSocketLike,
} from "./room-socket.js";

class FakeSocket implements WebSocketLike {
  static all: FakeSocket[] = [];
  readyState = 0;
  onopen: ((event: unknown) => void) | null = null;
  onmessage: ((event: { readonly data: unknown }) => void) | null = null;
  onclose: ((event: unknown) => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;
  sent: string[] = [];
  constructor(
    readonly url: string,
    readonly protocols?: string[],
  ) {
    FakeSocket.all.push(this);
  }
  send(data: string): void {
    this.sent.push(data);
  }
  close(): void {
    this.readyState = 3;
  }
  open(): void {
    this.readyState = 1;
    this.onopen?.({});
  }
  receive(message: unknown): void {
    this.onmessage?.({ data: typeof message === "string" ? message : JSON.stringify(message) });
  }
  closeWithCode(code: number, reason?: string): void {
    this.readyState = 3;
    this.onclose?.({ code, reason });
  }
  drop(): void {
    this.readyState = 3;
    this.onclose?.({});
  }
}

const welcome = {
  v: 1,
  ch: "room",
  kind: "welcome",
  you: { id: "p1", role: "host" },
  caps: [],
  participants: [],
  tables: [],
};

function setup() {
  FakeSocket.all = [];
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
  };
  const connection: boolean[] = [];
  const messages: unknown[] = [];
  const socket = new RoomSocket({
    baseUrl: "https://sync.example",
    roomId: "abcdefghijkl",
    token: "t".repeat(32),
    onConnection: (c) => connection.push(c),
    onMessage: (m) => messages.push(m),
    deps,
  });
  return { socket, timers, connection, messages };
}

describe("room socket", () => {
  it("builds the wss url", () => {
    expect(roomSocketUrl("https://sync.example/", "abcdefghijkl")).toBe("wss://sync.example/room/abcdefghijkl/ws");
    expect(roomSocketUrl("http://localhost:8787", "abcdefghijkl")).toBe("ws://localhost:8787/room/abcdefghijkl/ws");
  });

  it("says hello on open and is connected only after the welcome", () => {
    const { socket, connection } = setup();
    socket.connect();
    const ws = FakeSocket.all[0]!;
    expect(ws.url).toBe("wss://sync.example/room/abcdefghijkl/ws");
    expect(socket.send({ v: 1, ch: "game", kind: "end", table: "t1", outcome: null })).toBe(false);
    ws.open();
    expect(JSON.parse(ws.sent[0]!)).toMatchObject({
      ch: "room",
      kind: "hello",
      token: "t".repeat(32),
      caps: ["watch"],
    });
    expect(connection).toEqual([]);
    ws.receive(welcome);
    expect(connection).toEqual([true]);
    expect(socket.send({ v: 1, ch: "game", kind: "end", table: "t1", outcome: null })).toBe(true);
  });

  it("says the room's ticket in each hello, read afresh, and never a password (#1454)", () => {
    FakeSocket.all = [];
    const timers: { run: () => void }[] = [];
    let ticket: string | null = null;
    const socket = new RoomSocket({
      baseUrl: "https://sync.example",
      roomId: "abcdefghijkl",
      roomTicket: () => ticket,
      onConnection: () => undefined,
      onMessage: () => undefined,
      deps: {
        WebSocket: FakeSocket,
        setTimer: (run) => timers.push({ run }),
        clearTimer: () => undefined,
        random: () => 0.5,
      },
    });
    socket.connect();
    FakeSocket.all[0]!.open();
    expect(JSON.parse(FakeSocket.all[0]!.sent[0]!)).not.toHaveProperty("roomTicket");
    ticket = "1767225600000.abc_DEF-123";
    FakeSocket.all[0]!.drop();
    timers[0]!.run();
    FakeSocket.all[1]!.open();
    const hello = JSON.parse(FakeSocket.all[1]!.sent[0]!);
    expect(hello.roomTicket).toBe("1767225600000.abc_DEF-123");
    expect(hello).not.toHaveProperty("roomPassword");
  });

  it("ignores unknown channels, kinds, versions and junk", () => {
    const { socket, messages } = setup();
    socket.connect();
    const ws = FakeSocket.all[0]!;
    ws.open();
    ws.receive({ v: 1, ch: "voice", kind: "x" });
    ws.receive({ v: 1, ch: "game", kind: "teleport" });
    ws.receive({ v: 2, ch: "room", kind: "welcome" });
    ws.receive("not json");
    ws.receive({ v: 1, ch: "game", kind: "resend", table: "t1" });
    expect(messages).toEqual([{ v: 1, ch: "game", kind: "resend", table: "t1" }]);
    expect(parseServerMessage(5)).toBeNull();
  });

  it("reads the host's count of people kept out (#1598)", () => {
    const message = { v: 1, ch: "room", kind: "blocked", count: 2 };
    expect(parseServerMessage(JSON.stringify(message))).toEqual(message);
  });

  it("reads the between-scenarios messages of the campaign room", () => {
    for (const kind of [
      "campaign-have",
      "campaign-between",
      "campaign-answer",
      "campaign-edit",
      "campaign-mark",
      "campaign-result",
    ]) {
      const message = { v: 1, ch: "room", kind, runId: "r1", rev: 1 };
      expect(parseServerMessage(JSON.stringify(message))).toEqual(message);
    }
  });

  it("reconnects with backoff after a drop, and resets after a welcome", () => {
    const { socket, timers, connection } = setup();
    socket.connect();
    FakeSocket.all[0]!.open();
    FakeSocket.all[0]!.receive(welcome);
    FakeSocket.all[0]!.drop();
    expect(connection).toEqual([true, false]);
    expect(timers).toHaveLength(1);
    timers[0]!.run();
    expect(FakeSocket.all).toHaveLength(2);
    // A second drop before any welcome backs off further.
    FakeSocket.all[1]!.drop();
    expect(timers[1]!.ms).toBeGreaterThan(timers[0]!.ms);
    timers[1]!.run();
    FakeSocket.all[2]!.open();
    FakeSocket.all[2]!.receive(welcome);
    FakeSocket.all[2]!.drop();
    expect(timers[2]!.ms).toBe(timers[0]!.ms);
  });

  it("caps the delay and jitters it", () => {
    expect(reconnectDelay(0, () => 1)).toBe(1000);
    expect(reconnectDelay(0, () => 0)).toBe(500);
    expect(reconnectDelay(30, () => 1)).toBe(RECONNECT_CAP_MS);
  });

  it("does not reconnect after being replaced as host (close code 4000)", () => {
    const { socket, timers } = setup();
    socket.connect();
    const ws = FakeSocket.all[0]!;
    ws.open();
    ws.receive(welcome);
    ws.readyState = 3;
    ws.onclose?.({ code: 4000 });
    expect(timers).toHaveLength(0);
  });

  it("stops reconnecting when the room closes or close() is called", () => {
    const { socket, timers } = setup();
    const closed = vi.fn();
    socket.connect();
    FakeSocket.all[0]!.open();
    socket.close();
    expect(timers).toHaveLength(0);
    expect(FakeSocket.all[0]!.onclose).toBeNull();

    const second = new RoomSocket({
      baseUrl: "https://sync.example",
      roomId: "abcdefghijkl",
      onConnection: () => {},
      onMessage: () => {},
      onClosed: closed,
      deps: {
        WebSocket: FakeSocket,
        setTimer: () => {
          throw new Error("no timer expected");
        },
        clearTimer: () => {},
        random: () => 0,
      },
    });
    second.connect();
    const ws = FakeSocket.all.at(-1)!;
    ws.open();
    ws.receive({ v: 1, ch: "room", kind: "closed", reason: "ended" });
    ws.drop();
    expect(closed).toHaveBeenCalledWith("ended");
  });
});

describe("createRoom", () => {
  const room = { roomId: "abcdefghijkl", hostToken: "h".repeat(32), table: "t1" };
  const respond = (status: number, body: unknown) =>
    (async () => new Response(JSON.stringify(body), { status })) as typeof fetch;

  it("answers the room", async () => {
    expect(await createRoom({ access: noRoomAccess, baseUrl: "https://s", fetch: respond(201, room) })).toEqual({
      ok: true,
      room,
    });
  });
  it("sends the host's password with a lobby room, and names a server that asks for one", async () => {
    const bodies: unknown[] = [];
    const sees = (async (_url: string, init?: RequestInit) => {
      bodies.push(JSON.parse(String(init?.body)));
      return new Response(JSON.stringify(room), { status: 201 });
    }) as unknown as typeof fetch;
    await createRoom({ access: noRoomAccess, baseUrl: "https://s", fetch: sees, lobby: true, password: "open sesame" });
    await createRoom({ access: noRoomAccess, baseUrl: "https://s", fetch: sees, lobby: true });
    expect(bodies).toEqual([{ lobby: true, password: "open sesame" }, { lobby: true }]);
    expect(
      await createRoom({
        access: noRoomAccess,
        baseUrl: "https://s",
        fetch: respond(400, { reason: "password-required" }),
        lobby: true,
      }),
    ).toEqual({ ok: false, failure: "password-required" });
  });
  it("maps failures", async () => {
    expect(await createRoom({ access: noRoomAccess, baseUrl: null, fetch: respond(201, room) })).toEqual({
      ok: false,
      failure: "unavailable",
    });
    expect(
      await createRoom({ access: noRoomAccess, baseUrl: "https://s", fetch: respond(429, { reason: "rate-limited" }) }),
    ).toEqual({
      ok: false,
      failure: "rate-limited",
    });
    expect(
      await createRoom({ access: noRoomAccess, baseUrl: "https://s", fetch: respond(503, { reason: "disabled" }) }),
    ).toEqual({
      ok: false,
      failure: "disabled",
    });
    expect(
      await createRoom({ access: noRoomAccess, baseUrl: "https://s", fetch: respond(201, { ...room, roomId: "x" }) }),
    ).toEqual({
      ok: false,
      failure: "unavailable",
    });
    expect(
      await createRoom({ access: noRoomAccess, baseUrl: "https://s", fetch: respond(404, { reason: "not-found" }) }),
    ).toEqual({
      ok: false,
      failure: "rejected",
    });
    expect(
      await createRoom({ access: noRoomAccess, baseUrl: "https://s", fetch: respond(403, { reason: "origin" }) }),
    ).toEqual({
      ok: false,
      failure: "rejected",
    });
    expect(await createRoom({ access: noRoomAccess, baseUrl: "https://s", fetch: respond(408, {}) })).toEqual({
      ok: false,
      failure: "unavailable",
    });
    expect(
      await createRoom({ access: noRoomAccess, baseUrl: "https://s", fetch: respond(500, { reason: "server" }) }),
    ).toEqual({
      ok: false,
      failure: "unavailable",
    });
    const boom = (async () => {
      throw new Error("offline");
    }) as typeof fetch;
    expect(await createRoom({ access: noRoomAccess, baseUrl: "https://s", fetch: boom })).toEqual({
      ok: false,
      failure: "unavailable",
    });
  });
});

describe("room socket, a room that is gone or replaced", () => {
  it("treats close code 1011 before any welcome as a gone room, with no reconnect", () => {
    const { timers } = setup();
    const onGone = vi.fn();
    const socket = new RoomSocket({
      baseUrl: "https://sync.example",
      roomId: "abcdefghijkl",
      onConnection: () => {},
      onMessage: () => {},
      onGone,
      deps: {
        WebSocket: FakeSocket,
        setTimer: () => {
          throw new Error("no timer expected");
        },
        clearTimer: () => {},
        random: () => 0,
      },
    });
    socket.connect();
    FakeSocket.all.at(-1)!.closeWithCode(1011);
    expect(onGone).toHaveBeenCalledExactlyOnceWith("no-room");
    expect(timers).toHaveLength(0);
  });

  it("gives up after MAX_FAILED_ATTEMPTS connections in a row that never got a welcome", () => {
    const onGone = vi.fn();
    const timers: (() => void)[] = [];
    const socket = new RoomSocket({
      baseUrl: "https://sync.example",
      roomId: "abcdefghijkl",
      onConnection: () => {},
      onMessage: () => {},
      onGone,
      deps: {
        WebSocket: FakeSocket,
        setTimer: (run) => {
          timers.push(run);
          return run;
        },
        clearTimer: () => {},
        random: () => 0,
      },
    });
    socket.connect();
    for (let i = 0; i < MAX_FAILED_ATTEMPTS; i++) {
      FakeSocket.all.at(-1)!.closeWithCode(1006);
      timers.pop()!();
    }
    FakeSocket.all.at(-1)!.closeWithCode(1006);
    expect(onGone).toHaveBeenCalledExactlyOnceWith("unreachable");
  });

  it("an error followed by a 4000 close still counts as replaced", () => {
    const onReplaced = vi.fn();
    const socket = new RoomSocket({
      baseUrl: "https://sync.example",
      roomId: "abcdefghijkl",
      onConnection: () => {},
      onMessage: () => {},
      onReplaced,
      deps: { WebSocket: FakeSocket, setTimer: () => 0, clearTimer: () => {}, random: () => 0 },
    });
    socket.connect();
    const ws = FakeSocket.all.at(-1)!;
    ws.onerror?.({});
    ws.closeWithCode(4000);
    expect(onReplaced).toHaveBeenCalledTimes(1);
  });
});

describe("room socket hello device", () => {
  const deps: RoomSocketDeps = {
    WebSocket: FakeSocket,
    setTimer: () => undefined,
    clearTimer: () => undefined,
    random: () => 0.5,
  };
  const helloOf = (device?: { platform: "linux"; form: "desktop" }) => {
    FakeSocket.all = [];
    const socket = new RoomSocket({
      baseUrl: "https://sync.example",
      roomId: "abcdefghijkl",
      ...(device ? { device } : {}),
      onConnection: () => undefined,
      onMessage: () => undefined,
      deps,
    });
    socket.connect();
    FakeSocket.all[0]!.open();
    return JSON.parse(FakeSocket.all[0]!.sent[0]!) as Record<string, unknown>;
  };

  it("carries the device in the hello when there is one, and only those two fields", () => {
    const hello = helloOf({ platform: "linux", form: "desktop" });
    expect(hello.device).toEqual({ platform: "linux", form: "desktop" });
  });

  it("leaves it out when there is none", () => {
    expect("device" in helloOf()).toBe(false);
  });
});

describe("room socket hello lang (#1598)", () => {
  const deps: RoomSocketDeps = {
    WebSocket: FakeSocket,
    setTimer: () => undefined,
    clearTimer: () => undefined,
    random: () => 0.5,
  };
  const helloOf = (lang?: string) => {
    FakeSocket.all = [];
    const socket = new RoomSocket({
      baseUrl: "https://sync.example",
      roomId: "abcdefghijkl",
      ...(lang !== undefined ? { lang } : {}),
      onConnection: () => undefined,
      onMessage: () => undefined,
      deps,
    });
    socket.connect();
    FakeSocket.all[0]!.open();
    return JSON.parse(FakeSocket.all[0]!.sent[0]!) as Record<string, unknown>;
  };

  it("carries the game's language in the hello", () => {
    expect(helloOf("es").lang).toBe("es");
  });

  it("leaves it out when there is none or it does not look like a language code", () => {
    expect("lang" in helloOf()).toBe(false);
    expect("lang" in helloOf("English!")).toBe(false);
  });
});

describe("host hand-over messages (#884)", () => {
  it("reads host-offer, host-state, host-token and host-changed", () => {
    for (const kind of ["host-offer", "host-state", "host-token", "host-changed"]) {
      const message = { v: 1, ch: "room", kind, slot: "t1", gen: 1 };
      expect(parseServerMessage(JSON.stringify(message))).toEqual(message);
    }
  });
});

describe("a player the server's admin blocked (#1454)", () => {
  it.each([
    ["server", "server"],
    ["room", "room"],
    [undefined, "server"],
  ])("a socket closed with 4403 %s says so once and is not opened again", (reason, scope) => {
    const heard: string[] = [];
    const setTimer = vi.fn();
    const socket = new RoomSocket({
      baseUrl: "https://mine.example",
      roomId: "r1",
      deps: { WebSocket: FakeSocket, setTimer, clearTimer: () => undefined, random: () => 0.5 },
      onConnection: () => undefined,
      onMessage: () => undefined,
      onGone: () => heard.push("gone"),
      onBlocked: (scope) => heard.push(scope),
    });
    FakeSocket.all = [];
    socket.connect();
    FakeSocket.all[0]!.open();
    FakeSocket.all[0]!.closeWithCode(4403, reason);
    socket.connect();
    expect(heard).toEqual([scope]);
    expect(setTimer).not.toHaveBeenCalled();
    expect(FakeSocket.all).toHaveLength(1);
  });

  it("is named by a create and a code lookup, apart from any other refusal", async () => {
    const answers = (reason: string) => ({
      baseUrl: "https://mine.example",
      access: new FakeRoomAccess(),
      fetch: async () => Response.json({ reason }, { status: 403 }),
    });
    expect(await createRoom(answers("blocked"))).toEqual({ ok: false, failure: "blocked" });
    expect(await resolveRoomCode(answers("blocked"), "ABC234")).toEqual({ ok: false, failure: "blocked" });
    expect(await createRoom(answers("origin"))).toEqual({ ok: false, failure: "rejected" });
    expect(await resolveRoomCode(answers("origin"), "ABC234")).toEqual({ ok: false, failure: "unavailable" });
  });
});

describe("a server with a password", () => {
  const TOKEN = "T".repeat(43);
  const MINE = "https://mine.example";
  const given = (token: string | null): FakeRoomAccess => new FakeRoomAccess(new Map(token ? [[MINE, token]] : []));
  const open = (baseUrl: string, token: string | null) => {
    FakeSocket.all = [];
    const heard: string[] = [];
    const access = given(token);
    const setTimer = vi.fn();
    const socket = new RoomSocket({
      baseUrl,
      roomId: "r1",
      deps: { WebSocket: FakeSocket, setTimer, clearTimer: () => undefined, random: () => 0.5, access },
      onConnection: () => undefined,
      onMessage: () => undefined,
      onGone: () => heard.push("gone"),
      onLocked: (locked) => heard.push(locked ? "locked" : "again"),
    });
    socket.connect();
    return { socket, heard, setTimer, access };
  };

  it("brings the token as a subprotocol, never in the address, and looks nothing up for the official server", async () => {
    open("https://mine.example", TOKEN);
    await vi.waitFor(() => expect(FakeSocket.all).toHaveLength(1));
    expect(FakeSocket.all[0]!.protocols).toEqual(["mc-room", `mc-access.${TOKEN}`]);
    expect(FakeSocket.all[0]!.url).not.toContain(TOKEN);
    open("https://official.example", TOKEN);
    expect(FakeSocket.all, "opened at once").toHaveLength(1);
    expect(FakeSocket.all[0]!.protocols).toBeUndefined();
  });

  it("waits for the password without asking the server again, then comes back with the new token", async () => {
    const { heard, setTimer, access } = open(MINE, "old");
    await vi.waitFor(() => expect(FakeSocket.all).toHaveLength(1));
    FakeSocket.all[0]!.open();
    FakeSocket.all[0]!.closeWithCode(4401);
    expect(heard).toEqual(["locked"]);
    expect(setTimer, "no retry that is sure to be refused").not.toHaveBeenCalled();
    access.enter(MINE, TOKEN);
    await vi.waitFor(() => expect(FakeSocket.all).toHaveLength(2));
    expect(FakeSocket.all[1]!.protocols).toEqual(["mc-room", `mc-access.${TOKEN}`]);
    FakeSocket.all[1]!.open();
    FakeSocket.all[1]!.closeWithCode(4401);
    expect(heard, "refused again: asked again").toEqual(["locked", "again", "locked"]);
  });

  it("never gives a room up as gone for being refused, and stops waiting once closed", async () => {
    const { socket, heard, access } = open(MINE, null);
    for (let tries = 1; tries <= MAX_FAILED_ATTEMPTS + 1; tries++) {
      await vi.waitFor(() => expect(FakeSocket.all).toHaveLength(tries));
      FakeSocket.all.at(-1)!.closeWithCode(4401);
      access.enter(MINE, `token ${tries}`);
    }
    expect(heard).not.toContain("gone");
    await vi.waitFor(() => expect(FakeSocket.all).toHaveLength(MAX_FAILED_ATTEMPTS + 2));
    FakeSocket.all.at(-1)!.closeWithCode(4401);
    expect(access.waiting).toBe(1);
    socket.close();
    expect(access.waiting).toBe(0);
  });

  it("opens nothing when it is closed while its token is being looked up", async () => {
    const { socket } = open(MINE, TOKEN);
    socket.close();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(FakeSocket.all).toHaveLength(0);
  });

  it("sends the token with a create and a code lookup, and names a refusal", async () => {
    const fetch = vi.fn(async (_url: unknown, _init?: RequestInit) =>
      Response.json({ reason: "password" }, { status: 401 }),
    );
    const deps = { baseUrl: "https://mine.example", fetch, access: given(TOKEN) };
    expect(await createRoom(deps)).toEqual({ ok: false, failure: "password", refused: TOKEN });
    expect(await resolveRoomCode(deps, "ABC234")).toEqual({ ok: false, failure: "password", refused: TOKEN });
    for (const [, init] of fetch.mock.calls) {
      expect(new Headers(init?.headers).get("authorization")).toBe(`Bearer ${TOKEN}`);
    }
    fetch.mockClear();
    await createRoom({ ...deps, baseUrl: "https://official.example" });
    expect(new Headers(fetch.mock.calls[0]![1]?.headers).has("authorization")).toBe(false);
  });
});
