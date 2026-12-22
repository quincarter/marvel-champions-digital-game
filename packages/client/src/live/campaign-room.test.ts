import { describe, expect, test } from "vitest";
import type { CampaignRecord } from "../engine/campaign-storage.js";
import type { PackRuntime } from "../packs/pack-runtime.js";
import { MAX_LOG_BYTES } from "@mc/sync-worker/room-protocol";
import { stampOf } from "../campaign/campaign-stamp.js";
import {
  campaignCopyBytes,
  campaignCopyFits,
  campaignCopyOf,
  campaignRevOf,
  hydrateCampaignRecord,
  projectedCampaignRecord,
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
    position: { nextNodeId: "n2", resolved: {} },
    status: "active",
    ...extra,
  }) as unknown as CampaignRecord;
const room = (ids: string[], held: string[], role: CampaignStartRoom["role"] = "host"): CampaignStartRoom => ({
  role,
  seats: ids.map((id) => ({ id, holder: held.includes(id) ? `u-${id}` : null })),
  mods: [],
  modsAllowed: null,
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
  const names = {
    heroName,
    issueName: (n: string) => ({ n1: "Issue One", n2: "Issue Two" })[n],
    choiceLabel: "chosen in the Briefing",
  };
  test("summarises the run", () => {
    expect(lobbyCampaignOf(record([1, 2]), names)).toEqual({
      runId: "run-1",
      campaignId: "rise-of-red-skull",
      name: "The Rise of Red Skull",
      issue: "Issue One",
      heroes: ["Hero id1", "Hero id2"],
    });
  });
  test("an active run with no composed attempt names the position's next issue", () => {
    const summary = lobbyCampaignOf(record([1], { attempt: null }), names);
    expect(summary.issue).toBe("Issue Two");
    expect("finished" in summary).toBe(false);
  });
  test("a choice graph that has drawn no issue yet gets the generic label, not a finished run", () => {
    const summary = lobbyCampaignOf(
      record([1], { attempt: null, position: { nextNodeId: null, resolved: {} } }),
      names,
    );
    expect(summary.issue).toBe("chosen in the Briefing");
    expect("finished" in summary).toBe(false);
  });
  test("a name the story does not know leaves issue off (unknown), never finished", () => {
    const summary = lobbyCampaignOf(record([1], { attempt: { nodeId: "zz" } }), names);
    expect("issue" in summary).toBe(false);
    expect("finished" in summary).toBe(false);
  });
  test("a won or lost run is finished and names no issue", () => {
    for (const status of ["won", "lost"]) {
      const summary = lobbyCampaignOf(
        record([1], { status, attempt: null, position: { nextNodeId: null, resolved: {} } }),
        names,
      );
      expect(summary.finished).toBe(true);
      expect("issue" in summary).toBe(false);
    }
  });
  test("carries a result waiting to be recorded for the run's issue, and none for a finished run (issue #1568)", () => {
    const toRecord = (runId: string) => (runId === "run-1" ? ("win" as const) : null);
    expect(lobbyCampaignOf(record([1]), { ...names, toRecord }).toRecord).toBe("win");
    expect("toRecord" in lobbyCampaignOf(record([1]), { ...names, toRecord: () => null })).toBe(false);
    const done = lobbyCampaignOf(
      record([1], { status: "won", attempt: null, position: { nextNodeId: null, resolved: {} } }),
      { ...names, toRecord },
    );
    expect("toRecord" in done).toBe(false);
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
  test("a mod the server doesn't allow, unless the lobby had it already", () => {
    const run = record([1], { heroPacks: [pack("mod-a")] });
    const ruled = { ...room(["h1"], ["h1"]), modsAllowed: ["mod-b"] };
    expect(campaignStartBlock(run, ruled)).toEqual({ reason: "server-mods" });
    expect(campaignStartBlock(run, { ...ruled, mods: [{ id: "mod-a" }] })).toBeNull();
    expect(campaignStartBlock(run, { ...ruled, modsAllowed: ["mod-a"] })).toBeNull();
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
  test("a run with no online mark: the stamp's rev is the local revision", () => {
    for (const revision of [0, 1, 7, 400]) {
      const r = record([1], { revision, writeId: "w" });
      expect(campaignRevOf(r)).toBe(revision);
      expect(stampOf({ id: r.id as string, revision, writeId: "w" }).rev).toBe(revision);
      expect(campaignCopyOf(r).rev).toBe(revision);
    }
  });
  test("a copy and a promoted run carry the stamp's rev, not the local revision", () => {
    const parent = { branch: "host-a", rev: 12, writeId: "w12", ancestry: [] };
    const copy = record([1], {
      revision: 3,
      writeId: "x",
      online: { role: "copy", stamp: parent, runId: "r", receivedAt: 1 },
    });
    expect(campaignCopyOf(copy).rev).toBe(12);
    const run = record([1], {
      revision: 6,
      writeId: "y",
      online: { role: "run", branch: "b", parent, startLocal: 4 },
    });
    expect(campaignCopyOf(run).rev).toBe(14);
  });
});

describe("the copy's size", () => {
  const bigPack = (id: string): PackRuntime =>
    ({
      id,
      version: "1.0.0",
      name: id,
      requires: [],
      cards: Array.from({ length: 3000 }, (_, n) => ({ id: `${id}-${n}`, name: "c".repeat(200) })),
      abilities: {},
      decks: [],
    }) as unknown as PackRuntime;
  const modded = (): CampaignRecord =>
    record([1], {
      revision: 3,
      pack: { id: "camp", version: "1.0.0", name: "camp", packs: [bigPack("camp")] },
      heroPacks: [bigPack("hero")],
      houseRulePacks: [bigPack("rule")],
    });

  test("carried packs go out as references, so a large modded run fits", () => {
    const run = modded();
    expect(campaignCopyBytes({ runId: "r", rev: 1, record: JSON.stringify(run) })).toBeGreaterThan(MAX_LOG_BYTES);
    const copy = campaignCopyOf(run);
    expect(campaignCopyFits(copy)).toBe(true);
    const sent = JSON.parse(copy.record) as CampaignRecord;
    expect(sent.heroPacks).toEqual([
      { id: "hero", version: "1.0.0", name: "hero", requires: [], cards: [], abilities: {}, decks: [] },
    ]);
    expect(sent.pack?.packs.map((p) => [p.id, p.cards.length])).toEqual([["camp", 0]]);
    expect(sent.houseRulePacks?.[0]?.cards).toEqual([]);
  });

  test("a guest gets installed packs back by id and version; a missing one stays an empty reference", () => {
    const run = modded();
    const sent = projectedCampaignRecord(run);
    const installed = [bigPack("hero"), { ...bigPack("rule"), version: "2.0.0" }];
    const read = hydrateCampaignRecord(sent, installed);
    expect(read.heroPacks?.[0]?.cards).toHaveLength(3000);
    expect(read.houseRulePacks?.[0]?.cards).toEqual([]);
    expect(read.pack?.packs[0]?.cards).toEqual([]);
    expect(read.seats).toEqual(run.seats);
  });

  test("a log too large even without packs does not fit, counting the envelope's own escaping", () => {
    const huge = record([1], { notes: "q".repeat(MAX_LOG_BYTES) });
    expect(campaignCopyFits(campaignCopyOf(huge))).toBe(false);
    // Quotes are escaped twice (once in the record, once in the envelope): half as many still overflow.
    const quotes = record([1], { notes: '"'.repeat(Math.ceil(MAX_LOG_BYTES / 3)) });
    expect(campaignCopyFits(campaignCopyOf(quotes))).toBe(false);
  });
});
