import { describe, expect, it } from "vitest";
import { ROOM_IDLE_MS } from "@mc/sync-worker/room-protocol";
import { DEFAULT_MERGERS } from "../sync/sync-merge.js";
import { countDeviceSaves, hasDeviceSaves } from "../sync/join-preview.js";
import {
  mergeSeatBeacons,
  nextSeatBeacon,
  parseSeatBeacon,
  SEAT_BEACON_EVERY_MS,
  SEAT_BEACON_KEY,
  seatBeaconRoom,
} from "./seat-beacon.js";

const at = (code: string | null, time: number) => JSON.stringify({ code, at: time });
const facts = { code: "ABC234", held: true, gained: false, gone: false, over: false };

describe("the synced seat beacon (#886)", () => {
  it("names a room only while the room could still be there", () => {
    expect(seatBeaconRoom(at("ABC234", 1000), 2000)).toBe("ABC234");
    expect(seatBeaconRoom(at("ABC234", 1000), 1000 + ROOM_IDLE_MS)).toBeNull();
    expect(seatBeaconRoom(at(null, 1000), 2000)).toBeNull();
  });

  it("reads nothing from a value it did not write", () => {
    for (const bad of [
      null,
      7,
      "",
      "{",
      "null",
      '{"code":"ABC234"}',
      '{"code":"<b>","at":1}',
      '{"code":"ABC234","at":"x"}',
    ])
      expect(parseSeatBeacon(bad)).toBeNull();
  });

  it("is written when a seat is taken, again each hour, and ended only for the room it names", () => {
    expect(nextSeatBeacon(null, facts, 5)).toBe(at("ABC234", 5));
    expect(nextSeatBeacon(at("ABC234", 5), facts, 6)).toBeNull();
    expect(nextSeatBeacon(at("ABC234", 5), facts, 5 + SEAT_BEACON_EVERY_MS)).toBe(
      at("ABC234", 5 + SEAT_BEACON_EVERY_MS),
    );
    expect(nextSeatBeacon(at("ABC234", 5), { ...facts, held: false }, 9)).toBeNull();
    expect(nextSeatBeacon(at("ABC234", 5), { ...facts, held: false, gone: true }, 9)).toBe(at(null, 9));
    expect(nextSeatBeacon(at("ABC234", 5), { ...facts, over: true }, 9)).toBe(at(null, 9));
    expect(nextSeatBeacon(at("XYZ789", 5), { ...facts, over: true }, 9)).toBeNull();
    expect(nextSeatBeacon(null, { ...facts, code: null }, 9)).toBeNull();
  });

  it("does not trade places forever with a seat held in another room, and always outlives what it replaces", () => {
    const other = at("XYZ789", 1000);
    expect(nextSeatBeacon(other, facts, 1001)).toBeNull();
    expect(nextSeatBeacon(other, { ...facts, gained: true }, 1001)).toBe(at("ABC234", 1001));
    expect(nextSeatBeacon(other, facts, 1000 + 2 * SEAT_BEACON_EVERY_MS)).not.toBeNull();
    // The other device's clock runs ahead: the write still wins the merge.
    const ahead = at("XYZ789", 9_000_000);
    const mine = nextSeatBeacon(ahead, { ...facts, gained: true }, 1001)!;
    expect(mergeSeatBeacons(ahead, mine)).toBe(mine);
  });

  it("merges alike whichever device merges", () => {
    const pairs = [
      [at("ABC234", 1), at("XYZ789", 2), at("XYZ789", 2)],
      [at(null, 3), at("ABC234", 2), at(null, 3)],
      [at(null, 2), at("ABC234", 2), at("ABC234", 2)],
      [at("ABC234", 2), "junk", at("ABC234", 2)],
    ] as const;
    for (const [a, b, result] of pairs) {
      expect(mergeSeatBeacons(a, b)).toBe(result);
      expect(mergeSeatBeacons(b, a)).toBe(result);
    }
    expect(mergeSeatBeacons(at("ABC234", 2), at("XYZ789", 2))).toBe(mergeSeatBeacons(at("XYZ789", 2), at("ABC234", 2)));
    expect(parseSeatBeacon(mergeSeatBeacons("junk", null))).toEqual({ code: null, at: 0 });
  });

  it("is merged by sync, and is no save that a device joining sync would lose", () => {
    expect(DEFAULT_MERGERS[`ls:${SEAT_BEACON_KEY}`]).toBeDefined();
    expect(hasDeviceSaves(countDeviceSaves([{ key: `ls:${SEAT_BEACON_KEY}`, value: at("ABC234", 1) }]))).toBe(false);
  });
});
