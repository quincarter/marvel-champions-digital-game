import { describe, expect, it } from "vitest";
import type { LiveRoomEntry } from "@mc/sync-worker/room-protocol";
import {
  DEFAULT_LIVE_FILTERS,
  activeLiveFilters,
  filterLive,
  liveLanguagesOf,
  type LiveFilters,
} from "./live-filters.js";
import { NOTHING_HIDDEN } from "../platform/live-hidden.js";

const build = { appVersion: "1.9.0", contentVersion: "p1", rules: "r1" };
const room = (code: string, more: Partial<LiveRoomEntry> = {}): LiveRoomEntry => ({
  code,
  host: "Peter",
  mode: "strict",
  seatsTaken: 1,
  seatsTotal: 2,
  started: false,
  updatedAt: 1,
  build,
  ...more,
});
const mine = { build, hidden: NOTHING_HIDDEN };
const codes = (f: Partial<LiveFilters>, rooms: LiveRoomEntry[], who = mine) =>
  filterLive(rooms, { ...DEFAULT_LIVE_FILTERS, ...f }, who).map((r) => r.code);

describe("Live now filters (#1598)", () => {
  it("shows only rooms on this device's build by default, keeping listings that don't say", () => {
    const other = room("OTHERB", { build: { ...build, appVersion: "1.8.0" } });
    const noBuild = { ...room("NOBLDX") } as LiveRoomEntry & { build?: undefined };
    delete noBuild.build;
    const rooms = [room("SAMEBD"), other, noBuild];
    expect(codes({}, rooms)).toEqual(["SAMEBD", "NOBLDX"]);
    expect(codes({ sameBuild: false }, rooms)).toEqual(["SAMEBD", "OTHERB", "NOBLDX"]);
  });

  it("filters by difficulty, mode, campaign and language", () => {
    const rooms = [
      room("EXPERT", { difficulty: "expert", lang: "es" }),
      room("STANDR", { difficulty: "standard", lang: "en" }),
      room("EPICRM", { kind: "epic" }),
      room("CAMPGN", { campaign: true }),
    ];
    expect(codes({ difficulty: "expert" }, rooms)).toEqual(["EXPERT"]);
    expect(codes({ kind: "epic" }, rooms)).toEqual(["EPICRM"]);
    expect(codes({ kind: "campaign" }, rooms)).toEqual(["CAMPGN"]);
    expect(codes({ kind: "standard" }, rooms)).toEqual(["EXPERT", "STANDR"]);
    expect(codes({ lang: "es" }, rooms)).toEqual(["EXPERT"]);
    expect(liveLanguagesOf(rooms)).toEqual(["en", "es"]);
  });

  it("filters to rooms with a free seat and rooms not started", () => {
    const rooms = [room("FULLRM", { seatsTaken: 2 }), room("STARTD", { started: true }), room("OPENRM")];
    expect(codes({ seatsFree: true }, rooms)).toEqual(["STARTD", "OPENRM"]);
    expect(codes({ notStarted: true }, rooms)).toEqual(["FULLRM", "OPENRM"]);
  });

  it("searches the scenario, room name and host, forgiving accents and a typo", () => {
    const rooms = [room("RHINOX", { scenario: "Rhino" }), room("KLAWXX", { scenario: "Klaw", host: "Señor" })];
    expect(codes({ query: "rhno" }, rooms)).toEqual(["RHINOX"]);
    expect(codes({ query: "senor" }, rooms)).toEqual(["KLAWXX"]);
  });

  it("hides hidden rooms unless asked to show them", () => {
    const hidden = { rooms: new Set(["official:HIDDEN"]), hosts: new Map(), serverHost: "" };
    const rooms = [room("HIDDEN"), room("SHOWNX")];
    expect(codes({}, rooms, { build, hidden })).toEqual(["SHOWNX"]);
    expect(codes({ showHidden: true }, rooms, { build, hidden })).toEqual(["HIDDEN", "SHOWNX"]);
  });

  it("counts the filters that narrow the list", () => {
    expect(activeLiveFilters(DEFAULT_LIVE_FILTERS)).toBe(0);
    expect(activeLiveFilters({ ...DEFAULT_LIVE_FILTERS, sameBuild: false, seatsFree: true, query: "x" })).toBe(2);
  });
});
