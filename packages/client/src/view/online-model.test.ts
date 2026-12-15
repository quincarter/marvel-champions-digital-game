import type { LiveRoomEntry } from "@mc/sync-worker/room-protocol";
import { describe, expect, it } from "vitest";
import { liveRowKey, liveRowsOf } from "./online-model.js";

describe("rows", () => {
  it("makes a rejoin row per recent room, hosted or joined", () => {
    const rows = liveRowsOf([
      { code: "ABC234", role: "host", at: 5 },
      { code: "XYZ789", role: "guest", at: 4 },
    ]);
    expect(rows.map((r) => [r.title, r.kind, r.action, r.target])).toEqual([
      ["ABC234", "hosted", "rejoin", "ABC234"],
      ["XYZ789", "joined", "rejoin", "XYZ789"],
    ]);
  });
});

const entry = (code: string, over: Partial<LiveRoomEntry> = {}): LiveRoomEntry => ({
  code,
  host: "Ann",
  mode: "strict",
  seatsTaken: 1,
  seatsTotal: 2,
  started: false,
  updatedAt: 5,
  ...over,
});

describe("public rooms in the rows", () => {
  it("puts recent rooms first, then public rooms in the order given", () => {
    const rows = liveRowsOf([{ code: "ABC234", role: "guest", at: 4 }], [entry("LIVE22"), entry("LIVE33")]);
    expect(rows.map((r) => [r.target, r.kind])).toEqual([
      ["ABC234", "joined"],
      ["LIVE22", "live"],
      ["LIVE33", "live"],
    ]);
  });

  it("leaves out a public room that is already a recent room, and repeated codes", () => {
    const rows = liveRowsOf(
      [{ code: "ABC234", role: "guest", at: 4 }],
      [entry("ABC234"), entry("LIVE22"), entry("LIVE22")],
    );
    expect(rows.map((r) => r.target)).toEqual(["ABC234", "LIVE22"]);
  });

  it("carries the room's details, and asks to Join an open room but Watch a started or full one", () => {
    const [open, started, full] = liveRowsOf(
      [],
      [entry("OPEN22", { scenario: "Rhino" }), entry("PLAY22", { started: true }), entry("FULL22", { seatsTaken: 2 })],
    );
    expect(open).toMatchObject({ action: "join", host: "Ann", scenario: "Rhino", players: 1, seatsTotal: 2, at: null });
    expect(started!.action).toBe("watch");
    expect(started!.started).toBe(true);
    expect(full!.action).toBe("watch");
  });

  it("with no public rooms (offline or a failed fetch) is just the recent rooms", () => {
    expect(liveRowsOf([{ code: "ABC234", role: "guest", at: 4 }], []).map((r) => r.target)).toEqual(["ABC234"]);
    expect(liveRowsOf([{ code: "ABC234", role: "guest", at: 4 }]).map((r) => r.target)).toEqual(["ABC234"]);
  });
});

describe("live row keys", () => {
  it("follow the room and its action, not its position", () => {
    const before = liveRowsOf([{ code: "ABC234", role: "guest", at: 4 }], [entry("LIVE22"), entry("LIVE33")]);
    const after = liveRowsOf([{ code: "ABC234", role: "guest", at: 4 }], [entry("LIVE11"), entry("LIVE33")]);
    expect(before.map(liveRowKey)).toEqual(["live:ABC234:rejoin", "live:LIVE22:join", "live:LIVE33:join"]);
    // LIVE33 keeps its key when a room is inserted ahead of it or removed; no key is ever another room's.
    expect(after.map(liveRowKey)).toContain("live:LIVE33:join");
    expect(new Set(after.map(liveRowKey)).size).toBe(after.length);
    expect(after.map(liveRowKey)).not.toContain("live:LIVE22:join");
  });
});

describe("both servers' rooms in one list (#1456)", () => {
  it("keeps the same code on two servers as two rows with their own keys", () => {
    const rows = liveRowsOf(
      [{ code: "ABC234", role: "guest", at: 4, server: "official" }],
      [entry("ABC234", { updatedAt: 9 }), entry("ABC234")].map((room, i) => ({
        ...room,
        server: i === 0 ? ("custom" as const) : ("official" as const),
      })),
    );
    expect(rows.map((row) => [row.kind, row.server, liveRowKey(row)])).toEqual([
      ["joined", "official", "live:ABC234:rejoin:official"],
      ["live", "custom", "live:ABC234:join:custom"],
    ]);
  });
});

describe("named and locked rooms (#1454)", () => {
  it("carries a public room's name and lock into its row, and none for rooms without", () => {
    const [named, plain] = liveRowsOf([], [entry("NAM234", { name: "Friday night", locked: true }), entry("PLN234")]);
    expect([named!.name, named!.locked]).toEqual(["Friday night", true]);
    expect([plain!.name, plain!.locked]).toEqual([null, false]);
  });
});
