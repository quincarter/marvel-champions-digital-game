import { afterEach, describe, expect, it } from "vitest";
import { useEnglish, useSpanish } from "../i18n/test-language.js";
import {
  DEFAULT_UNLOCK_PREFS,
  NO_PROGRESS,
  UNLOCK_CAMPAIGNS,
  UNLOCK_HEROES,
  UNLOCK_WAVES,
  Unlocks,
  gateHintOf,
  unlockBoxByHand,
  unlockByHand,
  type UnlockPrefs,
  withEarnedSwitches,
} from "../progression/unlocks.js";
import {
  confirmOf,
  pointsRowOf,
  rowTapOf,
  tapOf,
  printAndPlayRowOf,
  printAndPlayTapOf,
  freePicksRowOf,
  freePicksTapOf,
  unlockAllRowOf,
  unlockListRowsOf,
  unlocksSummaryOf,
  type UnlockListRow,
} from "./unlocks-model.js";

const thor = UNLOCK_HEROES.find((h) => h.name === "Thor")!.identityCardId;
const groot = UNLOCK_HEROES.find((h) => h.name === "Groot")!.identityCardId;
const spiderMan = UNLOCK_HEROES.find((h) => h.name === "Spider-Man (Peter Parker)")!.identityCardId;
/** 750 points (a Galaxy's Most Wanted campaign, won and won on Expert) and nothing on the path opened by it. */
const rich = (prefs: UnlockPrefs = DEFAULT_UNLOCK_PREFS) =>
  new Unlocks({ progress: { ...NO_PROGRESS, wonCampaignIds: ["gmw"], wonExpertCampaignIds: ["gmw"] }, prefs });
const make = (prefs: UnlockPrefs = DEFAULT_UNLOCK_PREFS, wonScenarioIds: string[] = []) =>
  new Unlocks({ progress: { ...NO_PROGRESS, wonScenarioIds }, prefs });
type SwitchRow = Extract<UnlockListRow, { kind: "hero" | "campaign" | "scenario" }>;
const rowOf = (rows: readonly UnlockListRow[], id: string) => rows.find((r) => r.id === id) as SwitchRow;

describe("campaign row hints", () => {
  it("each volume's hint names its own box and the campaign that gates it, so a copied hint fails", () => {
    const rows = unlockListRowsOf(make()).filter(
      (row): row is Extract<UnlockListRow, { kind: "campaign" | "scenario" | "hero" }> => row.kind === "campaign",
    );
    expect(rows).toHaveLength(UNLOCK_CAMPAIGNS.length);
    for (const row of rows) {
      const campaign = UNLOCK_CAMPAIGNS.find((c) => `campaign:${c.campaignId}` === row.id)!;
      const wave = UNLOCK_WAVES.find((w) => w.cycleId === campaign.cycleId)!;
      const gate = wave.gate!;
      expect(row.detail.endsWith(wave.campaignId === campaign.campaignId ? wave.name : campaign.name)).toBe(true);
      expect(row.detail.startsWith(gateHintOf(gate))).toBe(true);
      expect(row.title).toBe(`Vol. ${campaign.volume} · ${campaign.name}`);
    }
    const mojo = rows.find((row) => row.id === "campaign:mojo");
    expect(mojo?.detail).toBe("Complete the Sinister Motives campaign to unlock MojoMania");
  });
});

