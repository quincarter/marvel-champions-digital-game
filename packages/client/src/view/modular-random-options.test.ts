/** The Random draw's three opt-in options (#1559): a random extra set, the thematic draw and nemesis sets as modular sets. */
import { describe, expect, test } from "vitest";
import { buildScenario, CARDS_BY_ID, POOL_ENCOUNTER_SETS, POOL_SCENARIOS } from "../content/pool.js";
import { ALL_OPEN } from "./modular-candidates.js";
import { modularSetOptionsFor, toggleModularSet } from "./modular-sets.js";
import {
  RANDOM_EXTRA_SET_CHANCE,
  RANDOM_UNCOUNTED_SET_CHANCE,
  randomDrawOptionsOf,
  randomModularDraw,
  weightedDraw,
  withRandomModularSets,
  withoutNemesisModularSets,
} from "./modular-random.js";
import { modularThemeOf, setTraitsIndex, thematicWeightOf, themedSetOf } from "./modular-theme.js";
import {
  NEMESIS_DRAW_CAP,
  nemesisDrawChance,
  nemesisModularProblemAt,
  nemesisModularCandidatesFor,
} from "./nemesis-modular-sets.js";
import { initialSetupDraft, toSessionConfig } from "./setup-draft.js";

const scenarioOf = (id: string) => POOL_SCENARIOS.find((s) => (s.id as string) === id)!;
const draftFor = (id: string) =>
  initialSetupDraft({ scenarioId: id, seatDeckId: "precon:core-spider-man-justice", seed: 1 });
const SPIDER_MAN = "01001a";

/** A seeded stand-in for Math.random (mulberry32), so each draw is repeatable. */
function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

/** Always the same number: 0 takes every chance, 0.999 none. */
const always = (value: number) => () => value;

