import { describe, expect, it } from "vitest";
import { NO_ROOM, type RoomDevice, type RoomParticipant, type RoomSeat, type RoomState } from "../live/room-state.js";
import { en } from "../i18n/en.js";
import { es } from "../i18n/es.js";
import { myBuildReason, reasonText, refusalWords, seatRows, startBlock, wordsText } from "./room-lobby-model.js";

const settings = {
  playMode: "strict" as const,
  undo: "off" as const,
  cheats: false,
  tableRules: {},
  mods: [],
  multiSeat: false,
  chat: true,
  appVersion: "1.0.0",
  contentVersion: "1",
};
const WINDOWS: RoomDevice = { platform: "windows", form: "desktop" };
const WEB: RoomDevice = { platform: "web", form: "desktop" };

const seat = (over: Partial<RoomSeat> = {}): RoomSeat => ({
  id: "s1",
  label: "",
  holder: null,
  holderName: null,
  holderConnected: false,
  mismatch: false,
  mine: false,
  player: null,
  takenOver: false,
  away: false,
  requests: [],
  requestedByMe: false,
  deck: null,
  deckProblem: null,
  ...over,
});

/** A room where the guest's build differs from the host's rules code (same version). */
function room(host: RoomDevice | undefined, me: RoomDevice | undefined, role: "host" | "guest" = "guest"): RoomState {
  const iAmHost = role === "host";
  const participants: RoomParticipant[] = [
    {
      id: "h",
      name: "Host",
      role: "host",
      me: iAmHost,
      buildMatches: true,
      seats: [],
      ...(host ? { device: host } : {}),
    },
    {
      id: "g",
      name: "Guest",
      role: "watcher",
      me: !iAmHost,
      buildMatches: false,
      buildGap: "rules",
      seats: [],
      ...(me ? { device: me } : {}),
    },
  ];
  return {
    ...NO_ROOM,
    role,
    connection: "connected",
    settings,
    seats: [seat()],
    participants,
    buildMatches: iAmHost,
    buildGap: "rules",
  };
}

describe("a same-version build mismatch names the two sides", () => {
  it("host on the Windows app, guest on the web version", () => {
    const reason = myBuildReason(room(WINDOWS, WEB));
    expect(reason).toEqual({ key: "room.seat.buildAppHost", params: { platform: "Windows", version: "1.0.0" } });
    const text = reasonText(reason);
    expect(text).toContain("The host is on the Windows app (1.0.0) and you're on the web version");
    expect(text).toContain("the app, or the browser for both");
  });

  it("host on the web version, guest on the macOS app", () => {
    const text = reasonText(myBuildReason(room(WEB, { platform: "macos", form: "desktop" })));
    expect(text).toContain("The host is on the web version and you're on the macOS app (1.0.0)");
  });

  it("has Spanish words for each pair", () => {
    for (const key of [
      "room.seat.buildAppHost",
      "room.seat.buildWebHost",
      "room.seat.theirBuildWeb",
      "room.seat.theirBuildApp",
      "room.start.buildWeb",
      "room.start.buildApp",
      "join.link.heading",
      "join.link.body",
      "join.link.continue",
    ] as const) {
      expect(es[key], key).toBeTruthy();
      expect(es[key], key).not.toBe(en[key]);
    }
    expect(es["room.seat.buildAppHost"]).toContain("{platform}");
    expect(wordsText({ key: "room.seat.buildAppHost", params: { platform: "Windows", version: "1.0.0" } })).toContain(
      "Windows",
    );
  });

  it("keeps the generic words when a side sent no platform, or both are the same kind", () => {
    expect(myBuildReason(room(undefined, WEB))).toBe("room.seat.differentBuild");
    expect(myBuildReason(room(WINDOWS, undefined))).toBe("room.seat.differentBuild");
    expect(myBuildReason(room(WEB, WEB))).toBe("room.seat.differentBuild");
    expect(myBuildReason(room(WINDOWS, { platform: "linux", form: "desktop" }))).toBe("room.seat.differentBuild");
  });

  it("does not touch the other gaps", () => {
    const hostNewer = { ...room(WINDOWS, WEB), buildGap: "hostNewer" as const };
    expect(myBuildReason(hostNewer)).toBe("room.seat.differentVersion");
  });

  it("words a refused join with the platforms", () => {
    const words = refusalWords({ reason: "build-mismatch", seq: 1 }, room(WINDOWS, WEB));
    expect(words?.key).toBe("room.seat.buildAppHost");
    expect(refusalWords({ reason: "build-mismatch", seq: 1 }, room(undefined, undefined))?.key).toBe(
      "room.seat.differentBuild",
    );
  });

  it("tells the host which side is the web version", () => {
    const base = room(WINDOWS, WEB, "host");
    const held = {
      ...base,
      seats: [seat({ holder: "g", holderName: "Guest", holderConnected: true, mismatch: true })],
    };
    const ctx = { tableReady: true, installed: [], packsUsed: [] } as never;
    expect(startBlock(held, ctx)?.key).toBe("room.start.buildWeb");
    const asked = { ...base, seats: [seat({ requests: [{ participant: "g", name: "Guest" }] as never })] };
    expect(seatRows(asked, { installed: [] } as never)[0]?.requests[0]?.reason).toBe("room.seat.theirBuildWeb");
  });
});