describe("unlockListRowsOf", () => {
  it("lists campaigns, then each wave with what opens it and its heroes", () => {
    const rows = unlockListRowsOf(make());
    expect(rows[0]).toMatchObject({ kind: "section", title: "Campaigns" });
    expect(rowOf(rows, "campaign:trors")).toMatchObject({
      title: "Vol. 1 · The Rise of Red Skull",
      state: "off",
      detail: "Beat Rhino to unlock The Rise of Red Skull",
    });
    expect(rows.find((r) => r.id === "wave:core")).toMatchObject({ status: "Always open" });
    expect(rowOf(rows, `hero:${spiderMan}`)).toMatchObject({ state: "always", detail: "Core Set" });
    expect(rowOf(rows, `hero:${thor}`)).toMatchObject({ state: "off", detail: "Beat Rhino to unlock Wave 1" });
    expect(rows.filter((r) => r.kind === "hero")).toHaveLength(UNLOCK_HEROES.length);
  });

  it("tells a hero earned by play from one opened by hand", () => {
    expect(rowOf(unlockListRowsOf(make(DEFAULT_UNLOCK_PREFS, ["rhino", "ultron"])), `hero:${thor}`)).toMatchObject({
      state: "earned",
      detail: "Earned · Beat Ultron",
    });
    const byHand = unlockByHand(rich(), { kind: "hero", identityCardId: thor });
    expect(rowOf(unlockListRowsOf(rich(byHand)), `hero:${thor}`)).toMatchObject({ state: "on" });
    const all = unlockListRowsOf(make({ ...DEFAULT_UNLOCK_PREFS, unlockAll: true }));
    expect(rowOf(all, `hero:${thor}`).state).toBe("all");
    expect(all.find((r) => r.id === "wave:wave1")).toMatchObject({ status: "Unlocked by setting", open: true });
  });

  it("shows a campaign's cast as coming with it", () => {
    const prefs = unlockByHand(rich(), { kind: "campaign", campaignId: "gmw" });
    const rows = unlockListRowsOf(rich(prefs));
    expect(rowOf(rows, "campaign:gmw")).toMatchObject({ state: "on" });
    expect(rowOf(rows, `hero:${groot}`)).toMatchObject({ state: "all", detail: "Comes with its campaign" });
  });
});

describe("taps", () => {
  it("asks before anything that costs points, and switches off without asking", () => {
    const u = rich();
    const tap = rowTapOf(u, rowOf(unlockListRowsOf(u), `hero:${thor}`));
    expect(tap).toMatchObject({
      kind: "confirm",
      confirm: { title: "Unlock Thor by hand?", confirmLabel: "Spend 150", affordable: true },
    });

    const opened = rich(unlockByHand(u, { kind: "hero", identityCardId: thor }));
    const off = rowTapOf(opened, rowOf(unlockListRowsOf(opened), `hero:${thor}`));
    expect(off).toMatchObject({ kind: "apply", prefs: { heroIds: [] } });

    // Paid for once: back on without asking again.
    if (off?.kind !== "apply") throw new Error("expected apply");
    const reopened = rowTapOf(rich(off.prefs), rowOf(unlockListRowsOf(rich(off.prefs)), `hero:${thor}`));
    expect(reopened).toMatchObject({ kind: "apply", prefs: { heroIds: [thor] } });
  });

  it("does nothing for a row with no switch", () => {
    const rows = unlockListRowsOf(make());
    expect(rowTapOf(make(), rowOf(rows, `hero:${spiderMan}`))).toBeNull();
  });

  it("says what a confirm costs, that it isn't refunded, and how to earn it instead", () => {
    const hero = confirmOf(rich(), { kind: "hero", identityCardId: thor });
    expect(hero.body).toBe(
      "This costs 150 of your 750 champion points, leaving 600. Switching it off later won't refund them. " +
        "Or beat Ultron to unlock Thor for free, and earn points for the win. " +
        "This is for Thor's precon: a Thor deck you import or build plays already.",
    );
    const campaign = confirmOf(rich(), { kind: "campaign", campaignId: "gmw" });
    expect(campaign.body).toContain("Its cast (Groot and Rocket Raccoon) comes with it.");
  });

  describe("in Spanish", () => {
    afterEach(useEnglish);

    it("words Settings ▸ Unlocks' wave and campaign rows in Spanish", () => {
      useSpanish();
      const rows = unlockListRowsOf(make());
      expect(rows.find((r) => r.id === "wave:wave1")).toMatchObject({
        status: "Vence a Rhino para desbloquear Ciclo 1",
      });
      expect(rowOf(rows, "campaign:trors")).toMatchObject({
        detail: "Vence a Rhino para desbloquear La Tiranía de Cráneo Rojo",
      });
      expect(rowOf(rows, "scenario:red-skull")).toMatchObject({
        detail: "Vence a Rhino para desbloquear La Tiranía de Cráneo Rojo",
      });
    });

    it("words a confirm from the same parts", () => {
      useSpanish();
      const hero = confirmOf(rich(), { kind: "hero", identityCardId: thor });
      expect(hero.title).toBe("¿Desbloquear Thor con puntos?");
      expect(hero.confirmLabel).toBe("Gastar 150");
      expect(hero.body).toBe(
        "Cuesta 150 de tus 750 puntos de campeón; te quedarán 600. Si lo desactivas más tarde, no se te devolverán. " +
          "O vence a Ultron para desbloquear a Thor gratis y ganar puntos por la victoria. " +
          "Esto es para el mazo preconstruido de Thor: si importas o creas un mazo de Thor, ya puedes jugarlo.",
      );
      expect(confirmOf(rich(), { kind: "everything" }).confirmLabel).toBe("Desbloquear todo");
    });
  });

  it("won't let a player spend points they haven't earned", () => {
    const short = confirmOf(make(DEFAULT_UNLOCK_PREFS, ["rhino"]), { kind: "hero", identityCardId: thor });
    expect(short).toMatchObject({ title: "Not enough champion points", affordable: false, confirmLabel: "" });
    expect(short.body).toBe(
      "Unlocking Thor costs 150 points, and you have 100. Win games to earn more. Or beat Ultron to unlock Thor " +
        "for free, and earn points for the win. Or turn on Unlock everything in Settings ▸ Unlocks to open " +
        "everything for free, with points off.",
    );
  });

  it("makes Unlock everything free, but still asks first", () => {
    const everything = tapOf(make(), { kind: "everything" }, false);
    expect(everything).toMatchObject({
      kind: "confirm",
      confirm: { title: "Unlock everything for free?", affordable: true, confirmLabel: "Unlock everything" },
    });
    if (everything?.kind !== "confirm") throw new Error("expected confirm");
    expect(everything.confirm.body).toContain("nothing is charged");
    expect(tapOf(make({ ...DEFAULT_UNLOCK_PREFS, unlockAll: true }), { kind: "everything" }, true)).toMatchObject({
      kind: "apply",
      prefs: { unlockAll: false },
    });
  });
});

