import { describe, expect, test } from "vitest";
import { DEFAULT_MERGERS, mergeModInstalls, mergeRetainedRow, mergerFor, mergeUnlocks } from "./sync-merge.js";

const prefs = (over: Record<string, unknown>) =>
  JSON.stringify({ version: 2, unlockAll: false, heroIds: [], campaignIds: [], scenarioIds: [], charges: [], ...over });

describe("mergeUnlocks", () => {
  test("keeps Free picks on when either side has it on (issue #1302)", () => {
    expect(JSON.parse(mergeUnlocks(prefs({ freePicks: true }), prefs({}))).freePicks).toBe(true);
    expect(JSON.parse(mergeUnlocks(prefs({}), prefs({ freePicks: true }))).freePicks).toBe(true);
    expect(JSON.parse(mergeUnlocks(prefs({}), prefs({}))).freePicks).toBeUndefined();
  });

  test("keeps the later Free picks choice, so switching it off holds after a sync (issue #1302)", () => {
    // Device A turns it on and syncs; device B (which has that copy) turns it off later.
    const onA = prefs({ freePicks: true, freePicksAt: 100 });
    const offB = prefs({ freePicksAt: 200 });
    for (const merged of [mergeUnlocks(onA, offB), mergeUnlocks(offB, onA)]) {
      expect(JSON.parse(merged).freePicks).toBeUndefined();
      expect(JSON.parse(merged).freePicksAt).toBe(200);
    }
    // Then A turns it back on, later still: on wins again.
    const onAgain = prefs({ freePicks: true, freePicksAt: 300 });
    expect(JSON.parse(mergeUnlocks(JSON.stringify(JSON.parse(mergeUnlocks(onA, offB))), onAgain)).freePicks).toBe(true);
    // Both off: the later stamp is kept. Equal stamps: on if either side is on.
    expect(JSON.parse(mergeUnlocks(prefs({ freePicksAt: 100 }), offB))).toMatchObject({ freePicksAt: 200 });
    expect(JSON.parse(mergeUnlocks(prefs({ freePicksAt: 100 }), offB)).freePicks).toBeUndefined();
    expect(JSON.parse(mergeUnlocks(onA, prefs({ freePicksAt: 100 }))).freePicks).toBe(true);
    // A stamped off beats an old unstamped on.
    expect(JSON.parse(mergeUnlocks(prefs({ freePicks: true }), offB)).freePicks).toBeUndefined();
  });

  test("merges Free picks' switches one by one, the last press winning (issue #1833)", () => {
    const side = (freePicksSwitches: object | undefined, over: object = {}) =>
      prefs({ freePicks: true, freePicksAt: 100, freePicksSwitches, ...over });
    const a = side({ nebula: { on: false, at: 50 }, hulk: { on: true, at: 0 } });
    const b = side({ nebula: { on: true, at: 0 }, hulk: { on: true, at: 0 }, thor: { on: true, at: 60 } });
    const both = { nebula: { on: false, at: 50 }, hulk: { on: true, at: 0 }, thor: { on: true, at: 60 } };
    for (const merged of [mergeUnlocks(a, b), mergeUnlocks(b, a)]) {
      expect(JSON.parse(merged).freePicksSwitches).toEqual(both);
    }
    // A copy from before there were switches takes the other's; Free picks off, or on again later, drops them.
    expect(JSON.parse(mergeUnlocks(side(undefined), b)).freePicksSwitches.thor).toEqual({ on: true, at: 60 });
    expect(JSON.parse(mergeUnlocks(a, prefs({ freePicksAt: 200 }))).freePicksSwitches).toBeUndefined();
    expect(JSON.parse(mergeUnlocks(a, side({}, { freePicksAt: 300 }))).freePicksSwitches).toEqual({});
  });

  test("a pick switched off on one device leaves the other's list too (issue #1833)", () => {
    const side = (heroIds: string[], freePicksSwitches: object) =>
      prefs({ freePicks: true, freePicksAt: 100, freePicksSwitches, heroIds });
    const a = side([], { "hero:thor": { on: false, at: 50 } });
    const b = side(["hulk", "thor"], { "hero:thor": { on: true, at: 10 }, "hero:hulk": { on: true, at: 60 } });
    for (const merged of [mergeUnlocks(a, b), mergeUnlocks(b, a)]) expect(JSON.parse(merged).heroIds).toEqual(["hulk"]);
  });

  test("unions picks, keeps every charge at its larger value, and ORs the switches", () => {
    const merged = JSON.parse(
      mergeUnlocks(
        prefs({ heroIds: ["h2", "h1"], charges: [{ id: "hero:h1", points: 150 }], unlockAll: true }),
        prefs({
          heroIds: ["h1", "h3"],
          scenarioIds: ["s1"],
          charges: [
            { id: "hero:h1", points: 150 },
            { id: "scenario:s1", points: 100 },
          ],
          officialPrintAndPlay: true,
        }),
      ),
    );
    expect(merged).toEqual({
      version: 2,
      unlockAll: true,
      officialPrintAndPlay: true,
      heroIds: ["h1", "h2", "h3"],
      campaignIds: [],
      scenarioIds: ["s1"],
      charges: [
        { id: "hero:h1", points: 150 },
        { id: "scenario:s1", points: 100 },
      ],
    });
  });

  test("is symmetric for the data, and defaults ({}) lose nothing", () => {
    const a = prefs({ heroIds: ["h1"], charges: [{ id: "hero:h1", points: 150 }] });
    expect(JSON.parse(mergeUnlocks(a, "{}"))).toMatchObject({
      heroIds: ["h1"],
      charges: [{ id: "hero:h1", points: 150 }],
    });
    expect(JSON.parse(mergeUnlocks("{}", a))).toEqual(JSON.parse(mergeUnlocks(a, "{}")));
  });

  test("drops charges stored at another version, as loading does", () => {
    const old = JSON.stringify({ version: 1, charges: [{ id: "everything", points: 999 }] });
    expect(JSON.parse(mergeUnlocks(old, prefs({}))).charges).toEqual([]);
  });

  test("text that isn't an object loses to text that is", () => {
    const a = prefs({ heroIds: ["h1"] });
    expect(mergeUnlocks("garbage", a)).toBe(a);
    expect(mergeUnlocks(a, "garbage")).toBe(a);
    expect(mergeUnlocks("garbage", "junk")).toBe("garbage");
  });
});