describe("Random extra set", () => {
  const rhino = scenarioOf("rhino");

  test("off: the draw leaves the sets beyond the count and the uncounted sets as they are", () => {
    const draft = { ...draftFor("rhino"), houseModularSetIds: ["under_attack"], extraModularSetIds: ["longshot"] };
    const drawn = randomModularDraw(draft, rhino, CARDS_BY_ID, seeded(1));
    expect(drawn?.house).toBeNull();
    expect(drawn?.extras).toBeNull();
    // A set kept beyond the count is not drawn again as a counted pick.
    for (let seed = 1; seed < 40; seed++)
      expect(randomModularDraw(draft, rhino, CARDS_BY_ID, seeded(seed))!.picks).not.toContain("under_attack");
  });

  test("never adds more than one set beyond the count, even when every chance comes up", () => {
    const drawn = randomModularDraw(
      draftFor("rhino"),
      rhino,
      CARDS_BY_ID,
      always(0),
      {},
      {
        extraSet: true,
        allowMore: true,
      },
    )!;
    expect(drawn.picks).toHaveLength(rhino.modularSetCount ?? 1);
    expect(drawn.house).toHaveLength(1);
    expect(drawn.picks).not.toContain(drawn.house![0]);
    expect(drawn.extras!.length).toBeLessThanOrEqual(1);
    for (let seed = 1; seed < 40; seed++) {
      const d = randomModularDraw(
        draftFor("rhino"),
        rhino,
        CARDS_BY_ID,
        seeded(seed),
        {},
        {
          extraSet: true,
          allowMore: true,
        },
      )!;
      expect(d.house!.length).toBeLessThanOrEqual(1);
      expect(d.extras!.length).toBeLessThanOrEqual(1);
    }
  });

  test("without Allow extra modular sets no set beyond the count is added; when no chance comes up, none at all", () => {
    const noHouse = randomModularDraw(draftFor("rhino"), rhino, CARDS_BY_ID, always(0), {}, { extraSet: true })!;
    expect(noHouse.house).toEqual([]);
    const none = randomModularDraw(
      draftFor("rhino"),
      rhino,
      CARDS_BY_ID,
      always(0.999),
      {},
      {
        extraSet: true,
        allowMore: true,
      },
    )!;
    expect(none.house).toEqual([]);
    expect(none.extras).toEqual([]);
  });

  test("a set that never counts is rarer than a counted extra, and only one the picker offers here", () => {
    expect(RANDOM_UNCOUNTED_SET_CHANCE).toBeLessThan(RANDOM_EXTRA_SET_CHANCE);
    const offered = new Set(
      modularSetOptionsFor(draftFor("rhino"), rhino, CARDS_BY_ID, { scope: ALL_OPEN })
        .filter((o) => o.kind === "extra" && o.disabledReason === null)
        .map((o) => o.id),
    );
    const drawn = randomModularDraw(draftFor("rhino"), rhino, CARDS_BY_ID, always(0), {}, { extraSet: true })!;
    expect(drawn.extras).toHaveLength(1);
    expect(offered.has(drawn.extras![0]!)).toBe(true);
  });

  test("keeps the sets the player added by hand and redraws only the ones an earlier Random added", () => {
    const options = { extraSet: true, allowMore: true } as const;
    const hand = { ...draftFor("rhino"), houseModularSetIds: ["under_attack"], extraModularSetIds: ["longshot"] };
    // Every chance comes up: Random adds one set beyond the count and one uncounted set, beside the player's own.
    const first = withRandomModularSets(hand, rhino, CARDS_BY_ID, always(0), {}, options);
    const randomHouse = first.houseModularSetIds!.filter((id) => id !== "under_attack");
    const randomExtras = first.extraModularSetIds.filter((id) => id !== "longshot");
    expect(first.houseModularSetIds).toContain("under_attack");
    expect(first.extraModularSetIds).toContain("longshot");
    expect(randomHouse).toHaveLength(1);
    expect(randomExtras).toHaveLength(1);
    expect(first.modularSetIds).not.toContain("under_attack");
    // No chance comes up: Random's own sets go, the player's stay.
    const second = withRandomModularSets(first, rhino, CARDS_BY_ID, always(0.999), {}, options);
    expect(second.houseModularSetIds).toEqual(["under_attack"]);
    expect(second.extraModularSetIds).toEqual(["longshot"]);
    expect(second.randomAddedSetIds).toBeUndefined();
    // With the option off, Random leaves every set beyond the count and every uncounted set alone.
    const plain = withRandomModularSets(first, rhino, CARDS_BY_ID, always(0.999));
    expect(plain.houseModularSetIds).toEqual(first.houseModularSetIds);
    expect(plain.extraModularSetIds).toEqual(first.extraModularSetIds);
  });

  test("a set Random added that the player takes out and puts back is theirs, and the next Random keeps it", () => {
    const options = { extraSet: true, allowMore: true } as const;
    const first = withRandomModularSets(draftFor("rhino"), rhino, CARDS_BY_ID, always(0), {}, options);
    const [house] = first.houseModularSetIds!;
    const [extra] = first.extraModularSetIds;
    expect(first.randomAddedSetIds).toEqual(expect.arrayContaining([house, extra]));
    // Out and back in by hand, each through the picker's own toggle.
    const out = toggleModularSet(toggleModularSet(first, rhino, house!, 1, true), rhino, extra!, 1, true);
    expect(out.houseModularSetIds ?? []).not.toContain(house);
    expect(out.extraModularSetIds).not.toContain(extra);
    const back = toggleModularSet(toggleModularSet(out, rhino, house!, 1, true), rhino, extra!, 1, true);
    expect(back.randomAddedSetIds).toBeUndefined();
    // No chance comes up: Random adds nothing and keeps both.
    const second = withRandomModularSets(back, rhino, CARDS_BY_ID, always(0.999), {}, options);
    expect(second.houseModularSetIds).toContain(house);
    expect(second.extraModularSetIds).toContain(extra);
  });

  test("the draft a drawn extra set makes deals", () => {
    const drawn = withRandomModularSets(
      draftFor("rhino"),
      rhino,
      CARDS_BY_ID,
      always(0),
      {},
      {
        extraSet: true,
        allowMore: true,
      },
    );
    expect(drawn.houseModularSetIds).toHaveLength(1);
    expect(() =>
      buildScenario("rhino", toSessionConfig(drawn, [{ starterDeckId: "core-spider-man-justice" }], rhino)),
    ).not.toThrow();
  });
});

