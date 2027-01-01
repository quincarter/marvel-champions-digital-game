import { describe, expect, it } from "vitest";
import { CAMPAIGNS as CONTENT_CAMPAIGNS } from "@mc/content";
import { POOL_SCENARIOS, POOL_STARTER_DECKS } from "../content/pool.js";
import {
  DEFAULT_UNLOCK_PREFS,
  MAX_FRIENDS_WIN_POINTS,
  NO_PROGRESS,
  POINTS,
  UNLOCK_CAMPAIGNS,
  UNLOCK_HEROES,
  hasUnlockWave,
  UNLOCK_WAVES,
  Unlocks,
  devUnlockAllFrom,
  heroCycleOf,
  newsBetween,
  parseUnlockPrefs,
  progressOf,
  relock,
  scenarioCycleOf,
  unlockByHand,
  unlockBoxByHand,
  villainLabelOf,
  withEarnedSwitches,
  withWin,
  type UnlockPrefs,
  type UnlockProgress,
} from "./unlocks.js";

const scenario = (id: string) => POOL_SCENARIOS.find((s) => (s.id as string) === id)!;
const heroNamed = (name: string) => UNLOCK_HEROES.find((h) => h.name === name)!.identityCardId;
const won = (wonScenarioIds: string[], wonCampaignIds: string[] = []): UnlockProgress => ({
  ...NO_PROGRESS,
  wonScenarioIds,
  wonCampaignIds,
});
/** 750 points (a Galaxy's Most Wanted campaign, won and won on Expert) and nothing on the path opened by it. */
const RICH: UnlockProgress = { ...NO_PROGRESS, wonCampaignIds: ["gmw"], wonExpertCampaignIds: ["gmw"] };
const make = (progress: UnlockProgress = NO_PROGRESS, prefs: UnlockPrefs = DEFAULT_UNLOCK_PREFS) =>
  new Unlocks({ progress, prefs });

