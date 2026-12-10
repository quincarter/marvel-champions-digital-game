import { afterEach, describe, expect, it } from "vitest";
import type { Participant } from "@mc/sync-worker/room-protocol";
import { RoomModel } from "../live/room-model.js";
import { NO_ROOM, type RoomState } from "../live/room-state.js";
import { useEnglish, useSpanish } from "../i18n/test-language.js";
import { livePingText, pingLine, pingShort } from "./connection-ping.js";
import { myPingText, participantRows } from "./room-lobby-model.js";
import { networkLinesOf } from "./issue-report.js";

afterEach(() => useEnglish());

const BUILD = { appVersion: "1", contentVersion: "1" };

function model(now = { at: 0 }) {
  return new RoomModel({ role: "guest", name: "Me", build: BUILD, linkBase: "https://x.test/", now: () => now.at });
}

const welcome = (participants: Participant[]) =>
  ({
    v: 1,
    ch: "room",
    kind: "welcome",
    you: { id: "me", role: "watcher" },
    caps: ["ping"],
    participants,
    tables: [],
  }) as const;

describe("a ping in words (#1419)", () => {
  it("says the number and its quality as words, in English and Spanish", () => {
    expect(pingShort(42)).toBe("42 ms · Good");
    expect(pingLine(180)).toBe("Ping 180 ms · Fair");
    expect(livePingText(400)).toBe("Ping to the server 400 ms · Poor");
    useSpanish();
    expect(pingShort(42)).toBe("42 ms · Bueno");
    expect(livePingText(400)).toBe("Ping al servidor 400 ms · Malo");
  });
});

describe("the room model's ping (#1419)", () => {
  it("shows my own latest measurement on my row, and the others' reported ones on theirs", () => {
    const m = model();
    m.onMessage(
      welcome([
        { id: "h", role: "host", name: "Hosty", ping: 30 },
        { id: "me", role: "watcher", name: "Me", ping: 90 },
      ]),
    );
    expect(m.latency(55)).toBe(true);
    expect(m.latency(55)).toBe(false);
    const state = m.state();
    expect(state.myPing).toBe(55);
    expect(state.participants.find((p) => p.id === "me")?.ping).toBe(55);
    expect(state.participants.find((p) => p.id === "h")?.ping).toBe(30);
    expect(participantRows(state).map((r) => r.ping)).toEqual([30, 55]);
  });

  it("logs connecting, dropping and a change of quality, but not every measurement", () => {
    const clock = { at: 1_000 };
    const m = model(clock);
    m.onMessage(welcome([]));
    m.latency(40);
    m.latency(60);
    clock.at = 2_000;
    m.latency(320);
    clock.at = 3_000;
    m.dropped();
    expect(m.state().connectionLog).toEqual([
      { at: 1_000, kind: "connected" },
      { at: 1_000, kind: "ping", ping: 40 },
      { at: 2_000, kind: "ping", ping: 320 },
      { at: 3_000, kind: "dropped" },
    ]);
    // The last ping stays while it reconnects, for the lobby's line.
    expect(m.state().myPing).toBe(320);
  });

  it("clears the old connection's ping once a new connection is welcomed, even one that never measures", () => {
    const m = model();
    m.onMessage(welcome([{ id: "me", role: "watcher", name: "Me" }]));
    m.latency(80);
    m.dropped();
    expect(myPingText(m.state())).toBe("Last ping 80 ms");
    // The new connection's server has no ping capability, so no measurement ever replaces the old one.
    m.onMessage(welcome([{ id: "me", role: "watcher", name: "Me" }]));
    const state = m.state();
    expect(state.connection).toBe("connected");
    expect(state.myPing).toBeNull();
    expect(myPingText(state)).toBeNull();
    expect(state.participants.find((p) => p.id === "me")?.ping).toBeUndefined();
    // A measurement on the new connection shows again.
    expect(m.latency(45)).toBe(true);
    expect(m.state().myPing).toBe(45);
  });
});

describe("the lobby header's ping line (#1419)", () => {
  const room = (over: Partial<RoomState>): RoomState => ({ ...NO_ROOM, role: "guest", ...over });

  it("says the ping while connected, the last one while reconnecting, and nothing otherwise", () => {
    expect(myPingText(room({ connection: "connected", myPing: 42 }))).toBe("Ping 42 ms · Good");
    expect(myPingText(room({ connection: "reconnecting", myPing: 42 }))).toBe("Last ping 42 ms");
    expect(myPingText(room({ connection: "connected", myPing: null }))).toBeNull();
    expect(myPingText(room({ connection: "ended", myPing: 42 }))).toBeNull();
  });
});

describe("the issue report's network lines (#1419)", () => {
  it("are absent outside a room", () => {
    expect(networkLinesOf(NO_ROOM)).toEqual([]);
  });

  it("give my ping, everyone's by role (never by name), and the connection log in UTC", () => {
    const state: RoomState = {
      ...NO_ROOM,
      role: "guest",
      connection: "connected",
      myPing: 42,
      participants: [
        { id: "h", name: "Hosty", role: "host", me: false, buildMatches: true, seats: [], ping: 30 },
        { id: "me", name: "Me", role: "watcher", me: true, buildMatches: true, seats: ["s1"], ping: 42 },
        { id: "w", name: "Watchy", role: "watcher", me: false, buildMatches: true, seats: [] },
      ],
      connectionLog: [
        { at: Date.UTC(2026, 11, 10, 16, 2, 11), kind: "connected" },
        { at: Date.UTC(2026, 11, 10, 16, 2, 12), kind: "ping", ping: 42 },
      ],
    };
    const lines = networkLinesOf(state);
    expect(lines).toEqual([
      "Ping: 42 ms (connected)",
      "Room pings: Host 30 ms, Player 42 ms (me), Watcher unknown",
      "Connection log: 16:02:11 connected; 16:02:12 ping 42 ms",
    ]);
    expect(lines.join("\n")).not.toContain("Hosty");
  });
});