describe("summaries", () => {
  it("reads in Spanish once Spanish is picked (#390)", () => {
    useSpanish();
    try {
      const byHand = unlockByHand(rich(), { kind: "hero", identityCardId: thor });
      expect(unlocksSummaryOf(rich(byHand))).toMatch(
        /^600 puntos de campeón · 2 de 12 ciclos abiertos · 1 desbloqueado a mano\. Siguiente: /,
      );
    } finally {
      useEnglish();
    }
  });

  it("leads with champion points", () => {
    expect(unlocksSummaryOf(make())).toBe("0 champion points · 1 of 12 waves open. Next: Beat Rhino to unlock Wave 1.");
    const byHand = unlockByHand(rich(), { kind: "hero", identityCardId: thor });
    expect(unlocksSummaryOf(rich(byHand))).toBe(
      "600 champion points · 2 of 12 waves open · 1 unlocked by hand. Next: Beat Rhino to unlock Wave 1.",
    );
    expect(unlocksSummaryOf(make({ ...DEFAULT_UNLOCK_PREFS, unlockAll: true }))).toBe(
      "Unlock everything is on: everything is open, and champion points are off.",
    );
    expect(pointsRowOf(make({ ...DEFAULT_UNLOCK_PREFS, unlockAll: true })).title).toBe("Champion points: off");
    expect(pointsRowOf(make(DEFAULT_UNLOCK_PREFS, ["rhino"])).title).toBe("Champion points: 100");
  });

  it("notes the dev param on the Unlock everything row", () => {
    const dev = new Unlocks({ progress: NO_PROGRESS, prefs: DEFAULT_UNLOCK_PREFS, devUnlockAll: true });
    expect(unlockAllRowOf(dev).detail).toContain("?unlock=all");
    expect(unlockAllRowOf(make()).on).toBe(false);
  });
});

describe("points header", () => {
  it("says where every point came from, and starts at none", () => {
    expect(pointsRowOf(make()).detail).toMatch(/^No points yet: you earn them by winning\. Spent 0\./);
    expect(pointsRowOf(make(DEFAULT_UNLOCK_PREFS, ["rhino"])).detail).toMatch(
      /^Earned 100: First win: Rhino \(\+100\)\. Spent 0\./,
    );
  });
});