describe("the unlock path", () => {
  it("knows which cycles are on the unlock path", () => {
    expect(hasUnlockWave("cycle9")).toBe(true);
    expect(hasUnlockWave("cycle99")).toBe(false);
  });

  it("lists every wave the pool's scenarios and heroes come from", () => {
    const listed = new Set(UNLOCK_WAVES.map((w) => w.cycleId));
    for (const s of POOL_SCENARIOS) expect(listed, `${s.id as string}`).toContain(scenarioCycleOf(s));
    for (const d of POOL_STARTER_DECKS) expect(listed, d.name).toContain(heroCycleOf(d.identityCardId as string));
  });

  it("gives every campaign box's scenarios the box's own pack code, which the box prompt reads (#1336)", () => {
    for (const campaign of UNLOCK_CAMPAIGNS) {
      const inBox = POOL_SCENARIOS.filter((s) => (s.packCode as string) === campaign.campaignId);
      expect(inBox.length, campaign.campaignId).toBeGreaterThan(0);
      for (const s of inBox) expect(scenarioCycleOf(s), s.id as string).toBe(campaign.cycleId);
      // Every scenario the campaign itself names is in the box: one misfiled under another pack would drop out of
      // the prompt's "whole campaign" without the filter above noticing.
      const record = CONTENT_CAMPAIGNS.find((c) => (c.id as string) === campaign.campaignId);
      if (record) {
        const ids = inBox.map((s) => s.id as string);
        for (const id of record.scenarioIds) expect(ids, `${campaign.campaignId}: ${id as string}`).toContain(id);
      }
    }
  });

  it("gives every hero outside the Core Set exactly one way in: its box's cast or one villain", () => {
    for (const hero of UNLOCK_HEROES) {
      const wave = UNLOCK_WAVES.find((w) => w.cycleId === hero.cycleId)!;
      if (wave.starterHeroIds === "all") continue;
      const ways =
        (wave.starterHeroIds.includes(hero.identityCardId) ? 1 : 0) +
        wave.heroRewards.filter((r) => r.identityCardId === hero.identityCardId).length;
      expect(ways, hero.name).toBe(1);
    }
  });

  it("names only scenarios and heroes that exist", () => {
    const ids = new Set(POOL_SCENARIOS.map((s) => s.id as string));
    const heroes = new Set(UNLOCK_HEROES.map((h) => h.identityCardId));
    for (const wave of UNLOCK_WAVES) {
      if (wave.gate?.kind === "scenarioWin") for (const id of wave.gate.scenarioIds) expect(ids).toContain(id);
      for (const reward of wave.heroRewards) {
        expect(ids).toContain(reward.scenarioId);
        expect(heroes).toContain(reward.identityCardId);
      }
    }
    expect(UNLOCK_CAMPAIGNS.map((c) => c.campaignId)).toEqual([
      "trors",
      "gmw",
      "mts",
      "sm",
      "mut_gen",
      "mojo",
      "next_evol",
      "aoa",
      "aos",
      "fne",
      "shadowland",
    ]);
  });

  it("MojoMania opens and unlocks by hand with Mutant Genesis' wave (its cycle), and brings no cast of its own", () => {
    const mut = make({ ...NO_PROGRESS, wonCampaignIds: ["sm"] });
    expect(mut.campaignLock("mojo")).toBeNull();
    expect(make().campaignLock("mojo")).toBe(make().campaignLock("mut_gen"));
    expect(make().campaignLock("mojo")).not.toBeNull();
  });

  it("Shadowland opens with Fear No Evil's wave (cycle 11), under the Agents of S.H.I.E.L.D. campaign win, with no hero reward", () => {
    const won = make({ ...NO_PROGRESS, wonCampaignIds: ["aos"] });
    expect(won.campaignLock("shadowland")).toBeNull();
    expect(make().campaignLock("shadowland")).toBe(make().campaignLock("fne"));
    expect(make().campaignLock("shadowland")).not.toBeNull();
    const wave = UNLOCK_WAVES.find((w) => w.alsoCampaignIds?.includes("shadowland"));
    expect(wave?.cycleId).toBe("cycle11");
    expect(wave?.heroRewards).toEqual([]);
    for (const s of POOL_SCENARIOS.filter((s) => s.packCode === "shadowland")) {
      expect(scenarioCycleOf(s), s.id as string).toBe("cycle11");
      expect(won.scenarioLock(s), s.id as string).toBeNull();
      expect(make().scenarioLock(s), s.id as string).not.toBeNull();
    }
  });

  it("keeps the Core Set fully open and nothing else on a first launch", () => {
    const u = make();
    for (const s of POOL_SCENARIOS.filter((s) => scenarioCycleOf(s) === "core")) expect(u.scenarioLock(s)).toBeNull();
    for (const h of UNLOCK_HEROES.filter((h) => h.cycleId === "core")) expect(u.heroLock(h.identityCardId)).toBeNull();
    expect(u.scenarioLock(scenario("risky-business"))).toBe("Beat Rhino to unlock Wave 1");
    expect(u.heroLock(heroNamed("Thor"))).toBe("Beat Rhino to unlock Wave 1");
    expect(u.campaignLock("trors")).not.toBeNull();
  });

  it("opens heroes one villain at a time", () => {
    const rhino = make(won(["rhino"]));
    expect(rhino.heroLock(heroNamed("Captain America"))).toBeNull();
    expect(rhino.heroLock(heroNamed("Thor"))).toBe("Beat Ultron to unlock Thor");
    expect(rhino.heroLock(heroNamed("Black Widow"))).toBe("Beat Norman Osborn (Risky Business) to unlock Black Widow");
    expect(rhino.scenarioLock(scenario("breakout"))).toBeNull();
    // One Rhino win leaves the Core Set: The Rise of Red Skull opens with Wave 1.
    expect(rhino.scenarioLock(scenario("red-skull"))).toBeNull();
    expect(rhino.campaignLock("trors")).toBeNull();
    expect(rhino.campaignLock("gmw")).not.toBeNull();
    expect(make(won(["rhino", "ultron"])).heroLock(heroNamed("Thor"))).toBeNull();
  });

  it("seats a campaign box's cast when its wave opens, and the rest as its villains fall", () => {
    const goblin = make(won(["rhino"]));
    expect(goblin.campaignLock("trors")).toBeNull();
    expect(goblin.heroLock(heroNamed("Hawkeye"))).toBeNull();
    expect(goblin.heroLock(heroNamed("Spider-Woman"))).toBeNull();
    expect(goblin.heroLock(heroNamed("Ant-Man"))).toBe("Beat Crossbones to unlock Ant-Man");
    expect(make(won(["rhino", "crossbones"])).heroLock(heroNamed("Ant-Man"))).toBeNull();
    expect(goblin.campaignLock("gmw")).toBe(
      "Complete The Rise of Red Skull campaign to unlock The Galaxy's Most Wanted",
    );

    const skull = make(won(["rhino"], ["trors"]));
    expect(skull.campaignLock("gmw")).toBeNull();
    expect(skull.heroLock(heroNamed("Groot"))).toBeNull();
    expect(skull.heroLock(heroNamed("Venom"))).toBe("Beat Nebula to unlock Venom");
  });

  it("opens the Civil War box after the Agents of S.H.I.E.L.D. campaign, with Tigra and Hulkling, no campaign and Wonder Man and Hercules as leader rewards", () => {
    expect(hasUnlockWave("cycle10")).toBe(true);
    const wave = UNLOCK_WAVES.find((w) => w.cycleId === "cycle10")!;
    expect(wave.name).toBe("Civil War");
    expect(wave.gate).toEqual({
      kind: "campaignWin",
      campaignId: "aos",
      campaign: "Agents of S.H.I.E.L.D.",
    });
    expect(wave.campaignId).toBeUndefined();
    expect(wave.heroRewards).toEqual([
      { scenarioId: "registration-iron-man", identityCardId: "58001a" },
      { scenarioId: "resistance-captain-america", identityCardId: "59001a" },
    ]);
    expect(wave.starterHeroIds).toEqual(["56001a", "56029a"]);

    const fresh = make(NO_PROGRESS);
    expect(fresh.waveLock("cycle10")).toBe("Complete the Agents of S.H.I.E.L.D. campaign to unlock Civil War");
    expect(fresh.scenarioLock(scenario("registration-iron-man"))).toBe(
      "Complete the Agents of S.H.I.E.L.D. campaign to unlock Civil War",
    );
    expect(fresh.heroLock(heroNamed("Tigra"))).not.toBeNull();

    const finished = make(won([], ["aos"]));
    expect(finished.waveLock("cycle10")).toBeNull();
    expect(finished.scenarioLock(scenario("resistance-captain-america"))).toBeNull();
    expect(finished.heroLock(heroNamed("Tigra"))).toBeNull();
    expect(finished.heroLock(heroNamed("Hulkling"))).toBeNull();
    // The two hero-pack heroes stay locked until their leader is beaten.
    expect(finished.heroLock(heroNamed("Wonder Man"))).toBe("Beat Iron Man to unlock Wonder Man");
    expect(finished.heroLock(heroNamed("Hercules"))).toBe("Beat Captain America to unlock Hercules");
    const beaten = make(won(["registration-iron-man"], ["aos"]));
    expect(beaten.heroLock(heroNamed("Wonder Man"))).toBeNull();
    expect(beaten.heroLock(heroNamed("Hercules"))).not.toBeNull();
  });

  it("names a villain by its scenario when they differ", () => {
    expect(villainLabelOf("rhino")).toBe("Rhino");
    expect(villainLabelOf("infiltrate-the-museum")).toMatch(/\(Infiltrate the Museum\)$/);
  });

  it('names a Civil War leader once, not as "Iron Man (Registration: Iron Man)"', () => {
    expect(villainLabelOf("registration-iron-man")).toBe("Iron Man");
    expect(villainLabelOf("registration-captain-marvel")).toBe("Captain Marvel");
    expect(villainLabelOf("resistance-captain-america")).toBe("Captain America");
    expect(villainLabelOf("resistance-spider-woman")).toBe("Spider-Woman");
  });

  it("keeps a hero lock line short enough to wrap in two lines on a 360 px tile", () => {
    // The shelf tile keeps two caption lines of about 26 characters at 360 wide, then " · or N pts".
    for (const hero of ["Wonder Man", "Hercules"]) {
      const line = make(won([], ["aos"])).heroLock(heroNamed(hero)) ?? "";
      expect(line).not.toContain("(");
      expect(line.length).toBeLessThanOrEqual(40);
    }
  });
});

