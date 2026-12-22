import { describe, expect, it } from "vitest";
import { lineStamp, type OnlineMark } from "../campaign/campaign-stamp.js";
import { countDeviceSaves, isSyncedKey } from "../sync/join-preview.js";
import { mergerFor } from "../sync/sync-merge.js";
import {
  CAMPAIGN_SEATS_KEY,
  campaignSeatIn,
  lastSeatOf,
  MAX_CAMPAIGN_SEATS,
  mergeCampaignSeats,
  nextCampaignSeats,
  parseCampaignSeats,
  type CampaignSeat,
} from "./campaign-seat-memory.js";

const text = (...entries: CampaignSeat[]): string => JSON.stringify(entries);
const seat = (run: string, number: number, at: number): CampaignSeat => ({ run, seat: number, at });

describe("the synced campaign seats (#1481)", () => {
  it("reads nothing from a value it did not write, and keeps the good entries beside a bad one", () => {
    for (const bad of [null, 7, "", "{", "null", "{}", '[{"run":"a","seat":0,"at":1}]', '[{"run":"","seat":1,"at":1}]'])
      expect(parseCampaignSeats(bad)).toEqual([]);
    expect(parseCampaignSeats(`[null,{"run":"a","seat":"2","at":1},{"run":"b","seat":2,"at":1}]`)).toEqual([
      seat("b", 2, 1),
    ]);
  });

  it("is written when a hero is taken, changed or played again", () => {
    const first = nextCampaignSeats(null, "a", 2, 10)!;
    expect(campaignSeatIn(first, "a")).toEqual(seat("a", 2, 10));
    expect(campaignSeatIn(first, "b")).toBeNull();
    expect(campaignSeatIn(nextCampaignSeats(first, "a", 2, 99), "a")).toEqual(seat("a", 2, 99));
    const both = nextCampaignSeats(first, "b", 1, 20)!;
    expect(parseCampaignSeats(both)).toEqual([seat("b", 1, 20), seat("a", 2, 10)]);
    expect(campaignSeatIn(nextCampaignSeats(both, "a", 3, 30), "a")).toEqual(seat("a", 3, 30));
  });

  it("outlives what it replaces when the other device's clock runs ahead", () => {
    const ahead = text(seat("a", 1, 9_000));
    const mine = nextCampaignSeats(ahead, "a", 2, 10)!;
    expect(campaignSeatIn(mergeCampaignSeats(ahead, mine), "a")?.seat).toBe(2);
  });

  it("merges run by run, alike whichever device merges", () => {
    const phone = text(seat("a", 2, 10), seat("b", 1, 40));
    const pc = text(seat("a", 3, 20), seat("c", 1, 5));
    const merged = mergeCampaignSeats(phone, pc);
    expect(parseCampaignSeats(merged)).toEqual([seat("b", 1, 40), seat("a", 3, 20), seat("c", 1, 5)]);
    expect(mergeCampaignSeats(pc, phone)).toBe(merged);
    expect(mergeCampaignSeats(merged, phone)).toBe(merged);
    const [one, two] = [text(seat("a", 1, 7)), text(seat("a", 2, 7))];
    expect(mergeCampaignSeats(one, two)).toBe(mergeCampaignSeats(two, one));
    expect(mergeCampaignSeats("junk", one)).toBe(one);
  });

  it("keeps the newest runs once there are too many", () => {
    const many = JSON.stringify(Array.from({ length: MAX_CAMPAIGN_SEATS }, (_, i) => seat(`run-${i}`, 1, i)));
    const next = parseCampaignSeats(nextCampaignSeats(many, "new", 1, 1_000));
    expect(next).toHaveLength(MAX_CAMPAIGN_SEATS);
    expect(next[0]?.run).toBe("new");
    expect(next.some((entry) => entry.run === "run-0")).toBe(false);
    // Also on a device whose clock is behind every run kept.
    const ahead = JSON.stringify(Array.from({ length: MAX_CAMPAIGN_SEATS }, (_, i) => seat(`run-${i}`, 1, 5_000 + i)));
    const late = nextCampaignSeats(ahead, "new", 2, 10);
    expect(campaignSeatIn(late, "new")?.seat).toBe(2);
    expect(parseCampaignSeats(late)).toHaveLength(MAX_CAMPAIGN_SEATS);
  });

  it("syncs with its own merger, and is no save that a device joining sync would lose", () => {
    const key = `ls:${CAMPAIGN_SEATS_KEY}`;
    expect(isSyncedKey(key)).toBe(true);
    expect(mergerFor(key)).toBe(mergeCampaignSeats);
    expect(countDeviceSaves([{ key, value: text(seat("a", 1, 1)) }]).other).toBe(0);
  });
});

describe("lastSeatOf", () => {
  const copy = (seatNumber: number, receivedAt: number): OnlineMark => ({
    role: "copy",
    stamp: lineStamp("a", 1),
    runId: "a",
    receivedAt,
    seatNumber,
  });

  it("without a synced seat goes by this device's own copy, as it does without sync", () => {
    expect(lastSeatOf(copy(2, 5), null)).toBe(2);
    expect(lastSeatOf(undefined, null)).toBeUndefined();
  });

  it("takes the synced seat on a device with no copy, and over any copy", () => {
    expect(lastSeatOf(undefined, seat("a", 3, 10))).toBe(3);
    expect(lastSeatOf(copy(2, 5), seat("a", 3, 10))).toBe(3);
    expect(lastSeatOf(copy(2, 11), seat("a", 3, 10))).toBe(3);
    expect(lastSeatOf({ role: "run", branch: "x", parent: lineStamp("a", 1), seatNumber: 2 }, seat("a", 3, 10))).toBe(
      3,
    );
  });
});
