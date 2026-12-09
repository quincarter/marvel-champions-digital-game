import { describe, expect, test } from "vitest";
import type { CampaignRecord } from "../engine/campaign-storage.js";
import type { PackRuntime } from "../packs/pack-runtime.js";
import {
  campaignCopyOf,
  campaignRoomMods,
  campaignSeatsOf,
  campaignStartBlock,
  lobbyCampaignOf,
  type CampaignStartRoom,
} from "./campaign-room.js";

const pack = (id: string, version = "1.0.0"): PackRuntime => ({ id, version, name: id }) as unknown as PackRuntime;
const heroName = (id: string): string => `Hero ${id}`;
const record = (seatNumbers: number[], extra: Record<string, unknown> = {}): CampaignRecord =>
  ({
    id: "run-1",
    campaignId: "rise-of-red-skull",
    name: "The Rise of Red Skull",
    updatedAt: 500,
    seats: seatNumbers.map((n) => ({ seatNumber: n, identityCardId: `id${n}` })),
    attempt: { nodeId: "n1" },
    ...extra,
  }) as unknown as CampaignRecord;
const room = (ids: string[], held: string[], role: CampaignStartRoom["role"] = "host"): CampaignStartRoom => ({
  role,
  seats: ids.map((id) => ({ id, holder: held.includes(id) ? `u-${id}` : null })),
});

describe("campaignSeatsOf", () => {
  test("one seat per record seat, in order, player p<n> by position", () => {
    expect(campaignSeatsOf(record([1]), heroName)).toEqual([{ id: "h1", label: "Hero id1", player: "p1" }]);
    expect(campaignSeatsOf(record([1, 2, 3, 4]), heroName).map((s) => s.player)).toEqual(["p1", "p2", "p3", "p4"]);
  });
  test("ids follow seat numbers, players follow position", () => {
    const seats = campaignSeatsOf(record([2, 4]), heroName);
    expect(seats.map((s) => [s.id, s.player])).toEqual([
      ["h2", "p1"],
      ["h4", "p2"],
    ]);
  });
  test("labels are cut at 80 characters", () => {
    expect(campaignSeatsOf(record([1]), () => "x".repeat(200))[0]!.label).toHaveLength(80);
  });
});

describe("lobbyCampaignOf", () => {
  const names = { heroName, issueName: (n: string) => (n === "n1" ? "Issue One" : undefined) };
  test("summarises the run", () => {
    expect(lobbyCampaignOf(record([1, 2]), names)).toEqual({
      runId: "run-1",
      campaignId: "rise-of-red-skull",
      name: "The Rise of Red Skull",
      issue: "Issue One",
      heroes: ["Hero id1", "Hero id2"],
    });
  });
  test("leaves issue off with no attempt or no name", () => {
    expect("issue" in lobbyCampaignOf(record([1], { attempt: undefined }), names)).toBe(false);
    expect("issue" in lobbyCampaignOf(record([1], { attempt: { nodeId: "zz" } }), names)).toBe(false);
  });
  test("clips long names", () => {
    const s = lobbyCampaignOf(record([1], { name: "n".repeat(120) }), { ...names, issueName: () => "i".repeat(99) });
    expect(s.name).toHaveLength(80);
    expect(s.issue).toHaveLength(80);
  });
});

describe("campaignRoomMods", () => {
  test("empty for a base run", () => {
    expect(campaignRoomMods(record([1]))).toEqual([]);
  });
  test("campaign pack, hero packs and house rules, each id once, in that order", () => {
    const mods = campaignRoomMods(
      record([1, 2], {
        pack: { id: "c", version: "1", name: "c", packs: [pack("c", "1.2.0"), pack("dep")] },
        heroPacks: [pack("dep"), pack("hero", "2.0.0")],
        houseRulePacks: [pack("rule"), pack("hero", "9.9.9")],
      }),
    );
    expect(mods).toEqual([
      { id: "c", version: "1.2.0" },
      { id: "dep", version: "1.0.0" },
      { id: "hero", version: "2.0.0" },
      { id: "rule", version: "1.0.0" },
    ]);
  });
});

describe("campaignStartBlock", () => {
  test("a guest cannot start", () => {
    expect(campaignStartBlock(record([1]), room(["h1"], ["h1"], "guest"))).toEqual({ reason: "not-host" });
  });
  test("needs a composed issue", () => {
    expect(campaignStartBlock(record([1], { attempt: undefined }), room(["h1"], ["h1"]))).toEqual({
      reason: "no-issue",
    });
  });
  test("seats that no longer match the run", () => {
    expect(campaignStartBlock(record([1, 2]), room(["h1"], ["h1"]))).toEqual({ reason: "seats-changed" });
    expect(campaignStartBlock(record([1, 2]), room(["h2", "h1"], ["h1", "h2"]))).toEqual({ reason: "seats-changed" });
    expect(campaignStartBlock(record([1]), room(["s1"], ["s1"]))).toEqual({ reason: "seats-changed" });
  });
  test("names unfilled seats", () => {
    expect(campaignStartBlock(record([1, 2, 3, 4]), room(["h1", "h2", "h3", "h4"], ["h1", "h3"]))).toEqual({
      reason: "unfilled",
      seatIds: ["h2", "h4"],
    });
  });
  test("one filled seat starts; four filled seats start", () => {
    expect(campaignStartBlock(record([1]), room(["h1"], ["h1"]))).toBeNull();
    const ids = ["h1", "h2", "h3", "h4"];
    expect(campaignStartBlock(record([1, 2, 3, 4]), room(ids, ids))).toBeNull();
  });
});

describe("campaignCopyOf", () => {
  test("rev is the storage revision; JSON round-trips", () => {
    const r = record([1], { revision: 7 });
    const copy = campaignCopyOf(r);
    expect(copy.rev).toBe(7);
    expect(copy.runId).toBe(r.id);
    expect(JSON.parse(copy.record)).toEqual(JSON.parse(JSON.stringify(r)));
  });
  test("a record from before revisions reads as 0", () => {
    expect(campaignCopyOf(record([1])).rev).toBe(0);
  });
});
