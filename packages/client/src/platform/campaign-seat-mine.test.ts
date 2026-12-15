import { describe, expect, it } from "vitest";
import { campaignSeatsHeldHere } from "./campaign-seat-mine.js";

const seat = (id: string, mine: boolean) => ({ id, mine }) as never;
const room = (over: object = {}) =>
  ({
    role: "host",
    connection: "connected",
    settings: { campaign: { runId: "run-1" } },
    seats: [seat("h1", true), seat("h2", false)],
    seatMove: { settling: [] },
    ...over,
  }) as never;

describe("the campaign seats this device plays", () => {
  it("is the room seats this device holds when the open room is the campaign room for this run", () => {
    const held = campaignSeatsHeldHere("run-1", room());
    expect([held(1), held(2), held(3)]).toEqual([true, false, false]);
  });

  it("counts a seat still settling after a reconnect as held", () => {
    const held = campaignSeatsHeldHere("run-1", room({ seatMove: { settling: ["h2"] } }));
    expect([held(1), held(2)]).toEqual([true, true]);
  });

  it("is every seat for an offline run: no room, a room that is not a campaign room, or one for another run", () => {
    const rooms = [
      room({ seats: [], settings: null, role: "none", connection: "idle" }),
      room({ settings: {} }),
      room({ settings: { campaign: { runId: "run-2" } } }),
    ];
    for (const state of rooms) {
      const held = campaignSeatsHeldHere("run-1", state);
      expect([held(1), held(2)]).toEqual([true, true]);
    }
  });
});