describe("Random (thematic)", () => {
  test("a weighted draw follows the weights, never repeats and keeps a weight-1 set possible", () => {
    const weights: Record<string, number> = { a: 1, b: 9 };
    expect(weightedDraw(["a", "b"], (id) => weights[id]!, 1, always(0.05))).toEqual(["a"]);
    expect(weightedDraw(["a", "b"], (id) => weights[id]!, 1, always(0.5))).toEqual(["b"]);
    expect(weightedDraw(["a", "b"], (id) => weights[id]!, 2, always(0.5)).sort()).toEqual(["a", "b"]);
  });

  test("a set sharing the scenario's recommendation, box and traits weighs more than one sharing nothing", () => {
    const theme = { recommended: new Set(["x"]), packCode: "core", cycleId: "core", traits: new Set(["Hydra"]) };
    const plain = { id: "y", packCodes: ["other"], cycleId: "w9", traits: new Set<string>() };
    expect(thematicWeightOf(plain, theme)).toBe(1);
    const close = { id: "x", packCodes: ["core"], cycleId: "core", traits: new Set(["Hydra", "Elite"]) };
    expect(thematicWeightOf(close, theme)).toBeGreaterThan(thematicWeightOf({ ...close, traits: new Set() }, theme));
    expect(thematicWeightOf({ ...close, id: "z" }, theme)).toBeLessThan(thematicWeightOf(close, theme));
  });

  test("the scenario's theme reads its villain's traits and its own box", () => {
    const scenario = scenarioOf("crossbones");
    const theme = modularThemeOf(scenario, CARDS_BY_ID);
    expect(theme.traits.size).toBeGreaterThan(0);
    expect(theme.packCode).toBe(scenario.packCode as string);
    const traits = setTraitsIndex(CARDS_BY_ID);
    const recommended = POOL_ENCOUNTER_SETS.find((set) => set.id === scenario.recommendedModularSetIds[0])!;
    expect(thematicWeightOf(themedSetOf(recommended, traits), theme)).toBeGreaterThan(1);
  });

  test("over many draws it takes the scenario's recommended sets far more often than the plain draw", () => {
    const scenario = scenarioOf("crossbones");
    const recommended = new Set(scenario.recommendedModularSetIds.map((id) => id as string));
    const draws = (thematic: boolean) =>
      Array.from(
        { length: 60 },
        (_, i) =>
          randomModularDraw(draftFor("crossbones"), scenario, CARDS_BY_ID, seeded(i + 1), {}, { thematic })!.picks,
      ).flat();
    const plain = draws(false).filter((id) => recommended.has(id)).length;
    const thematic = draws(true);
    expect(thematic.filter((id) => recommended.has(id)).length).toBeGreaterThan(plain * 2);
    // A preference, not a filter: other sets still come up.
    expect(thematic.some((id) => !recommended.has(id))).toBe(true);
  });
});