describe("scenario rows", () => {
  it("lists each wave's scenarios with a switch, the Core Set's always open", () => {
    const rows = unlockListRowsOf(make());
    expect(rowOf(rows, "scenario:rhino")).toMatchObject({ state: "always" });
    expect(rowOf(rows, "scenario:red-skull")).toMatchObject({
      state: "off",
      detail: "Beat Rhino to unlock The Rise of Red Skull",
    });
    // Red Skull ships in The Rise of Red Skull's box, so its switch asks which (issue #1336).
    expect(rowTapOf(rich(), rowOf(rows, "scenario:red-skull"))).toMatchObject({
      kind: "confirm",
      confirm: { title: "Red Skull is part of The Rise of Red Skull", confirmLabel: "Just this: 100" },
    });
  });
});

describe("scenario switches under Free picks (issue #1336)", () => {
  const free: UnlockPrefs = { ...DEFAULT_UNLOCK_PREFS, freePicks: true };

  it("opens a scenario pack's scenario for free on a tap, and closes it again", () => {
    // The reporter's examples: Norman Osborn (Green Goblin) and The Wrecking Crew, scenario packs in no campaign box.
    for (const id of ["risky-business", "breakout"]) {
      const row = rowOf(unlockListRowsOf(make(free)), `scenario:${id}`);
      expect(row).toMatchObject({ state: "off", detail: "Beat Rhino to unlock Wave 1" });
      const tap = rowTapOf(make(free), row);
      expect(tap?.kind).toBe("apply");
      const opened = tap?.kind === "apply" ? tap.prefs : DEFAULT_UNLOCK_PREFS;
      expect(opened.scenarioIds).toEqual([id]);
      expect(opened.charges).toEqual([]);
      const reopened = rowOf(unlockListRowsOf(make(opened)), `scenario:${id}`);
      expect(reopened).toMatchObject({ state: "on", detail: "Unlocked by hand" });
      expect(rowTapOf(make(opened), reopened)).toEqual({ kind: "apply", prefs: { ...opened, scenarioIds: [] } });
    }
  });
});