describe("mergeModInstalls", () => {
  it("unions both devices' packs and keeps the first kind seen for a pack on both", () => {
    const merged = JSON.parse(
      mergeModInstalls(JSON.stringify({ a: "hero", b: "art" }), JSON.stringify({ b: "scenario", c: "modular" })),
    );
    expect(merged).toEqual({ a: "hero", b: "art", c: "modular" });
  });

  it("drops non-text kinds, caps at the reader's 500, and lets bad text lose to a record", () => {
    const many = Object.fromEntries(Array.from({ length: 600 }, (_, i) => [`p${i}`, "hero"]));
    expect(Object.keys(JSON.parse(mergeModInstalls(JSON.stringify(many), "{}")))).toHaveLength(500);
    expect(Object.keys(JSON.parse(mergeModInstalls(JSON.stringify(many), JSON.stringify({ z: "art" }))))).toHaveLength(
      500,
    );
    expect(JSON.parse(mergeModInstalls(JSON.stringify({ a: 1, b: "art" }), JSON.stringify({ c: "hero" })))).toEqual({
      b: "art",
      c: "hero",
    });
    const a = JSON.stringify({ a: "hero" });
    expect(mergeModInstalls(a, "garbage")).toBe(a);
    expect(mergeModInstalls("garbage", a)).toBe(a);
    expect(mergeModInstalls("garbage", "junk")).toBe("garbage");
  });

  it("is registered for the mc-mod-installs key", () => {
    expect(DEFAULT_MERGERS["ls:mc-mod-installs"]).toBe(mergeModInstalls);
  });
});

describe("mergeRetainedRow (Codex review, PR #1403)", () => {
  const row = (over: Record<string, unknown> = {}) =>
    JSON.stringify({
      id: "g",
      status: "won",
      round: 5,
      updatedAt: 100,
      config: { scenarioId: "rhino", players: [] },
      ...over,
    });
  const both = (a: string, b: string) => [mergeRetainedRow(a, b), mergeRetainedRow(b, a)];

  it("keeps the newer reading of the save, in either order", () => {
    const old = row();
    const newer = row({ updatedAt: 200, round: 4 });
    expect(both(old, newer)).toEqual([newer, newer]);
  });

  it("keeps a backfilled summary over the row kept before it, in either order", () => {
    const before = row({ summary: { lossReason: null, heroesDefeated: 0 } });
    // A backfill raises the save's stamp and adds counters: either alone decides it.
    const backfilled = row({ updatedAt: 150, summary: { lossReason: null, heroesDefeated: 0, teamUpsPlayed: 2 } });
    expect(both(before, backfilled)).toEqual([backfilled, backfilled]);
    const sameStamp = row({ summary: { lossReason: null, heroesDefeated: 0, teamUpsPlayed: 2 } });
    expect(both(before, sameStamp)).toEqual([sameStamp, sameStamp]);
    expect(both(row(), before)).toEqual([before, before]);
  });

  it("breaks a full tie by the text, so both devices end with the same row", () => {
    const one = row({ round: 5 });
    const two = row({ round: 6 });
    const [first, second] = both(one, two);
    expect(first).toBe(second);
    expect([one, two]).toContain(first);
    expect(both(one, one)).toEqual([one, one]);
  });

  it("a row beats text that is not one; two bad values give the same one in either order", () => {
    const good = row();
    expect(both(good, "{oops")).toEqual([good, good]);
    expect(both("[1]", "{oops")).toEqual(["{oops", "{oops"]);
  });

  it("two bad values that aren't strings give one of them, the same in either order, never empty text", () => {
    // Compared by their JSON text ("null" > "7"), so either order gives the same one.
    expect(both(null as unknown as string, 7 as unknown as string)).toEqual([null, null]);
    expect(both({ a: 1 } as unknown as string, [2] as unknown as string)).toEqual([{ a: 1 }, { a: 1 }]);
    // A string beats a non-string, even an empty one.
    expect(both("", 7 as unknown as string)).toEqual(["", ""]);
    expect(both("{oops", null as unknown as string)).toEqual(["{oops", "{oops"]);
  });

  it("is registered for every kept game's key by prefix; other keys keep their own merger or none", () => {
    expect(mergerFor("ls:mc-retained-progress:g1")).toBe(mergeRetainedRow);
    expect(mergerFor("ls:mc-retained-progress:anything:else")).toBe(mergeRetainedRow);
    expect(mergerFor("ls:mc-retained-progressive")).toBeUndefined();
    expect(mergerFor("ls:mc-unlocks")).toBe(mergeUnlocks);
    expect(mergerFor("ls:mc-settings")).toBeUndefined();
    expect(mergerFor("ls:mc-unlocks", {})).toBeUndefined();
  });
});
