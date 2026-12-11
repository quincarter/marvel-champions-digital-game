import { describe, expect, test } from "vitest";
import { roomHostFieldsOf } from "./room-host-fields.js";
import type { RoomState } from "./room-state.js";

const seat = (id: string, team: "registration" | "resistance", mine: boolean) => ({ id, team, mine });
const state = (settings: object, seats: readonly object[] = []) =>
  ({ settings, seats }) as unknown as Pick<RoomState, "settings" | "seats">;

describe("roomHostFieldsOf", () => {
  test("a standard room: play mode, Undo (Strict forces Off) and Cheats only when on", () => {
    expect(roomHostFieldsOf(state({ playMode: "strict", undo: "host", cheats: false }), "standard")).toEqual({
      roomPlayMode: "strict",
      roomUndo: "off",
    });
    expect(roomHostFieldsOf(state({ playMode: "relaxed", undo: "host", cheats: true }), "standard")).toMatchObject({
      roomPlayMode: "relaxed",
      roomUndo: "host",
      roomCheats: true,
    });
  });

  test("a Competitive room: teams and this device's seats, and no Undo or Cheats", () => {
    const seats = [seat("a", "registration", false), seat("b", "resistance", true)];
    const out = roomHostFieldsOf(state({ playMode: "strict", undo: "off", cheats: true }, seats), "competitive");
    expect(out).toEqual({
      roomPlayMode: "strict",
      roomTeams: { p1: "registration", p2: "resistance" },
      localSeats: ["p2"],
    });
  });
});