describe("a scenario from a campaign box asks: just this one, or the whole campaign (issue #1336)", () => {
  const free: UnlockPrefs = { ...DEFAULT_UNLOCK_PREFS, freePicks: true };
  const gmwScenarios = [
    "brotherhood-of-badoon",
    "escape-the-museum",
    "infiltrate-the-museum",
    "nebula",
    "ronan-the-accuser",
  ];

  it("asks under Free picks, with both ways free", () => {
    const tap = rowTapOf(make(free), rowOf(unlockListRowsOf(make(free)), "scenario:nebula"));
    expect(tap).toEqual({
      kind: "confirm",
      confirm: {
        target: { kind: "scenario", scenarioId: "nebula" },
        title: "Nebula is part of The Galaxy's Most Wanted",
        body:
          "Open just Nebula, or the whole campaign: the campaign, its cast (Groot and Rocket Raccoon) and all 5 of " +
          "its scenarios. Each scenario keeps its own switch either way. Free picks is on, so either costs nothing.",
        affordable: true,
        confirmLabel: "Just this scenario",
        box: { campaignId: "gmw", label: "Whole campaign" },
      },
    });
  });

  it("opens just the scenario, or the campaign and every scenario, each on its own switch afterwards", () => {
    const one = unlockByHand(make(free), { kind: "scenario", scenarioId: "nebula" });
    expect(one).toMatchObject({ scenarioIds: ["nebula"], campaignIds: [], charges: [] });
    const all = unlockBoxByHand(make(free), "gmw");
    expect(all).toMatchObject({ scenarioIds: gmwScenarios, campaignIds: ["gmw"], charges: [] });
    const rows = unlockListRowsOf(make(all));
    for (const id of gmwScenarios) expect(rowOf(rows, `scenario:${id}`)).toMatchObject({ state: "on" });
    // One scenario switched back off: the rest of the box stays open.
    const tap = rowTapOf(make(all), rowOf(rows, "scenario:nebula"));
    expect(tap).toMatchObject({ kind: "apply", prefs: { scenarioIds: gmwScenarios.filter((id) => id !== "nebula") } });
  });

  it("with points, shows both costs and drops the whole-campaign way when it can't be afforded", () => {
    // 750 points: Nebula's 100 is affordable, the campaign's 300 and its five scenarios' 500 are not.
    const confirm = confirmOf(rich(), { kind: "scenario", scenarioId: "nebula" });
    expect(confirm).toMatchObject({ affordable: true, confirmLabel: "Just this: 100" });
    expect(confirm.body).toContain("Just this scenario costs 100 points; the whole campaign costs 800. You have 750.");
    expect(confirm.box).toBeUndefined();
    expect(confirmOf(make(), { kind: "scenario", scenarioId: "nebula" })).toMatchObject({
      affordable: false,
      title: "Not enough champion points",
    });
  });

  it("with enough points, charges the campaign and each scenario once", () => {
    const wealthy = new Unlocks({ progress: NO_PROGRESS, prefs: DEFAULT_UNLOCK_PREFS, achievementPoints: 1000 });
    expect(confirmOf(wealthy, { kind: "scenario", scenarioId: "nebula" }).box).toEqual({
      campaignId: "gmw",
      label: "Whole campaign: 800",
    });
    const all = unlockBoxByHand(wealthy, "gmw");
    expect(all.charges.reduce((sum, c) => sum + c.points, 0)).toBe(800);
    expect(new Set(all.charges.map((c) => c.id)).size).toBe(6);
    // Short of points: nothing changes.
    const short = rich();
    expect(unlockBoxByHand(short, "gmw")).toBe(short.prefs);
  });

  it("doesn't charge again for a campaign already open by hand", () => {
    const wealthy = new Unlocks({
      progress: NO_PROGRESS,
      prefs: { ...DEFAULT_UNLOCK_PREFS, campaignIds: ["gmw"] },
      achievementPoints: 1000,
    });
    expect(confirmOf(wealthy, { kind: "scenario", scenarioId: "nebula" }).box?.label).toBe("Whole campaign: 500");
    expect(unlockBoxByHand(wealthy, "gmw").charges.map((c) => c.points)).toEqual([100, 100, 100, 100, 100]);
  });

  it("reopens a scenario paid for once even below zero points, without the whole campaign (synced spends)", () => {
    // Two devices spent the same points offline; the merged charges leave the balance below zero. Nebula was paid
    // for and switched off, so it reopens free; the rest of the box still costs points the player doesn't have.
    const charges = [
      { id: "scenario:nebula", points: 100 },
      { id: "hero:spent-elsewhere", points: 300 },
    ];
    const overdrawn = make({ ...DEFAULT_UNLOCK_PREFS, charges });
    expect(overdrawn.points().total).toBeLessThan(0);
    const confirm = confirmOf(overdrawn, { kind: "scenario", scenarioId: "nebula" });
    expect(confirm).toMatchObject({ affordable: true, title: "Nebula is part of The Galaxy's Most Wanted" });
    expect(confirm.box).toBeUndefined();
    expect(unlockByHand(overdrawn, { kind: "scenario", scenarioId: "nebula" }).scenarioIds).toEqual(["nebula"]);
    expect(unlockBoxByHand(overdrawn, "gmw")).toBe(overdrawn.prefs);
  });

  it("says a free way in when there is one", () => {
    expect(confirmOf(rich(), { kind: "scenario", scenarioId: "nebula" }).body).toContain(
      "Or complete The Rise of Red Skull campaign",
    );
  });

  it("asks nothing for a box with nothing left to open", () => {
    const opened = make({ ...free, campaignIds: ["gmw"], scenarioIds: gmwScenarios.filter((id) => id !== "nebula") });
    expect(rowTapOf(opened, rowOf(unlockListRowsOf(opened), "scenario:nebula"))).toEqual({
      kind: "apply",
      prefs: { ...opened.prefs, scenarioIds: gmwScenarios },
    });
  });
});

