import { ROOM_IDLE_MS } from "@mc/sync-worker/room-protocol";
import { describe, expect, it, vi } from "vitest";
import {
  RECENT_ROOMS_MAX,
  forgetRoom,
  recentRoomsFrom,
  recentRooms,
  recentRoomsOfBoth,
  rememberRoom,
  keepHostedRoom,
  isHostedRoom,
  roomIsOver,
  withRecentRoom,
} from "./recent-rooms.js";

const server = vi.hoisted(() => ({ current: "https://official.example" as string | null }));
vi.mock("../session.js", () => ({
  appSession: () => ({ settings: { roomServer: server.current === "https://official.example" ? "" : server.current } }),
}));
vi.mock("../save-data/transfer-config.js", () => ({ syncServiceUrl: () => "https://official.example" }));

describe("recent rooms", () => {
  it("puts the newest first and keeps one entry per code", () => {
    const list = withRecentRoom([{ code: "AAAAAA", role: "host", at: 1 }], { code: "BBBBBB", role: "guest", at: 2 });
    expect(withRecentRoom(list, { code: "AAAAAA", role: "guest", at: 3 }).map((r) => r.code)).toEqual([
      "AAAAAA",
      "BBBBBB",
    ]);
  });

  it("caps the list", () => {
    let list: ReturnType<typeof withRecentRoom> = [];
    for (let i = 0; i < 10; i++) list = withRecentRoom(list, { code: `C${i}`, role: "host", at: i });
    expect(list).toHaveLength(RECENT_ROOMS_MAX);
  });

  it("drops stale and malformed entries and survives bad JSON", () => {
    const now = ROOM_IDLE_MS * 3;
    const raw = JSON.stringify([
      { code: "OLD", role: "guest", at: 0 },
      { code: "ODD", role: "watcher", at: now - 1000 },
      { code: "OK", role: "guest", at: now - 1000 },
      { code: 5, role: "guest", at: now },
    ]);
    expect(recentRoomsFrom(raw, now).map((r) => r.code)).toEqual(["OK"]);
    expect(recentRoomsFrom("{nope", now)).toEqual([]);
    expect(recentRoomsFrom(null, now)).toEqual([]);
  });

  it("lists a host's room only while they are kept out of it, on its own server", () => {
    const store = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    });
    try {
      keepHostedRoom("ABC234", 10, "https://mine.example");
      expect(isHostedRoom("ABC234", 11, "https://mine.example")).toBe(true);
      expect(isHostedRoom("ABC234", 11, "https://official.example"), "another room there").toBe(false);
      server.current = "https://mine.example";
      expect(recentRooms(11), "a row's press takes no address").toEqual([{ code: "ABC234", role: "host", at: 10 }]);
      rememberRoom("ABC234", "host", 12, "https://mine.example");
      expect(recentRooms(13), "back in it").toEqual([]);
    } finally {
      server.current = "https://official.example";
      vi.unstubAllGlobals();
    }
  });

  it("keeps only guest rooms, and forgets a room that is over", () => {
    const store = new Map<string, string>();
    (globalThis as { localStorage?: unknown }).localStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    };
    try {
      rememberRoom("HOSTRM", "host", 10);
      rememberRoom("GUESTA", "guest", 11);
      rememberRoom("GUESTB", "guest", 12);
      expect(recentRooms(13).map((r) => r.code)).toEqual(["GUESTB", "GUESTA"]);
      forgetRoom("GUESTB", 13);
      expect(recentRooms(13).map((r) => r.code)).toEqual(["GUESTA"]);
    } finally {
      delete (globalThis as { localStorage?: unknown }).localStorage;
    }
    expect(roomIsOver("not-found")).toBe(true);
    expect(roomIsOver("closed-idle")).toBe(true);
    expect(roomIsOver("closed-host")).toBe(true);
    expect(roomIsOver("removed")).toBe(true);
    expect(roomIsOver("full")).toBe(false);
    expect(roomIsOver(null)).toBe(false);
  });
});

describe("recent rooms belong to their room server (#1395)", () => {
  it("shows only the current server's rooms, keeps the others, and forgets per server", () => {
    const store = new Map<string, string>();
    (globalThis as { localStorage?: unknown }).localStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    };
    try {
      server.current = "https://official.example";
      rememberRoom("SAME12", "guest", 10);
      server.current = "https://mine.example";
      rememberRoom("SAME12", "guest", 11);
      rememberRoom("MINE12", "guest", 12);
      expect(recentRooms(13).map((r) => r.code)).toEqual(["MINE12", "SAME12"]);
      server.current = "https://official.example";
      expect(recentRooms(13).map((r) => r.code)).toEqual(["SAME12"]);
      forgetRoom("SAME12", 13);
      expect(recentRooms(13)).toEqual([]);
      server.current = "https://mine.example";
      expect(recentRooms(13).map((r) => r.code)).toEqual(["MINE12", "SAME12"]);
    } finally {
      server.current = "https://official.example";
      delete (globalThis as { localStorage?: unknown }).localStorage;
    }
  });

  it("stamps a room with the server its session used, not the setting read later", () => {
    const store = new Map<string, string>();
    (globalThis as { localStorage?: unknown }).localStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    };
    try {
      // The setting moved to the custom server while the session (and its state) was on the official one.
      server.current = "https://mine.example";
      rememberRoom("ABC234", "guest", 10, "https://official.example");
      expect(recentRooms(11)).toEqual([]);
      server.current = "https://official.example";
      expect(recentRooms(11).map((r) => r.code)).toEqual(["ABC234"]);
      server.current = "https://mine.example";
      forgetRoom("ABC234", 12, "https://official.example");
      server.current = "https://official.example";
      expect(recentRooms(13)).toEqual([]);
    } finally {
      server.current = "https://official.example";
      delete (globalThis as { localStorage?: unknown }).localStorage;
    }
  });

  it("reads an entry saved before the setting as the official server's", () => {
    const raw = JSON.stringify([{ code: "OLD123", role: "guest", at: 5 }]);
    const scope = { current: "https://mine.example", official: "https://official.example" };
    expect(recentRoomsFrom(raw, 6, scope)).toEqual([]);
    expect(recentRoomsFrom(raw, 6, { ...scope, current: scope.official }).map((r) => r.code)).toEqual(["OLD123"]);
  });
});

describe("rooms of both servers (#1456)", () => {
  it("lists the official server's and the one in use, not a third", () => {
    const store = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    });
    try {
      rememberRoom("THEIRS", "guest", 10, "https://official.example");
      rememberRoom("MINE12", "guest", 11, "https://rooms.example");
      rememberRoom("OTHER2", "guest", 12, "https://elsewhere.example");
      server.current = "https://rooms.example";
      expect(recentRoomsOfBoth(13)).toEqual([
        { code: "MINE12", role: "guest", at: 11, server: "custom" },
        { code: "THEIRS", role: "guest", at: 10, server: "official" },
      ]);
    } finally {
      server.current = "https://official.example";
      vi.unstubAllGlobals();
    }
  });
});