describe("Nemesis sets as modular sets", () => {
  test("never a seated hero's own nemesis set, nor one whose nemesis is the villain", () => {
    const rhino = scenarioOf("rhino");
    const atRhino = nemesisModularCandidatesFor(rhino, CARDS_BY_ID, ALL_OPEN, [SPIDER_MAN]);
    expect(atRhino.length).toBeGreaterThan(0);
    expect(atRhino).not.toContain("spider_man_nemesis");
    expect(nemesisModularCandidatesFor(rhino, CARDS_BY_ID, ALL_OPEN, [])).toContain("spider_man_nemesis");
    // Black Widow's nemesis is Taskmaster: never drawn against Taskmaster himself.
    const taskmaster = scenarioOf("taskmaster");
    expect(nemesisModularProblemAt(taskmaster, "black_widow_nemesis", CARDS_BY_ID, ALL_OPEN, [])).toBe("villain");
    expect(nemesisModularProblemAt(rhino, "black_widow_nemesis", CARDS_BY_ID, ALL_OPEN, [])).toBeNull();
    expect(nemesisModularCandidatesFor(taskmaster, CARDS_BY_ID, ALL_OPEN, [])).not.toContain("black_widow_nemesis");
    // At Art Museum Heist the villain is the table's pick: Daredevil's set (Bullseye) stays out only against Bullseye.
    const heist = scenarioOf("art-museum-heist");
    expect(nemesisModularCandidatesFor(heist, CARDS_BY_ID, ALL_OPEN, [])).toContain("daredevil_nemesis");
    expect(
      nemesisModularCandidatesFor(heist, CARDS_BY_ID, ALL_OPEN, [], POOL_ENCOUNTER_SETS, "bullseye"),
    ).not.toContain("daredevil_nemesis");
  });

  test("every set Random may draw is one the card builder takes and deals, in every wave (no drift)", () => {
    const players = [{ starterDeckId: "core-spider-man-justice" }];
    const candidates = nemesisModularCandidatesFor(scenarioOf("rhino"), CARDS_BY_ID, ALL_OPEN, [SPIDER_MAN]);
    // Wave 11's (Fear No Evil's heroes) are among them, as the pool lists them.
    expect(candidates).toEqual(expect.arrayContaining(["daredevil_nemesis", "luke_cage_nemesis"]));
    const refused = candidates.flatMap((id) => {
      try {
        buildScenario("rhino", {
          seed: 1,
          players,
          modularSetIds: [],
          nemesisModularSetIds: [id],
        });
        return [];
      } catch (error) {
        return [`${id}: ${(error as Error).message}`];
      }
    });
    expect(refused).toEqual([]);
  });

  test("only the nemesis sets of open packs", () => {
    const coreOnly = { isCycleOpen: (id: string) => id === "core" };
    const open = nemesisModularCandidatesFor(scenarioOf("rhino"), CARDS_BY_ID, coreOnly, []);
    const all = nemesisModularCandidatesFor(scenarioOf("rhino"), CARDS_BY_ID, ALL_OPEN, []);
    expect(open.length).toBeGreaterThan(0);
    expect(open.length).toBeLessThan(all.length);
  });

  test("the chance is their share of what is unlocked, never above 1 in 5", () => {
    expect(nemesisDrawChance(0, 30)).toBe(0);
    expect(nemesisDrawChance(2, 38)).toBeCloseTo(0.05);
    expect(nemesisDrawChance(40, 40)).toBe(NEMESIS_DRAW_CAP);
    expect(NEMESIS_DRAW_CAP).toBe(0.2);
  });

  test("a draw takes at most one, replacing one counted pick, and only below the chance", () => {
    const rhino = scenarioOf("rhino");
    const options = { nemesis: true, seatedIdentityIds: [SPIDER_MAN] } as const;
    const taken = randomModularDraw(draftFor("rhino"), rhino, CARDS_BY_ID, always(0), {}, options)!;
    const candidates = new Set(nemesisModularCandidatesFor(rhino, CARDS_BY_ID, ALL_OPEN, [SPIDER_MAN]));
    expect(taken.picks.filter((id) => candidates.has(id))).toHaveLength(1);
    expect(taken.picks).toHaveLength(rhino.modularSetCount ?? 1);
    // A roll at the cap is not below it: no nemesis set, however many are unlocked.
    const missed = randomModularDraw(draftFor("rhino"), rhino, CARDS_BY_ID, always(NEMESIS_DRAW_CAP), {}, options)!;
    expect(missed.picks.some((id) => candidates.has(id))).toBe(false);
  });

  test("across every roll of the dice, at most 1 in 5 draws bring one", () => {
    const rhino = scenarioOf("rhino");
    const candidates = new Set(nemesisModularCandidatesFor(rhino, CARDS_BY_ID, ALL_OPEN, [SPIDER_MAN]));
    // Rhino takes one set: one roll for the pick, then the nemesis roll, spread evenly over [0, 1).
    let with_ = 0;
    const draws = 50;
    for (let i = 0; i < draws; i++) {
      const rolls = [0.5, i / draws, 0.5];
      const d = randomModularDraw(
        draftFor("rhino"),
        rhino,
        CARDS_BY_ID,
        () => rolls.shift() ?? 0.5,
        {},
        {
          nemesis: true,
          seatedIdentityIds: [SPIDER_MAN],
        },
      )!;
      if (d.picks.some((id) => candidates.has(id))) with_ += 1;
    }
    expect(with_).toBeGreaterThan(0);
    expect(with_ / draws).toBeLessThanOrEqual(NEMESIS_DRAW_CAP);
  });

  test("the drawn nemesis set shows on the picker, is sent apart and the game deals; off takes it back out", () => {
    const rhino = scenarioOf("rhino");
    const drawn = withRandomModularSets(
      draftFor("rhino"),
      rhino,
      CARDS_BY_ID,
      always(0),
      {},
      {
        nemesis: true,
        seatedIdentityIds: [SPIDER_MAN],
      },
    );
    const nemesisId = drawn.modularSetIds![0]!;
    const tile = modularSetOptionsFor(drawn, rhino, CARDS_BY_ID).find((o) => o.id === nemesisId);
    expect(tile?.selected).toBe(true);
    const config = toSessionConfig(drawn, [{ starterDeckId: "core-spider-man-justice" }], rhino);
    expect(config.nemesisModularSetIds).toEqual([nemesisId]);
    expect(config.modularSetIds).not.toContain(nemesisId);
    expect(() => buildScenario("rhino", config)).not.toThrow();
    expect(withoutNemesisModularSets(drawn).modularSetIds).toEqual([]);
    const plain = draftFor("rhino");
    expect(withoutNemesisModularSets(plain)).toBe(plain);
  });

  test("no nemesis draw in an online room, where the heroes come later", () => {
    const settings = { randomExtraModularSet: true, allowExtraModularSets: true, nemesisModularSets: true };
    expect(randomDrawOptionsOf(settings, [], true).nemesis).toBe(false);
    expect(randomDrawOptionsOf(settings, [SPIDER_MAN], false)).toEqual({
      extraSet: true,
      allowMore: true,
      nemesis: true,
      seatedIdentityIds: [SPIDER_MAN],
    });
  });
});