describe("opening things by hand", () => {
  it("opens everything with the setting or the dev param", () => {
    const all = make(NO_PROGRESS, { ...DEFAULT_UNLOCK_PREFS, unlockAll: true });
    const dev = new Unlocks({ progress: NO_PROGRESS, prefs: DEFAULT_UNLOCK_PREFS, devUnlockAll: true });
    for (const u of [all, dev]) {
      expect(u.everything).toBe(true);
      for (const c of UNLOCK_CAMPAIGNS) expect(u.campaignLock(c.campaignId)).toBeNull();
      for (const s of POOL_SCENARIOS) expect(u.scenarioLock(s)).toBeNull();
      for (const h of UNLOCK_HEROES) expect(u.heroLock(h.identityCardId)).toBeNull();
      expect(u.heroEarned(heroNamed("Thor"))).toBe(false);
    }
  });

  it("opens one hero, charging for it once and refunding nothing", () => {
    const thor = heroNamed("Thor");
    const progress: UnlockProgress = { ...RICH, wonScenarioIds: ["rhino"] };
    const prefs = unlockByHand(make(progress), { kind: "hero", identityCardId: thor });
    expect(prefs.charges).toEqual([{ id: `hero:${thor}`, points: POINTS.unlockHero }]);
    const opened = make(progress, prefs);
    expect(opened.heroLock(thor)).toBeNull();
    expect(opened.heroLock(heroNamed("Hulk"))).not.toBeNull();
    expect(opened.points()).toEqual({ earned: 850, spent: 150, total: 700 });

    const closed = make(progress, relock(prefs, { kind: "hero", identityCardId: thor }));
    expect(closed.heroLock(thor)).not.toBeNull();
    expect(closed.points().spent).toBe(POINTS.unlockHero);
    expect(closed.chargesFor({ kind: "hero", identityCardId: thor })).toEqual([]);
  });

  it("never spends points the player hasn't earned", () => {
    const thor = heroNamed("Thor");
    const poor = make(won(["rhino"]));
    expect(poor.canAfford({ kind: "hero", identityCardId: thor })).toBe(false);
    expect(unlockByHand(poor, { kind: "hero", identityCardId: thor })).toBe(poor.prefs);
    expect(poor.canAfford({ kind: "scenario", scenarioId: "red-skull" })).toBe(true);
  });

  it("charges nothing for what play already opened", () => {
    expect(make(won(["rhino"])).chargesFor({ kind: "hero", identityCardId: heroNamed("Captain America") })).toEqual([]);
    expect(make(won(["rhino"])).chargesFor({ kind: "campaign", campaignId: "trors" })).toEqual([]);
  });

  it("opens a campaign with its cast, out of the Saga's order", () => {
    const u = make(RICH, unlockByHand(make(RICH), { kind: "campaign", campaignId: "gmw" }));
    expect(u.campaignLock("gmw")).toBeNull();
    expect(u.campaignManual("gmw")).toBe(true);
    expect(u.heroLock(heroNamed("Groot"))).toBeNull();
    expect(u.heroLock(heroNamed("Venom"))).not.toBeNull();
    expect(u.points().spent).toBe(POINTS.unlockCampaign);
  });

  it("opens everything for free, with no points needed", () => {
    const u = make();
    expect(u.chargesFor({ kind: "everything" })).toEqual([]);
    expect(u.canAfford({ kind: "everything" })).toBe(true);
    const prefs = unlockByHand(u, { kind: "everything" });
    expect(prefs).toMatchObject({ unlockAll: true, charges: [] });
    expect(make(NO_PROGRESS, prefs).points()).toEqual({ earned: 0, spent: 0, total: 0 });
  });
});

