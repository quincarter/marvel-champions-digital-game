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
  unlockByHand,
  type UnlockPrefs,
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
    expect(campaign.body).toContain("Its cast (Groot and Rocket Raccoon) and its scenarios come with it.");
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
        /^600 puntos de campeón · 2 de 12 ciclos abiertos · 1 desbloqueado con puntos\. Siguiente: /,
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
    expect(rowTapOf(rich(), rowOf(rows, "scenario:red-skull"))).toMatchObject({
      kind: "confirm",
      confirm: { title: "Unlock Red Skull by hand?", confirmLabel: "Spend 100" },
    });
  });
});

describe("scenario switches under Free picks (issue #1336)", () => {
  const free: UnlockPrefs = { ...DEFAULT_UNLOCK_PREFS, freePicks: true };

  it("opens a scenario pack's scenario for free on a tap, and closes it again", () => {
    // The reporter's example: Norman Osborn (Green Goblin) and The Wrecking Crew, both behind "Beat Rhino".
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

describe("a campaign opened by hand brings its scenarios (issue #1336)", () => {
  const gmw: UnlockPrefs = { ...DEFAULT_UNLOCK_PREFS, freePicks: true, campaignIds: ["gmw"] };

  it("opens every scenario in the box, with no switch of its own to press", () => {
    const unlocks = make(gmw);
    const rows = unlockListRowsOf(unlocks);
    for (const id of [
      "brotherhood-of-badoon",
      "infiltrate-the-museum",
      "escape-the-museum",
      "nebula",
      "ronan-the-accuser",
    ]) {
      expect(rowOf(rows, `scenario:${id}`)).toMatchObject({ state: "all", detail: "Comes with its campaign" });
      expect(rowTapOf(unlocks, rowOf(rows, `scenario:${id}`))).toBeNull();
    }
    expect(unlocks.scenarioLock({ id: "nebula", packCode: "gmw" } as never)).toBeNull();
  });

  it("leaves scenarios outside the box locked, and a scenario pack belongs to no campaign", () => {
    const rows = unlockListRowsOf(make(gmw));
    expect(rowOf(rows, "scenario:ebony-maw")).toMatchObject({ state: "off" });
    expect(rowOf(rows, "scenario:breakout")).toMatchObject({ state: "off" });
    expect(
      make({ ...gmw, campaignIds: ["twc"] }).scenarioLock({ id: "breakout", packCode: "twc" } as never),
    ).not.toBeNull();
  });

  it("locks the box's scenarios again when the campaign is closed", () => {
    const closed = { ...gmw, campaignIds: [] };
    expect(rowOf(unlockListRowsOf(make(closed)), "scenario:nebula")).toMatchObject({ state: "off" });
  });

  it("names the cast only on a box that has one", () => {
    const rows = unlockListRowsOf(make({ ...gmw, campaignIds: ["gmw", "mojo"] }));
    expect(rowOf(rows, "campaign:gmw").detail).toBe("Unlocked by hand, with its cast and scenarios");
    expect(rowOf(rows, "campaign:mojo").detail).toBe("Unlocked by hand, with its scenarios");
  });

  it("says so in the campaign's confirm", () => {
    expect(confirmOf(rich(), { kind: "campaign", campaignId: "mts" }).body).toContain(
      "Its cast (Spectrum and Adam Warlock) and its scenarios come with it.",
    );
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