describe("official print-and-play switch", () => {
  it("is off on a fresh profile, with its label and a short helper", () => {
    expect(printAndPlayRowOf(make())).toEqual({
      title: "Official print-and-play sets",
      detail: "Free sets from the publisher: Kree Fanatic",
      on: false,
    });
  });

  it("writes only its own pref, on and back off", () => {
    const on = printAndPlayTapOf(make());
    expect(on.officialPrintAndPlay).toBe(true);
    expect(printAndPlayRowOf(make(on)).on).toBe(true);
    expect(printAndPlayTapOf(make(on))).toEqual(DEFAULT_UNLOCK_PREFS);
  });

  it("is untouched by Unlock everything, in either direction", () => {
    expect(tapOf(make(), { kind: "everything" }, false)?.kind).toBe("confirm");
    const optedIn = make({ ...DEFAULT_UNLOCK_PREFS, officialPrintAndPlay: true, unlockAll: true });
    expect(tapOf(optedIn, { kind: "everything" }, true)).toMatchObject({
      kind: "apply",
      prefs: { unlockAll: false, officialPrintAndPlay: true },
    });
    expect(printAndPlayRowOf(make({ ...DEFAULT_UNLOCK_PREFS, unlockAll: true })).on).toBe(false);
  });
});

describe("Free picks (issue #1302)", () => {
  afterEach(() => useEnglish());

  it("opens a hero for free, straight away, with no confirm and no charge", () => {
    const unlocks = make({ ...DEFAULT_UNLOCK_PREFS, freePicks: true });
    const tap = tapOf(unlocks, { kind: "hero", identityCardId: "05001a" }, false);
    expect(tap?.kind).toBe("apply");
    if (tap?.kind !== "apply") return;
    expect(tap.prefs.heroIds).toEqual(["05001a"]);
    expect(tap.prefs.charges).toEqual([]);
    expect(make(tap.prefs).heroLock("05001a")).toBeNull();
  });

  it("flips only its own flag, and says so in the points line", () => {
    const off = make();
    expect(freePicksRowOf(off)).toMatchObject({ on: false });
    const on = freePicksTapOf(off, 1000);
    expect(on.freePicks).toBe(true);
    expect(on.freePicksAt).toBe(1000);
    expect(pointsRowOf(make(on)).detail).toContain("Free picks is on");
    const back = freePicksTapOf(make(on), 2000);
    expect(back.freePicks).toBeUndefined();
    expect(back.freePicksAt).toBe(2000);
  });

  it("puts what was earned on a live switch, off and on again (issue #1833)", () => {
    const earned = make({ ...DEFAULT_UNLOCK_PREFS, freePicks: true }, ["ebony-maw"]);
    const nebula = "hero:22001a";
    const open = make(withEarnedSwitches(earned), ["ebony-maw"]);
    const row = rowOf(unlockListRowsOf(open), nebula);
    expect(row).toMatchObject({ state: "on", detail: "Earned · Beat Ebony Maw" });
    const off = rowTapOf(open, row);
    if (off?.kind !== "apply") throw new Error("expected the switch to turn off");
    const closed = make(off.prefs, ["ebony-maw"]);
    const closedRow = rowOf(unlockListRowsOf(closed), nebula);
    expect(closedRow).toMatchObject({ state: "off", detail: "Off. Switch it on to open it" });
    expect(rowTapOf(closed, closedRow)?.kind).toBe("apply");
    // Turning Free picks off brings back what was earned.
    const back = make(freePicksTapOf(closed), ["ebony-maw"]);
    expect(rowOf(unlockListRowsOf(back), nebula).state).toBe("earned");
  });

  it("has no switch outside the Core Set that can't be pressed", () => {
    const played = make({ ...DEFAULT_UNLOCK_PREFS, freePicks: true, campaignIds: ["gmw"] }, ["rhino", "ebony-maw"]);
    const rows = unlockListRowsOf(make(withEarnedSwitches(played), ["rhino", "ebony-maw"]));
    const stuck = rows.filter((r) => "state" in r && r.state !== "on" && r.state !== "off" && r.state !== "always");
    expect(stuck).toEqual([]);
  });

  it("doesn't point at a next wave, which no longer opens anything", () => {
    const u = make({ ...DEFAULT_UNLOCK_PREFS, freePicks: true });
    expect(unlocksSummaryOf(make(withEarnedSwitches(u)))).toBe("0 champion points · Free picks on.");
  });

  it("is dimmed with a reason while everything is unlocked", () => {
    const row = freePicksRowOf(make({ ...DEFAULT_UNLOCK_PREFS, unlockAll: true }));
    expect(row.unavailable).toBe(true);
    expect(row.detail).toBe("Unlock everything is on, so there is nothing left to pick.");
  });

  it("reads in Spanish", () => {
    useSpanish();
    expect(freePicksRowOf(make()).title).toBe("Elección libre");
  });
});