describe("points and news", () => {
  it("scores first wins, Expert wins and campaigns", () => {
    const u = make({
      wonScenarioIds: ["klaw", "rhino"],
      wonExpertScenarioIds: ["rhino"],
      wonCampaignIds: ["trors"],
      wonExpertCampaignIds: ["trors"],
    });
    expect(u.points().earned).toBe(2 * 100 + 50 + 500 + 250);
  });

  it("says what a win just opened", () => {
    const before = make();
    const after = make(withWin(before.progress, "rhino", "expert"));
    expect(newsBetween(before, after)).toEqual({
      points: 150,
      unlocked: ["Wave 1", "The Rise of Red Skull", "Captain America", "Hawkeye", "Spider-Woman"],
    });
    const again = make(withWin(after.progress, "rhino", "standard"));
    expect(newsBetween(after, again)).toEqual({ points: 0, unlocked: [] });
  });

  it("announces no points and no unlocks while everything is open (`?unlock=all`, or the setting)", () => {
    const dev = (progress = NO_PROGRESS) => new Unlocks({ progress, prefs: DEFAULT_UNLOCK_PREFS, devUnlockAll: true });
    const before = dev();
    const after = dev(withWin(before.progress, "rhino", "standard"));
    expect(newsBetween(before, after)).toEqual({ points: 0, unlocked: [] });
    const everything = (progress = NO_PROGRESS) =>
      new Unlocks({ progress, prefs: { ...DEFAULT_UNLOCK_PREFS, unlockAll: true } });
    expect(newsBetween(everything(), everything(withWin(NO_PROGRESS, "rhino", "standard")))).toEqual({
      points: 0,
      unlocked: [],
    });
  });
});

describe("storage", () => {
  it("counts only wins", () => {
    const progress = progressOf(
      [
        { status: "won", config: { scenarioId: "rhino", difficulty: "standard" } },
        { status: "won", config: { scenarioId: "rhino", difficulty: "expert" } },
        { status: "lost", config: { scenarioId: "klaw", difficulty: "expert" } },
        { status: "abandoned", config: { scenarioId: "ultron" } },
      ],
      [
        { status: "won", campaignId: "trors", modes: { campaign: { expertCampaign: true } } },
        { status: "active", campaignId: "gmw" },
      ],
    );
    expect(progress).toEqual({
      wonScenarioIds: ["rhino"],
      wonExpertScenarioIds: ["rhino"],
      wonCampaignIds: ["trors"],
      wonExpertCampaignIds: ["trors"],
    });
  });

  it("never counts a won Try-it lesson as a clear", () => {
    const progress = progressOf(
      [
        { status: "won", guided: { kind: "mechanic" }, config: { scenarioId: "rhino", difficulty: "standard" } },
        { status: "won", guided: { kind: "aspect" }, config: { scenarioId: "klaw" } },
      ],
      [],
    );
    expect(progress.wonScenarioIds).toEqual([]);
  });

  it("reads the dev param", () => {
    expect(devUnlockAllFrom("?unlock=all")).toBe(true);
    expect(devUnlockAllFrom("?screen=seats&unlock=all")).toBe(true);
    expect(devUnlockAllFrom("?unlock=none")).toBe(false);
    expect(devUnlockAllFrom("")).toBe(false);
  });

  it("reads stored preferences defensively", () => {
    expect(parseUnlockPrefs(null)).toEqual(DEFAULT_UNLOCK_PREFS);
    expect(parseUnlockPrefs("not json")).toEqual(DEFAULT_UNLOCK_PREFS);
    expect(
      parseUnlockPrefs(
        '{"version":2,"unlockAll":"yes","heroIds":["03001a",4],"charges":[{"id":"hero:03001a","points":150},{}]}',
      ),
    ).toEqual({
      unlockAll: false,
      heroIds: ["03001a"],
      campaignIds: [],
      scenarioIds: [],
      charges: [{ id: "hero:03001a", points: 150 }],
    });
    // Before version 2, "Unlock everything" charged points; those charges are dropped rather than kept negative.
    expect(parseUnlockPrefs('{"unlockAll":true,"charges":[{"id":"hero:03001a","points":150}]}').charges).toEqual([]);
  });

  it("lists every pool hero once", () => {
    const ids = UNLOCK_HEROES.map((h) => h.identityCardId);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("your own decks", () => {
  it("locks only preconstructed decks", () => {
    const u = make();
    const thor = heroNamed("Thor");
    expect(u.deckLock({ identityCardId: thor, source: { kind: "precon" } })).toBe("Beat Rhino to unlock Wave 1");
    expect(u.deckLock({ identityCardId: thor, source: { kind: "imported" } })).toBeNull();
    expect(u.deckLock({ identityCardId: thor, source: { kind: "built" } })).toBeNull();
  });
});

describe("scenarios by hand", () => {
  it("opens one scenario on its own, for the price of a first win", () => {
    const u = make();
    expect(u.chargesFor({ kind: "scenario", scenarioId: "klaw" })).toEqual([]);
    expect(u.chargesFor({ kind: "scenario", scenarioId: "red-skull" })).toEqual([
      { id: "scenario:red-skull", points: POINTS.unlockScenario },
    ]);
    const opened = make(RICH, unlockByHand(make(RICH), { kind: "scenario", scenarioId: "red-skull" }));
    expect(opened.scenarioLock(scenario("red-skull"))).toBeNull();
    expect(opened.scenarioLock(scenario("zola"))).not.toBeNull();
    expect(opened.points().spent).toBe(POINTS.unlockScenario);
  });

  it("says where earned points came from", () => {
    const u = make({ ...NO_PROGRESS, wonScenarioIds: ["rhino"], wonExpertScenarioIds: ["rhino"] });
    expect(u.pointsSources()).toEqual([
      { label: "First win: Rhino", points: 100 },
      { label: "First Expert win: Rhino", points: 50 },
    ]);
    expect(make().pointsSources()).toEqual([]);
  });

  it("adds achievement points to what is earned, and spending still subtracts", () => {
    const progress = { ...NO_PROGRESS, wonScenarioIds: ["rhino"] };
    const u = new Unlocks({ progress, prefs: DEFAULT_UNLOCK_PREFS, achievementPoints: 75 });
    expect(u.points()).toEqual({ earned: POINTS.firstWin + 75, spent: 0, total: POINTS.firstWin + 75 });
    expect(u.pointsSources()).toContainEqual({ label: "Achievements", points: 75 });
    const spent = new Unlocks({
      progress,
      prefs: { ...DEFAULT_UNLOCK_PREFS, charges: [{ id: "scenario:x", points: 40 }] },
      achievementPoints: 75,
    });
    expect(spent.points()).toEqual({ earned: POINTS.firstWin + 75, spent: 40, total: POINTS.firstWin + 35 });
    expect(
      make(progress)
        .pointsSources()
        .some((s) => s.label === "Achievements"),
    ).toBe(false);
  });
});

describe("room games (#909)", () => {
  const room = (over: Record<string, unknown> = {}) => ({
    role: "host",
    gameKey: "r1:1",
    mode: "standard",
    mySeats: ["p1"],
    friends: ["Ann"],
    cheats: false,
    ...over,
  });
  const save = (players: number, roomPlay: ReturnType<typeof room> | undefined, extra: object = {}, id = "rhino") => ({
    status: "won",
    config: { scenarioId: id, difficulty: "standard", players: Array.from({ length: players }, () => ({})) },
    ...(roomPlay ? { roomPlay } : {}),
    ...extra,
  });
  const run = (saves: ReturnType<typeof save>[]) => progressOf(saves, []);

  it("a host who held a seat earns the firsts and the table bonus", () => {
    const p = run([save(2, room())]);
    expect(p.wonScenarioIds).toEqual(["rhino"]);
    expect(p.friendsWinTables).toEqual([2]);
    expect(new Unlocks({ progress: p, prefs: DEFAULT_UNLOCK_PREFS }).points().earned).toBe(
      POINTS.firstWin + POINTS.friendsWin[2],
    );
  });

  it("a host who held no seat earns nothing", () => {
    expect(run([save(2, room({ mySeats: [] }))])).toEqual(NO_PROGRESS);
  });

  it("a guest row earns the same firsts as a solo game", () => {
    const p = run([save(3, room({ role: "guest", mySeats: ["p2"] }))]);
    expect(p.wonScenarioIds).toEqual(["rhino"]);
    expect(p.friendsWinTables).toEqual([3]);
  });

  it("cheats, adjusted and competitive rows earn nothing", () => {
    expect(run([save(2, room({ cheats: true }))])).toEqual(NO_PROGRESS);
    expect(run([save(2, room(), { adjusted: true })])).toEqual(NO_PROGRESS);
    expect(run([save(2, room({ mode: "competitive" }))])).toEqual(NO_PROGRESS);
    expect(run([save(2, room(), { config: { scenarioId: "rhino", roomTeams: {}, players: [{}, {}] } })])).toEqual(
      NO_PROGRESS,
    );
  });

  it("pays the friends bonus once per table size", () => {
    const p = run([
      save(2, room({ gameKey: "a" })),
      save(2, room({ gameKey: "b" }), {}, "klaw"),
      save(4, room({ gameKey: "c", mode: "epic" }), {}, "ultron"),
    ]);
    expect(p.friendsWinTables).toEqual([2, 4]);
    expect(new Unlocks({ progress: p, prefs: DEFAULT_UNLOCK_PREFS }).points().earned).toBe(
      3 * POINTS.firstWin + POINTS.friendsWin[2] + POINTS.friendsWin[4],
    );
  });

  it("counts a game seen as a host row and a guest row once, by its game key", () => {
    const p = run([save(2, room({ mySeats: [] })), save(2, room({ role: "guest", mySeats: ["p1"] }))]);
    expect(p.friendsWinTables).toEqual([2]);
    expect(p.wonScenarioIds).toEqual(["rhino"]);
  });

  it("pays no friends bonus when no other person held a seat (only watchers)", () => {
    const p = run([save(2, room({ friends: [] }))]);
    expect(p.wonScenarioIds).toEqual(["rhino"]);
    expect(p.friendsWinTables).toBeUndefined();
  });

  it("leaves single-player progress as it was", () => {
    const p = run([save(1, undefined), save(2, undefined, {}, "klaw")]);
    expect(p).toEqual({ ...NO_PROGRESS, wonScenarioIds: ["klaw", "rhino"] });
    expect(p.friendsWinTables).toBeUndefined();
  });

  it("caps the friends bonus at every table size once", () => {
    expect(MAX_FRIENDS_WIN_POINTS).toBe(300);
  });
});

describe("Free picks: only the switches open and close things (issue #1833)", () => {
  const cap = "03001a"; // Rhino's reward
  const hawkeye = "04001a"; // The Rise of Red Skull's own cast, which a Rhino win opens
  const won = (ids: readonly string[], prefs: UnlockPrefs, wonCampaignIds: readonly string[] = []): Unlocks =>
    new Unlocks({ progress: { ...NO_PROGRESS, wonScenarioIds: ids, wonCampaignIds }, prefs });
  const freePicks: UnlockPrefs = { ...DEFAULT_UNLOCK_PREFS, freePicks: true };
  /** Everything a player can pick, and whether it is open. */
  const openIds = (u: Unlocks): string[] => [
    ...UNLOCK_HEROES.filter((h) => u.heroLock(h.identityCardId) === null).map((h) => h.identityCardId),
    ...POOL_SCENARIOS.filter((s) => u.scenarioLock(s) === null).map((s) => s.id as string),
    ...UNLOCK_CAMPAIGNS.filter((c) => u.campaignLock(c.campaignId) === null).map((c) => c.campaignId),
  ];

  const openWaves = (u: Unlocks) => UNLOCK_WAVES.filter((w) => u.waveLock(w.cycleId) === null).map((w) => w.cycleId);

  it("opens what has no switch with the wave's first switch, never by a win", () => {
    const won1 = won(["rhino"], withEarnedSwitches(won([], freePicks)));
    const wave = heroCycleOf(cap)!;
    expect(won1.waveLock(wave, "en")).toMatch(/^Switch on anything from /);
    const opened = won([], unlockByHand(won1, { kind: "hero", identityCardId: cap }));
    expect(opened.waveLock(wave)).toBeNull();
    expect(won([], relock(opened.prefs, { kind: "hero", identityCardId: cap })).waveLock(wave)).not.toBeNull();
  });

  it("turning it on closes nothing: what play and hand-opened campaigns had opened stays open", () => {
    const before = won(["rhino", "crossbones"], { ...freePicks, campaignIds: ["gmw"] }, ["trors"]);
    const after = won(["rhino", "crossbones"], withEarnedSwitches(before), ["trors"]);
    expect(after.switchesDecide).toBe(true);
    expect(openIds(after)).toEqual(openIds(before));
    // Nor what has no switch: a wave's modular sets and box guides, and the community decks with its cards.
    expect(openWaves(after)).toEqual(expect.arrayContaining(openWaves(before)));
    expect(withEarnedSwitches(after)).toBe(after.prefs);
  });

  it("does nothing while Free picks is off", () => {
    const u = won(["rhino"], DEFAULT_UNLOCK_PREFS);
    expect(withEarnedSwitches(u)).toBe(u.prefs);
  });

  it("a win or a finished campaign opens nothing and announces nothing, but still pays its points", () => {
    const prefs = withEarnedSwitches(won([], freePicks));
    const before = won([], prefs);
    const after = won(["rhino"], prefs, ["trors"]);
    expect(openIds(after)).toEqual(openIds(before));
    expect(after.heroLock(cap)).toBe("Switched off in Settings ▸ Unlocks (Free picks is on)");
    expect(after.scenarioLock(scenario("crossbones"))).not.toBeNull();
    expect(after.campaignLock("trors")).not.toBeNull();
    expect(newsBetween(before, after)).toEqual({ points: POINTS.firstWin + POINTS.campaign, unlocked: [] });
  });

  it("closes an earned hero, scenario and campaign, and opens each again for free", () => {
    for (const target of [
      { kind: "hero", identityCardId: cap },
      { kind: "scenario", scenarioId: "crossbones" },
      { kind: "campaign", campaignId: "trors" },
    ] as const) {
      const open = won(["rhino"], withEarnedSwitches(won(["rhino"], freePicks)));
      const id = "identityCardId" in target ? cap : "scenarioId" in target ? "crossbones" : "trors";
      expect(openIds(open)).toContain(id);
      const closed = won(["rhino"], relock(open.prefs, target));
      expect(openIds(closed)).not.toContain(id);
      const again = unlockByHand(closed, target);
      expect(openIds(won(["rhino"], again))).toContain(id);
      expect(again.charges).toEqual([]);
    }
  });

  it("gives a campaign's cast switches of their own, which its own switch turns on and off together", () => {
    const start = won([], withEarnedSwitches(won([], freePicks)));
    const opened = won([], unlockByHand(start, { kind: "campaign", campaignId: "trors" }));
    expect(opened.heroLock(hawkeye)).toBeNull();
    const without = won([], relock(opened.prefs, { kind: "hero", identityCardId: hawkeye }));
    expect(without.heroLock(hawkeye)).not.toBeNull();
    expect(without.campaignLock("trors")).toBeNull();
    const closed = won([], relock(opened.prefs, { kind: "campaign", campaignId: "trors" }));
    expect(openIds(closed)).toEqual(openIds(start));
    // One opened alone before the campaign is closed with it, and stays closed once Free picks is off.
    const alone = won([], unlockByHand(start, { kind: "hero", identityCardId: hawkeye }));
    const both = won([], unlockByHand(alone, { kind: "campaign", campaignId: "trors" }));
    const neither = relock(both.prefs, { kind: "campaign", campaignId: "trors" });
    const { freePicks: _on, freePicksSwitches: _switches, ...off } = neither;
    expect(won([], off).heroLock(hawkeye)).not.toBeNull();
    // The whole box from a scenario's prompt seats the cast as well.
    expect(won([], unlockBoxByHand(start, "trors")).heroLock(hawkeye)).toBeNull();
  });

  it("keeps the Saga's order once it is off again: what was earned was never opened by hand", () => {
    const on = won([], withEarnedSwitches(won([], freePicks, ["mut_gen"])), ["mut_gen"]);
    expect(on.campaignManual("next_evol")).toBe(true);
    const { freePicks: _on, freePicksSwitches: _switches, ...off } = on.prefs;
    expect(won([], off, ["mut_gen"]).campaignManual("next_evol")).toBe(false);
  });

  it("stamps a press later than the one it replaces, even one from a device whose clock runs ahead", () => {
    const ahead = Date.now() + 600_000;
    const prefs: UnlockPrefs = { ...freePicks, freePicksSwitches: { [`hero:${cap}`]: { on: false, at: ahead } } };
    const pressed = unlockByHand(won([], prefs), { kind: "hero", identityCardId: cap });
    expect(pressed.freePicksSwitches![`hero:${cap}`]).toEqual({ on: true, at: ahead + 1 });
  });

  it("leaves the Core Set open, and Unlock everything opens all of it", () => {
    const u = won([], withEarnedSwitches(won([], freePicks)));
    expect(u.heroLock("01001a")).toBeNull();
    expect(u.scenarioLock(scenario("rhino"))).toBeNull();
    expect(won([], { ...u.prefs, unlockAll: true }).heroLock(cap)).toBeNull();
  });

  it("is read back from storage only with Free picks itself", () => {
    const stored = { version: 2, freePicks: true, freePicksSwitches: { "hero:x": { on: false, at: 5 }, bad: 1 } };
    expect(parseUnlockPrefs(JSON.stringify(stored)).freePicksSwitches).toEqual({
      "hero:x": { on: false, at: 5 },
    });
    expect(parseUnlockPrefs(JSON.stringify({ ...stored, freePicks: false })).freePicksSwitches).toBeUndefined();
  });
});
