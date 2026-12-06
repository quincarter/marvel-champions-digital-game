import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import {
  PLAYABLE_DEPS,
  customScenarioProblems,
  encounterSetAside,
  firstPlayer,
  grantOwnedCards,
  query,
  self,
  tuckCards,
  tuckedUnder,
  whenRevealed,
  packScenarioOffer,
  playableScenario,
  setupVariantsFor,
} from "@mc/cards";
import { firstLegal, playToOutcome, settle } from "@mc/cards/testing";
import { CORE_SCENARIOS, PLAYABLE_CARDS, type CardId, type PackManifest, type Scenario } from "@mc/content";
import { createGame, replay, type GameState } from "@mc/engine";
import { buildPack } from "./build.js";
import { SUPPORTED_DSL_FEATURES, dslFeatures } from "./features.js";
import { gameDepsWithPacks, packModularSetChoices, packScenarioRecords, scenarioWithPacks } from "./game.js";
import { smokeTestPack } from "./smoke.js";
import { readPackInput, validatePack, type PackInput } from "./validate.js";

/**
 * The sample scenario pack (content-packs/sample-scenario) and the sample hero pack's nemesis set record: build the
 * pack, validate the built output, then play its scenario with a base precon and its modular set at a base scenario
 * to an outcome, on the real engine with the pack's cards and abilities read back from the built JSON.
 */
const SAMPLE_DIR = fileURLToPath(new URL("../../../content-packs/sample-scenario", import.meta.url));
const HERO_DIR = fileURLToPath(new URL("../../../content-packs/sample-hero", import.meta.url));
const PACK = "x.sample-scenario.";
const SCENARIO = "sample-scenario-clockwork";
const GEARS = "sample-scenario-gears";
const PRECON = "core-spider-man-justice";

/** A changed pack whose manifest declares the scenario feature keys its new data needs (`requires.dslFeatures`). */
const declaring = (input: object, ...keys: string[]): PackInput => {
  const pack = input as PackInput;
  const requires = pack.manifest.requires;
  const dslFeatures = [...new Set([...requires.dslFeatures, ...keys])].sort();
  return { ...pack, manifest: { ...pack.manifest, requires: { ...requires, dslFeatures } } };
};

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });

async function builtPack(srcDir: string, outDir: string): Promise<PackInput> {
  await buildPack(srcDir, outDir);
  const manifest = JSON.parse(readFileSync(join(outDir, "pack.json"), "utf8")) as PackManifest;
  const files = new Map<string, Uint8Array>();
  for (const full of walk(outDir)) {
    const path = relative(outDir, full).split(sep).join("/");
    if (!["pack.json", "preview.json", "thumb.webp"].includes(path) && !path.endsWith(".zip"))
      files.set(path, new Uint8Array(readFileSync(full)));
  }
  return readPackInput(manifest, files);
}

const dirs: string[] = [];
let pack: PackInput;
let hero: PackInput;
beforeAll(async () => {
  dirs.push(mkdtempSync(join(tmpdir(), "mc-sample-scenario-")), mkdtempSync(join(tmpdir(), "mc-sample-hero-")));
  pack = await builtPack(SAMPLE_DIR, dirs[0]!);
  hero = await builtPack(HERO_DIR, dirs[1]!);
});
afterAll(() => {
  for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
});

describe("sample-scenario pack", () => {
  it("validates as built, with its sets and scenario in the manifest's contents", () => {
    expect(validatePack(pack)).toEqual([]);
    expect(pack.manifest.contents.encounterSets).toBe("data/encounter-sets.json");
    expect(pack.manifest.contents.scenarios).toBe("data/scenarios.json");
    expect(pack.encounterSets?.map((set) => String(set.id)).sort()).toEqual(["sample-scenario-clockwork", GEARS]);
    expect(packScenarioRecords([pack]).map((s) => String(s.id))).toEqual([SCENARIO]);
  });

  it("has a two-stage villain and main scheme, minions, a side scheme, a treachery, an attachment and a modular set", () => {
    const types = pack.cards.map((card) => card.type);
    for (const type of ["villain", "main_scheme", "minion", "side_scheme", "treachery", "attachment"])
      expect(types).toContain(type);
    const villain = pack.cards.find((card) => card.type === "villain");
    if (villain?.type !== "villain") throw new Error("no villain");
    expect(villain.sides[0]?.stages.map((stage) => stage.stageNumber)).toEqual([1, 2]);
    const scheme = pack.cards.find((card) => card.type === "main_scheme");
    if (scheme?.type !== "main_scheme") throw new Error("no main scheme");
    expect(scheme.stages.map((stage) => stage.stageNumber)).toEqual([1, 2]);
    const gears = pack.cards.filter(
      (card) => "encounterSetIds" in card && card.encounterSetIds.includes(GEARS as never),
    );
    expect(gears.map((card) => card.type).sort()).toEqual(["minion", "side_scheme"]);
  });

  it("offers its Gears set at the Core Rhino, but not the scenario's own set or a hero's nemesis set", () => {
    const rhino = CORE_SCENARIOS.find((s) => s.id === "rhino")!;
    const choices = packModularSetChoices(rhino, [pack, hero]).map((set) => String(set.id));
    expect(choices).toContain(GEARS);
    expect(choices).not.toContain(SCENARIO);
    expect(choices).not.toContain("sample-hero-nemesis");
  });

  const run = (scenario: string, modularSetIds: readonly string[] | undefined, seed: number) => {
    const deps = gameDepsWithPacks(PLAYABLE_DEPS, [pack]);
    const config = scenarioWithPacks(
      scenario,
      {
        players: [{ starterDeckId: PRECON }],
        seed,
        difficulty: "standard",
        ...(modularSetIds ? { modularSetIds } : {}),
      },
      [pack],
    );
    const created = createGame(config, deps);
    if (!created.ok) throw new Error(created.error.message);
    const result = playToOutcome(created.state, deps, { maxCommands: 4000 });
    const replayed = replay(result.session.log, deps);
    if (!replayed.ok) throw new Error(`replay failed: ${replayed.error.message}`);
    const revealed = replayed.events.flatMap((e) => (e.type === "encounterCardRevealed" ? [String(e.cardId)] : []));
    return { result, state: result.session.state, replayed, revealed };
  };

  const revealedPackCards = new Set<string>();
  afterAll(() => {
    // Over the games, the pack's own cards came off the encounter deck, so their scripts really ran.
    expect(revealedPackCards.size, [...revealedPackCards].join(", ")).toBeGreaterThan(0);
  });

  for (const seed of [1, 2, 3]) {
    it(`the Clockmaker scenario with its recommended Gears set, seed ${seed}: plays to an outcome and replays`, () => {
      const { result, state, replayed, revealed } = run(SCENARIO, undefined, seed);
      expect(result.outcome, `no outcome after ${result.commands} commands, round ${result.rounds}`).not.toBeNull();
      expect(state.pendingChoice).toBeNull();
      expect(replayed.state).toEqual(state);
      for (const code of revealed) if (code.startsWith(PACK)) revealedPackCards.add(code);
    });

    it(`the Gears set at the Core Rhino in place of Bomb Scare, seed ${seed}: plays to an outcome and replays`, () => {
      const { result, state, replayed, revealed } = run("rhino", [GEARS], seed);
      expect(result.outcome, `no outcome after ${result.commands} commands, round ${result.rounds}`).not.toBeNull();
      expect(state.pendingChoice).toBeNull();
      expect(replayed.state).toEqual(state);
      for (const code of revealed) if (code.startsWith(PACK)) revealedPackCards.add(code);
    });
  }

  it("deals the pack's modular set cards into the Rhino game and none of Bomb Scare's", () => {
    const config = scenarioWithPacks(
      "rhino",
      { players: [{ starterDeckId: PRECON }], seed: 1, modularSetIds: [GEARS] },
      [pack],
    );
    const deck = (config.encounterDeck ?? []).map(String);
    expect(deck).toContain(`${PACK}08`);
    expect(deck.filter((id) => id === `${PACK}09`)).toHaveLength(2);
    expect(deck).not.toContain("01109");
  });

  it("lets Standard II or III and Expert II stand in for the pack scenario's own Standard and Expert sets (#786)", () => {
    const setCards = (setId: string): string[] =>
      PLAYABLE_CARDS.filter(
        (card) => "encounterSetIds" in card && (card.encounterSetIds as readonly string[]).includes(setId),
      ).map((card) => String(card.id));
    const deckOf = (difficultySets: { standard?: string; expert?: string }, difficulty: "standard" | "expert") =>
      (
        scenarioWithPacks(
          SCENARIO,
          { players: [{ starterDeckId: PRECON }], seed: 1, difficulty, difficultySets } as never,
          [pack],
        ).encounterDeck ?? []
      ).map(String);
    const standardIii = deckOf({ standard: "standard_iii" }, "standard");
    expect(setCards("standard_iii").every((id) => standardIii.includes(id))).toBe(true);
    expect(standardIii.some((id) => setCards("standard").includes(id))).toBe(false);
    const expertIi = deckOf({ standard: "standard_ii", expert: "expert_ii" }, "expert");
    expect(setCards("standard_ii").every((id) => expertIi.includes(id))).toBe(true);
    expect(setCards("expert_ii").every((id) => expertIi.includes(id))).toBe(true);
    expect(expertIi.some((id) => [...setCards("standard"), ...setCards("expert")].includes(id))).toBe(false);
    expect(() => deckOf({ standard: "expert_ii" }, "standard")).toThrow(/not in the standard classification/);
  });

  it("plays the pack scenario in skirmish mode against one villain version, and refuses a version it lacks (#786)", () => {
    const at = (villainVersion: string) =>
      scenarioWithPacks(
        SCENARIO,
        { players: [{ starterDeckId: PRECON }], seed: 1, modes: { skirmish: { villainVersion } } },
        [pack],
      );
    const config = at("2");
    expect(config.villainStartStageIndex).toBe(1);
    expect(config.villainLastStageIndex).toBe(1);
    expect(() => at("3")).toThrow(/villain version 3 is not one of 1, 2/);
  });

  it("mixes a base and a pack modular set when the scenario takes two, and counts the pack's toward the count", () => {
    expect(() =>
      scenarioWithPacks(
        "rhino",
        { players: [{ starterDeckId: PRECON }], seed: 1, modularSetIds: [GEARS, "bomb_scare"] },
        [pack],
      ),
    ).toThrow(/uses 1 modular set/);
  });

  it("smoke-tests a scenario pack with mc-pack test's helper: its scenario and its modular set both play", () => {
    // One seed: the tests above play seeds 1 to 3 of the scenario and of the Gears set; this checks what the helper plays.
    const result = smokeTestPack(pack, { games: 1 });
    expect(result.games.filter((game) => !game.ok).map((game) => game.error)).toEqual([]);
    expect(result.games.filter((game) => game.scenario === SCENARIO && !game.campaign)).toHaveLength(2); // standard and expert
    expect(result.games.filter((game) => game.scenario === SCENARIO && game.difficulty === "expert")).toHaveLength(1);
    expect(result.games.filter((game) => game.modularSet === GEARS)).toHaveLength(1);
    expect(result.ok).toBe(true);
  });
});

describe("sample-hero pack's nemesis set record", () => {
  it("validates as built and marks the set as the hero's nemesis set", () => {
    expect(validatePack(hero)).toEqual([]);
    const set = hero.encounterSets?.find((candidate) => String(candidate.id) === "sample-hero-nemesis");
    expect(set?.name).toBe("Sample Sentinel Nemesis");
    expect(String(set?.nemesisOfIdentityId)).toBe("x.sample-hero.01a");
  });
});

describe("validatePack: encounter sets and scenarios", () => {
  /** The built pack with its parsed data changed; file hashes are not redone, so tests read only the issues they want. */
  const changed = (
    change: (copy: { cards: any[]; encounterSets: any[]; scenarios: any[]; campaigns?: any }) => void,
  ) => {
    const copy = {
      cards: structuredClone(pack.cards) as any[],
      encounterSets: structuredClone(pack.encounterSets ?? []) as any[],
      scenarios: structuredClone(pack.scenarios ?? []) as any[],
    };
    change(copy);
    return { ...pack, ...copy } as unknown as PackInput;
  };
  const issues = (input: PackInput): string =>
    validatePack(input)
      .filter((issue) => !/sha256|size is|listed in pack.json|not listed|totalBytes/.test(issue.message))
      .map((issue) => `${issue.path}: ${issue.message}`)
      .join("\n");

  it("takes a pack main scheme of named stages whose completion leaves the next stage to text (#1192)", () => {
    const flag = (c: any, extra: object = {}) => {
      const scheme = c.cards.find((card: any) => card.id === `${PACK}02a`);
      scheme.stages.forEach((stage: any, index: number) => {
        stage.stageNumber = 1;
        stage.name = `Scheme ${index + 1}`;
        stage.completionToCardText = true;
        Object.assign(stage, extra);
      });
    };
    const flagged = changed((c) => flag(c));
    expect(issues(flagged)).toMatch(/requires\.dslFeatures: must list exactly .*card:completionToCardText/);
    const requires = flagged.manifest.requires;
    const declared = { ...requires, dslFeatures: [...requires.dslFeatures, "card:completionToCardText"].sort() };
    expect(issues({ ...flagged, manifest: { ...flagged.manifest, requires: declared } })).toBe("");
    expect(issues(changed((c) => flag(c, { completionLoses: true })))).toMatch(
      /cannot be combined with completionLoses/,
    );
    expect(issues(changed((c) => flag(c, { completionToCardText: false })))).toMatch(/must be true when present/);
  });

  it("rejects a set id outside the pack's id, and one listed twice", () => {
    expect(issues(changed((c) => (c.encounterSets[0].id = "other-set")))).toMatch(
      /encounter set id must start with "sample-scenario-"/,
    );
    expect(issues(changed((c) => c.encounterSets.push({ ...c.encounterSets[0] })))).toMatch(/used by two sets/);
  });

  it("rejects a card whose encounter set has no record", () => {
    expect(
      issues(
        changed((c) => (c.cards.find((card) => card.id === `${PACK}03`).encounterSetIds = ["sample-scenario-nope"])),
      ),
    ).toMatch(/cards\/x.sample-scenario.03: encounter set "sample-scenario-nope" has no record/);
  });

  it("rejects a hero's nemesis set that has no record or does not name its hero", () => {
    const heroBare = { ...hero, encounterSets: [] } as unknown as PackInput;
    expect(
      validatePack(heroBare)
        .map((i) => i.message)
        .join("\n"),
    ).toMatch(/nemesis set "sample-hero-nemesis" has no record/);
    const unmarked = {
      ...hero,
      encounterSets: [{ ...hero.encounterSets![0], nemesisOfIdentityId: undefined }],
    } as unknown as PackInput;
    expect(
      validatePack(unmarked)
        .map((i) => i.message)
        .join("\n"),
    ).toMatch(/needs nemesisOfIdentityId/);
  });

  it("rejects set features a pack set cannot carry yet", () => {
    expect(issues(changed((c) => (c.encounterSets[0].extraModular = true)))).toMatch(/"extraModular" is not available/);
  });

  it("rejects a scenario id outside the pack's id, a bad packCode and a field a pack scenario cannot use", () => {
    expect(issues(changed((c) => (c.scenarios[0].id = "clockmaker")))).toMatch(
      /scenario id must start with "sample-scenario-"/,
    );
    expect(issues(changed((c) => (c.scenarios[0].packCode = "core")))).toMatch(/packCode must be the pack's id/);
    expect(
      issues(changed((c) => (c.scenarios[0].modularSetPool = { setIds: ["bomb_scare"], restricted: false }))),
    ).toMatch(/field "modularSetPool" is not available to a pack scenario/);
  });

  it("rejects a scenario that names a villain, main scheme or set that nobody has", () => {
    expect(issues(changed((c) => (c.scenarios[0].villainCardId = "x.sample-scenario.99")))).toMatch(
      /villain x.sample-scenario.99 is in neither/,
    );
    expect(issues(changed((c) => (c.scenarios[0].villainCardId = `${PACK}03`)))).toMatch(/is not a villain card/);
    expect(issues(changed((c) => (c.scenarios[0].mainSchemeCardId = `${PACK}01`)))).toMatch(
      /is not a main scheme card/,
    );
    expect(issues(changed((c) => (c.scenarios[0].encounterSetIds = ["sample-scenario-nope"])))).toMatch(
      /encounterSetIds: "sample-scenario-nope" is in neither the pack nor the base game/,
    );
    expect(issues(changed((c) => (c.scenarios[0].recommendedModularSetIds = ["no_such_modular"])))).toMatch(
      /recommendedModularSetIds: "no_such_modular" is in neither/,
    );
  });

  it("accepts a base modular set as a recommendation, and rejects a stage the villain lacks", () => {
    expect(issues(changed((c) => (c.scenarios[0].recommendedModularSetIds = ["bomb_scare"])))).toBe("");
    expect(issues(changed((c) => (c.scenarios[0].villainStages = { standard: [1, 3], expert: [2, 3] })))).toMatch(
      /the villain has no stage 3/,
    );
  });

  it("rejects a recommended modular set that is the scenario's own or a hero's nemesis set", () => {
    expect(issues(changed((c) => (c.scenarios[0].recommendedModularSetIds = [SCENARIO])))).toMatch(/already part of/);
  });

  it("checks that campaigns are a list (their own checks are in campaigns.test.ts)", () => {
    expect(issues({ ...pack, campaigns: {} } as unknown as PackInput)).toMatch(
      /data\/campaigns.json: must be a list of campaigns/,
    );
  });
});

describe("scenarioWithPacks: refusals and options", () => {
  const seat = { players: [{ starterDeckId: PRECON }], seed: 1 } as const;
  it("refuses a pack set at a scenario with a modular set pool, and takes an Extra modular set at a pack scenario", () => {
    expect(() => scenarioWithPacks("thunderbolts", { ...seat, modularSetIds: [GEARS] }, [pack])).toThrow(
      /modular set pool or a side/,
    );
    // An Extra set "can be included in any scenario" (MojoMania insert p. 2), a pack's own scenario too (#1135).
    expect(() => scenarioWithPacks(SCENARIO, { ...seat, extraModularSetIds: ["longshot"] }, [pack])).not.toThrow();
  });
  it("checks a house modular set (#761) as a counted pick: not twice, not also counted, not a pack's own scenario's set", () => {
    const house = (ids: string[], modularSetIds?: string[]) => ({
      ...seat,
      houseModularSetIds: ids,
      ...(modularSetIds ? { modularSetIds } : {}),
    });
    const deck = (ids: string[]) => scenarioWithPacks("rhino", house(ids), [pack]).encounterDeck!.map(String);
    expect(deck([GEARS])).toContain(`${PACK}08`);
    expect(() => scenarioWithPacks("rhino", house([GEARS, GEARS]), [pack])).toThrow(/added twice/);
    expect(() => scenarioWithPacks("rhino", house([GEARS], [GEARS]), [pack])).toThrow(/already in the game/);
    expect(() => scenarioWithPacks("thunderbolts", house([GEARS]), [pack])).toThrow(/modular set pool or a side/);
    // At the pack's own scenario every house set is checked the same way.
    expect(() => scenarioWithPacks(SCENARIO, house(["bomb_scare", "bomb_scare"]), [pack])).toThrow(/added twice/);
    expect(() => scenarioWithPacks(SCENARIO, house(["standard_ii"]), [pack])).toThrow(/Standard or Expert/);
    expect(() => scenarioWithPacks(SCENARIO, house([SCENARIO]), [pack])).toThrow(/already/);
    expect(scenarioWithPacks(SCENARIO, house(["bomb_scare"]), [pack]).encounterDeck!.map(String)).toContain("01109");
  });

  it("refuses another scenario's set and a set that is not a pack set at a pack scenario", () => {
    expect(() => scenarioWithPacks("rhino", { ...seat, modularSetIds: [SCENARIO] }, [pack])).toThrow(
      /belongs to another scenario|already part of/,
    );
    expect(() => scenarioWithPacks(SCENARIO, { ...seat, modularSetIds: ["rhino"] }, [pack])).toThrow(
      /belongs to another scenario/,
    );
  });
  it("is the base game's own setup when no pack is given", () => {
    expect(scenarioWithPacks("rhino", seat, [])).toEqual(playableScenario("rhino", seat));
  });
  it("never lets a pack scenario or set take a base id, or two packs share one", () => {
    const set = { ...pack.encounterSets![0]!, id: "bomb_scare" } as never;
    expect(() => scenarioWithPacks("rhino", seat, [{ ...pack, encounterSets: [set] }])).toThrow(/base-game id/);
    const scenario = { ...pack.scenarios![0]!, id: "rhino" } as never;
    expect(() => scenarioWithPacks("rhino", seat, [{ ...pack, scenarios: [scenario] }])).toThrow(/base-game id/);
    expect(() => scenarioWithPacks("rhino", seat, [pack, { ...pack, cards: [] }])).toThrow(/used by two packs/);
  });
  it("deals a base set's separate deck at a pack scenario (Infinity Gauntlet's stones, MC21 p. 16)", () => {
    const config = scenarioWithPacks(SCENARIO, { ...seat, modularSetIds: ["infinity_gauntlet"] }, [pack]);
    expect(config.scenarioDecks?.length).toBeGreaterThan(0);
    expect(scenarioWithPacks(SCENARIO, seat, [pack]).scenarioDecks).toBeUndefined();
  });
  it("starts expert mode at stage II and ends there, with the Expert set in the deck", () => {
    const config = scenarioWithPacks(SCENARIO, { ...seat, difficulty: "expert" }, [pack]);
    expect(config.villainStartStageIndex).toBe(1);
    expect(config.villainLastStageIndex).toBe(1);
    expect(config.difficulty).toBe("expert");
    const expertCards = new Set(
      PLAYABLE_CARDS.filter(
        (card) => "encounterSetIds" in card && card.encounterSetIds.includes("expert" as never),
      ).map((card) => String(card.id)),
    );
    expect((config.encounterDeck ?? []).some((id) => expertCards.has(String(id)))).toBe(true);
    const standard = scenarioWithPacks(SCENARIO, seat, [pack]);
    expect([standard.villainStartStageIndex, standard.villainLastStageIndex]).toEqual([0, 1]);
    expect(standard.difficulty).toBeUndefined();
  });
  it("carries a heroic level, and refuses skirmish where the villain deck has one version (expert's [2, 2])", () => {
    expect(scenarioWithPacks(SCENARIO, { ...seat, modes: { heroic: 2 } }, [pack]).heroicLevel).toBe(2);
    expect(() =>
      scenarioWithPacks(SCENARIO, { ...seat, modes: { expert: true, skirmish: { villainVersion: "2" } } as never }, [
        pack,
      ]),
    ).toThrow(/no skirmish mode/);
  });
  it("does not offer a scenario's own Standard or Expert set as a modular pick", () => {
    const rhino = { ...CORE_SCENARIOS.find((s) => s.id === "rhino")!, standardEncounterSetIds: [GEARS] } as never;
    expect(packModularSetChoices(rhino, [pack]).map((set) => String(set.id))).not.toContain(GEARS);
  });
  it("answers a sentence, not a TypeError, for a scenario with no villain stages or an empty Standard set", () => {
    const content = { cards: pack.cards, encounterSets: pack.encounterSets!, scenarios: [] };
    const record = pack.scenarios![0] as never as Record<string, unknown>;
    const missing = customScenarioProblems({ ...record, villainStages: undefined } as never, content);
    expect(missing.join("\n")).toMatch(/villainStages.standard must be \[first stage, last stage\]/);
    const backwards = customScenarioProblems(
      { ...record, villainStages: { standard: [2, 1], expert: [2, 2] } } as never,
      content,
    );
    expect(backwards.join("\n")).toMatch(/villainStages.standard/);
    const noStandard = customScenarioProblems({ ...record, standardEncounterSetIds: [] } as never, content);
    expect(noStandard.join("\n")).toMatch(/standardEncounterSetIds is empty/);
  });
  it("sets aside a scenario's own cards from its deck, and refuses ones it cannot", () => {
    const record = pack.scenarios![0] as never as Record<string, unknown>;
    const content = { cards: pack.cards, encounterSets: pack.encounterSets!, scenarios: [] };
    const withAside = (ids: string[]) => ({ ...record, setAsideCardIds: ids }) as never;
    const seat = { players: [{ starterDeckId: PRECON }], seed: 1 } as const;
    const aside = `${PACK}07`; // the pack's attachment, in the scenario's own set
    expect(customScenarioProblems(withAside([aside]), content)).toEqual([]);
    expect(customScenarioProblems(withAside([`${PACK}99`]), content).join(" ")).toMatch(/in neither the pack/);
    expect(customScenarioProblems(withAside([`${PACK}08`]), content).join(" ")).toMatch(/not a card of the scenario/);
    expect(customScenarioProblems(withAside([`${PACK}01`]), content).join(" ")).toMatch(/a villain/);
    expect(customScenarioProblems(withAside([aside, aside]), content).join(" ")).toMatch(/listed twice/);
    const base = scenarioWithPacks(SCENARIO, seat, [pack]);
    expect(base.setAside).toBeUndefined();
    const changed = { ...pack, scenarios: [{ ...record, setAsideCardIds: [aside] }] } as unknown as PackInput;
    const config = scenarioWithPacks(SCENARIO, seat, [changed]);
    expect(config.setAside).toEqual([aside]);
    expect((config.encounterDeck ?? []).map(String)).not.toContain(aside);
    const without = (base.encounterDeck ?? []).map(String).filter((id) => id !== aside);
    expect((config.encounterDeck ?? []).map(String)).toEqual(without);
    const created = createGame(config, gameDepsWithPacks(PLAYABLE_DEPS, [changed]));
    expect(created.ok).toBe(true);
  });
  it("declares a separate scenario deck on a pack scenario, which a game builds empty for the scenario's text (#1191)", () => {
    const record = pack.scenarios![0] as never as Record<string, unknown>;
    const content = { cards: pack.cards, encounterSets: pack.encounterSets!, scenarios: [] };
    const aside = `${PACK}07`;
    const deck = {
      name: "Stabilized Powers",
      contents: { cardIds: [aside] },
      discardPile: "none",
      whenEmpty: "remainsEmpty",
    };
    const withDeck = { ...record, setAsideCardIds: [aside], separateDecks: [deck] };
    expect(customScenarioProblems(withDeck as never, content)).toEqual([]);
    const bad = { ...record, separateDecks: [{ ...deck, contents: { cardIds: [`${PACK}99`] } }] };
    expect(customScenarioProblems(bad as never, content).join(" ")).toMatch(
      /card "x\.sample-scenario\.99" is in neither/,
    );
    const clash = { ...record, separateDecks: [{ ...deck, name: "Infinity Stone" }] };
    expect(customScenarioProblems(clash as never, content).join(" ")).toMatch(/name of a base-game deck/);
    const changed = { ...pack, scenarios: [withDeck] } as unknown as PackInput;
    expect(validatePack(changed)).toEqual([]);
    const seat = { players: [{ starterDeckId: PRECON }], seed: 1 } as const;
    expect(scenarioWithPacks(SCENARIO, seat, [pack]).scenarioDecks).toBeUndefined();
    const config = scenarioWithPacks(SCENARIO, seat, [changed]);
    expect(config.scenarioDecks?.map((d) => d.name)).toEqual(["Stabilized Powers"]);
    const created = createGame(config, gameDepsWithPacks(PLAYABLE_DEPS, [changed]));
    expect(created.ok).toBe(true);
    if (created.ok) {
      expect(created.state.scenarioDecks["Stabilized Powers"]?.deck).toEqual([]);
      expect(created.state.encounterSetAside.map((id) => created.state.instances[id]?.cardId)).toEqual([aside]);
    }
  });
  it("offers an optional setup variant with its own villain stage range and a card to reveal, in its mode only (#1194)", () => {
    const record = pack.scenarios![0] as never as Record<string, unknown>;
    const content = { cards: pack.cards, encounterSets: pack.encounterSets!, scenarios: [] };
    const reveal = `${PACK}06`; // Overwind, a treachery of the scenario's own set
    const variant = {
      id: "doom-mode",
      name: "Doom Mode",
      description: "You may reveal this card and use stages I and II instead while playing expert mode.",
      mode: "expert",
      villainStages: [1, 2],
      revealCardId: reveal,
    };
    const withVariant = { ...record, setupVariants: [variant] };
    expect(customScenarioProblems(withVariant as never, content)).toEqual([]);
    const changed = declaring({ ...pack, scenarios: [withVariant] }, "scenario:setupVariants");
    expect(validatePack(changed)).toEqual([]);
    // Refused: a stage the villain lacks, a card nobody has, a bad shape.
    const lacking = { ...record, setupVariants: [{ ...variant, villainStages: [1, 3] }] };
    expect(customScenarioProblems(lacking as never, content).join(" ")).toMatch(/the villain has no stage 3/);
    const unknown = { ...record, setupVariants: [{ ...variant, revealCardId: `${PACK}99` }] };
    expect(customScenarioProblems(unknown as never, content).join(" ")).toMatch(/in neither the pack/);
    const shape = { ...pack, scenarios: [{ ...record, setupVariants: [{ ...variant, mode: "heroic" }] }] };
    expect(
      validatePack(shape as unknown as PackInput)
        .map((issue) => issue.message)
        .join(" "),
    ).toMatch(/mode must be "standard" or "expert"/);

    const seat = { players: [{ starterDeckId: PRECON }], seed: 1 } as const;
    const expert = { ...seat, difficulty: "expert" } as const;
    // Off: the scenario as it was, expert starting and ending at stage II, the card never dealt or set aside.
    const off = scenarioWithPacks(SCENARIO, expert, [changed]);
    expect([off.villainStartStageIndex, off.villainLastStageIndex]).toEqual([1, 1]);
    expect(off.setAside).toBeUndefined();
    expect(off.scenarioSetupInstructions).toBeUndefined();
    expect((off.encounterDeck ?? []).map(String)).not.toContain(reveal);
    // On: stages I to II, the card set aside and revealed by the setup instruction.
    const on = scenarioWithPacks(SCENARIO, { ...expert, setupVariantId: "doom-mode" }, [changed]);
    expect([on.villainStartStageIndex, on.villainLastStageIndex]).toEqual([0, 1]);
    expect(on.setAside).toEqual([reveal]);
    expect((on.encounterDeck ?? []).map(String)).not.toContain(reveal);
    expect(on.scenarioSetupInstructions?.map((i) => i.id)).toEqual([
      "sample-scenario-clockwork.setup-variant.doom-mode",
    ]);
    const created = createGame(on, gameDepsWithPacks(PLAYABLE_DEPS, [changed]));
    expect(created.ok).toBe(true);
    // Not offered in standard mode (the variant is expert only), nor to a scenario that has none.
    expect(() => scenarioWithPacks(SCENARIO, { ...seat, setupVariantId: "doom-mode" }, [changed])).toThrow(
      /setup variant "doom-mode" is not offered in this mode/,
    );
    expect(() => scenarioWithPacks(SCENARIO, { ...expert, setupVariantId: "nope" }, [changed])).toThrow(/not offered/);
    expect(() => scenarioWithPacks(SCENARIO, { ...expert, setupVariantId: "doom-mode" }, [pack])).toThrow(
      /not offered/,
    );
    // The offer a setup screen reads follows the mode.
    const scenarioRecord = withVariant as never as Scenario;
    expect(setupVariantsFor(scenarioRecord, { expert: true }).map((v) => v.id)).toEqual(["doom-mode"]);
    expect(setupVariantsFor(scenarioRecord, {})).toEqual([]);
    expect(setupVariantsFor(scenarioRecord, { expert: true, skirmish: {} })).toEqual([]);
    expect(packScenarioOffer(scenarioRecord, { difficulty: "expert" }).setupVariants?.map((v) => v.id)).toEqual([
      "doom-mode",
    ]);
    expect(packScenarioOffer(scenarioRecord, { difficulty: "standard" }).setupVariants).toBeUndefined();
  });
  it("reveals one of the printed copies when the setup variant's card is also set aside, adding none (#1194)", () => {
    const record = pack.scenarios![0] as never as Record<string, unknown>;
    const reveal = `${PACK}06`; // Overwind, 2 copies in the scenario's own set
    const variant = {
      id: "doom-mode",
      name: "Doom Mode",
      description: "You may reveal this card and use stages I and II instead while playing expert mode.",
      mode: "expert",
      villainStages: [1, 2],
      revealCardId: reveal,
    };
    const withBoth = { ...record, setAsideCardIds: [reveal], setupVariants: [variant] };
    const changed = declaring({ ...pack, scenarios: [withBoth] }, "scenario:setupVariants");
    expect(validatePack(changed)).toEqual([]);
    const expert = { players: [{ starterDeckId: PRECON }], seed: 1, difficulty: "expert" } as const;
    const deps = gameDepsWithPacks(PLAYABLE_DEPS, [changed]);
    const copiesOf = (state: GameState) =>
      Object.keys(state.instances).filter((id) => String(state.instances[id]?.cardId) === reveal);
    for (const setupVariantId of [undefined, "doom-mode"]) {
      const config = scenarioWithPacks(SCENARIO, { ...expert, ...(setupVariantId ? { setupVariantId } : {}) }, [
        changed,
      ]);
      // Exactly the printed two, both set aside, whether or not the variant is on.
      expect((config.setAside ?? []).map(String)).toEqual([reveal, reveal]);
      expect((config.encounterDeck ?? []).map(String)).not.toContain(reveal);
      const created = createGame(config, deps);
      if (!created.ok) throw new Error(created.error.message);
      const copies = copiesOf(created.state);
      expect(copies).toHaveLength(2);
      const started = settle(created.state, firstLegal, (s) => s.step.phase === "player", deps);
      expect(copiesOf(started)).toEqual(copies);
      // Off: both stay aside. On: one of those two copies was revealed (it left the set-aside area), the other stays.
      const aside = started.encounterSetAside.filter((id) => copies.includes(id));
      expect(aside).toHaveLength(setupVariantId ? 1 : 2);
    }
  });
  it("sets modular sets aside with a main scheme: fixed ones and one option of several, bound to the scheme (#1193)", () => {
    const record = pack.scenarios![0] as never as Record<string, unknown>;
    const content = { cards: pack.cards, encounterSets: pack.encounterSets!, scenarios: [] };
    const scheme = `${PACK}02a`;
    const entry = {
      mainSchemeCardId: scheme,
      always: ["masters_of_evil"],
      choices: [["bomb_scare"], ["under_attack"]],
      recommendedChoice: 0,
    };
    const withSets = { ...record, mainSchemeModularSets: [entry] };
    expect(customScenarioProblems(withSets as never, content)).toEqual([]);
    const changed = declaring({ ...pack, scenarios: [withSets] }, "scenario:mainSchemeModularSets");
    expect(validatePack(changed)).toEqual([]);
    const seat = { players: [{ starterDeckId: PRECON }], seed: 1 } as const;
    const bound = (config: ReturnType<typeof scenarioWithPacks>) =>
      config.setAsideModularSets?.map((set) => [set.encounterSetId, set.boundTo]);
    expect(bound(scenarioWithPacks(SCENARIO, seat, [changed]))).toEqual([
      ["masters_of_evil", scheme],
      ["bomb_scare", scheme],
    ]);
    const second = scenarioWithPacks(SCENARIO, { ...seat, mainSchemeModularChoices: { [scheme]: 1 } }, [changed]);
    expect(bound(second)).toEqual([
      ["masters_of_evil", scheme],
      ["under_attack", scheme],
    ]);
    // Never dealt: none of a bound set's cards is in the encounter deck.
    const aside = new Set((second.setAsideModularSets ?? []).flatMap((set) => set.cardIds.map(String)));
    const dealtCount = (second.encounterDeck ?? []).map(String).filter((id) => aside.has(id)).length;
    const plain = scenarioWithPacks(SCENARIO, seat, [pack]);
    expect((second.encounterDeck ?? []).length).toBe((plain.encounterDeck ?? []).length);
    expect(dealtCount).toBe(0);
    expect(createGame(second, gameDepsWithPacks(PLAYABLE_DEPS, [changed])).ok).toBe(true);
    expect(() =>
      scenarioWithPacks(SCENARIO, { ...seat, mainSchemeModularChoices: { [scheme]: 5 } }, [changed]),
    ).toThrow(/has no option 5/);
    // Without a recommendation the seat's choice is absent: a seeded option, the same for the same seed.
    const open = { ...record, mainSchemeModularSets: [{ ...entry, recommendedChoice: undefined }] };
    const openPack = { ...pack, scenarios: [open] } as unknown as PackInput;
    expect(bound(scenarioWithPacks(SCENARIO, seat, [openPack]))).toEqual(
      bound(scenarioWithPacks(SCENARIO, seat, [openPack])),
    );
    // Refused: not a main scheme, an unknown set, a set also shuffled in, a fixed set that is also an option.
    const problems = (e: object) =>
      customScenarioProblems({ ...record, mainSchemeModularSets: [e] } as never, content).join(" ");
    expect(problems({ ...entry, mainSchemeCardId: `${PACK}03` })).toMatch(/is not a main scheme card/);
    expect(problems({ ...entry, always: ["no_such_set"] })).toMatch(/"no_such_set" is in neither/);
    expect(problems({ ...entry, choices: [[GEARS]] })).toMatch(/also shuffled in/);
    expect(problems({ ...entry, always: ["bomb_scare"] })).toMatch(/both fixed and an option/);
    const shape = { ...pack, scenarios: [{ ...record, mainSchemeModularSets: [{ ...entry, recommendedChoice: 9 }] }] };
    expect(
      validatePack(shape as unknown as PackInput)
        .map((issue) => issue.message)
        .join(" "),
    ).toMatch(/recommendedChoice must be an index/);
  });
  it("sets modular sets aside with each stage of a main scheme by its printedCardId, a choice per stage (#1192, #1193)", () => {
    const record = pack.scenarios![0] as never as Record<string, unknown>;
    const scheme = `${PACK}02a`;
    const [first, second] = [`${PACK}10a`, `${PACK}11a`];
    const cards: PackInput["cards"] = pack.cards.map((card) =>
      card.id === scheme && card.type === "main_scheme"
        ? {
            ...card,
            stages: card.stages.map((stage, i) => ({
              ...stage,
              printedCardId: [first, second][i] as CardId,
            })) as unknown as typeof card.stages,
          }
        : card,
    );
    const entries = [
      { mainSchemeCardId: first, choices: [["bomb_scare"], ["under_attack"]], recommendedChoice: 1 },
      { mainSchemeCardId: second, choices: [["masters_of_evil"], ["legions_of_hydra"]], recommendedChoice: 0 },
    ];
    const withSets = { ...record, mainSchemeModularSets: entries };
    const content = { cards, encounterSets: pack.encounterSets!, scenarios: [] };
    expect(customScenarioProblems(withSets as never, content)).toEqual([]);
    const changed = declaring({ ...pack, cards, scenarios: [withSets] }, "scenario:mainSchemeModularSets");
    expect(validatePack(changed)).toEqual([]);
    const seat = { players: [{ starterDeckId: PRECON }], seed: 1 } as const;
    const config = scenarioWithPacks(SCENARIO, { ...seat, mainSchemeModularChoices: { [second]: 1 } }, [changed]);
    expect(config.setAsideModularSets?.map((set) => [set.encounterSetId, set.boundTo])).toEqual([
      ["under_attack", first],
      ["legions_of_hydra", second],
    ]);
    expect(createGame(config, gameDepsWithPacks(PLAYABLE_DEPS, [changed])).ok).toBe(true);
    // A stage id no main scheme prints is refused; the same id twice is refused by the shape check.
    const problems = (e: object) =>
      customScenarioProblems({ ...record, mainSchemeModularSets: [e] } as never, content).join(" ");
    expect(problems({ ...entries[0], mainSchemeCardId: `${PACK}99a` })).toMatch(
      /main scheme or main scheme stage is in neither/,
    );
    const twice = { ...changed, scenarios: [{ ...withSets, mainSchemeModularSets: [entries[0], entries[0]] }] };
    expect(
      validatePack(twice as unknown as PackInput)
        .map((issue) => issue.message)
        .join(" "),
    ).toMatch(/listed twice/);
  });
  it("sets aside modular sets for a pack scenario with setAsideModularSetCount: the seat's picks or seeded ones", () => {
    const record = pack.scenarios![0] as never as Record<string, unknown>;
    const content = { cards: pack.cards, encounterSets: pack.encounterSets!, scenarios: [] };
    const withCount = { ...record, setAsideModularSetCount: 1 };
    expect(customScenarioProblems(withCount as never, content)).toEqual([]);
    const changed = { ...pack, scenarios: [withCount] } as unknown as PackInput;
    const seat = { players: [{ starterDeckId: PRECON }], seed: 1 } as const;
    const picked = scenarioWithPacks(SCENARIO, { ...seat, setAsideModularSetIds: ["masters_of_evil"] }, [changed]);
    expect(picked.setAsideModularSets?.map((set) => set.encounterSetId)).toEqual(["masters_of_evil"]);
    expect(picked.setAsideModularSets?.[0]?.cardIds.length).toBeGreaterThan(0);
    const asideIds = new Set((picked.setAsideModularSets?.[0]?.cardIds ?? []).map(String));
    expect((picked.encounterDeck ?? []).map(String).some((id) => asideIds.has(id))).toBe(false);
    expect(createGame(picked, gameDepsWithPacks(PLAYABLE_DEPS, [changed])).ok).toBe(true);
    const seeded = scenarioWithPacks(SCENARIO, seat, [changed]);
    expect(seeded.setAsideModularSets).toHaveLength(1);
    expect(scenarioWithPacks(SCENARIO, seat, [changed]).setAsideModularSets).toEqual(seeded.setAsideModularSets);
    expect(() =>
      scenarioWithPacks(SCENARIO, { ...seat, setAsideModularSetIds: ["masters_of_evil", "bomb_scare"] }, [changed]),
    ).toThrow(/expected 1 set-aside modular sets/);
    expect(() =>
      scenarioWithPacks(SCENARIO, { ...seat, modularSetIds: [GEARS], setAsideModularSetIds: [GEARS] }, [changed]),
    ).toThrow(/both shuffled in and set aside/);
    expect(() => scenarioWithPacks(SCENARIO, { ...seat, setAsideModularSetIds: ["masters_of_evil"] }, [pack])).toThrow(
      /not offered at a pack scenario/,
    );
  });
  it("sets aside the authors' recommendedSetAsideModularSetIds when the seat picks none (#943)", () => {
    const record = pack.scenarios![0] as never as Record<string, unknown>;
    const content = { cards: pack.cards, encounterSets: pack.encounterSets!, scenarios: [] };
    const withDefault = {
      ...record,
      setAsideModularSetCount: 1,
      recommendedSetAsideModularSetIds: ["masters_of_evil"],
    };
    expect(customScenarioProblems(withDefault as never, content)).toEqual([]);
    const changed = { ...pack, scenarios: [withDefault] } as unknown as PackInput;
    const seat = { players: [{ starterDeckId: PRECON }], seed: 1 } as const;
    for (const seed of [1, 2, 3]) {
      const config = scenarioWithPacks(SCENARIO, { ...seat, seed }, [changed]);
      expect(config.setAsideModularSets?.map((set) => set.encounterSetId)).toEqual(["masters_of_evil"]);
    }
    // The seat's own pick still wins; a recommended set the table shuffles in falls back to a seeded pick.
    const picked = scenarioWithPacks(SCENARIO, { ...seat, setAsideModularSetIds: ["bomb_scare"] }, [changed]);
    expect(picked.setAsideModularSets?.map((set) => set.encounterSetId)).toEqual(["bomb_scare"]);
    const clash = scenarioWithPacks(SCENARIO, { ...seat, modularSetIds: ["masters_of_evil"] }, [changed]);
    expect(clash.setAsideModularSets?.map((set) => set.encounterSetId)).not.toEqual(["masters_of_evil"]);
    // A house-rule set is shuffled in too, so it is never the one set aside (Codex review).
    for (const seed of [1, 2, 3]) {
      const house = scenarioWithPacks(SCENARIO, { ...seat, seed, houseModularSetIds: ["masters_of_evil"] }, [changed]);
      expect(house.setAsideModularSets?.map((set) => set.encounterSetId)).not.toContain("masters_of_evil");
    }
    const bad = (extra: Record<string, unknown>) =>
      customScenarioProblems({ ...withDefault, ...extra } as never, content);
    expect(bad({ recommendedSetAsideModularSetIds: ["masters_of_evil", "bomb_scare"] })).toContain(
      "recommendedSetAsideModularSetIds: lists 2 sets, but 1 are set aside",
    );
    expect(bad({ recommendedSetAsideModularSetIds: [GEARS] })).toContain(
      `recommendedSetAsideModularSetIds: "${GEARS}" is also shuffled in`,
    );
    expect(bad({ recommendedSetAsideModularSetIds: ["standard"] }).length).toBeGreaterThan(0);
  });
  it("sets aside only what a modular pick could be: never the scenario's own, Standard or an empty set", () => {
    const record = pack.scenarios![0] as never as Record<string, unknown>;
    const EMPTY = "sample-scenario-empty";
    const changed = {
      ...pack,
      encounterSets: [...pack.encounterSets!, { id: EMPTY, name: "Empty", packCodes: ["sample-scenario"] }],
      scenarios: [{ ...record, setAsideModularSetCount: 1 }],
    } as unknown as PackInput;
    const seat = { players: [{ starterDeckId: PRECON }], seed: 1 } as const;
    const aside = (id: string) => () =>
      scenarioWithPacks(SCENARIO, { ...seat, setAsideModularSetIds: [id] }, [changed]);
    expect(aside(EMPTY)).toThrow(/cannot be set aside \(.*has no cards\)/);
    expect(aside(SCENARIO)).toThrow(/cannot be set aside/);
    expect(aside("standard")).toThrow(/cannot be set aside/);
    // Seeded picks draw from the same sets: across many seeds, never one of those.
    const forbidden = new Set([EMPTY, SCENARIO, "standard", "expert"]);
    for (let seed = 1; seed <= 40; seed += 1) {
      const config = scenarioWithPacks(SCENARIO, { ...seat, seed }, [changed]);
      for (const set of config.setAsideModularSets ?? []) expect(forbidden.has(String(set.encounterSetId))).toBe(false);
    }
  });
  it("sets aside a Standard set card only while the Standard set is in the game (#786)", () => {
    const record = pack.scenarios![0] as never as Record<string, unknown>;
    const content = { cards: pack.cards, encounterSets: pack.encounterSets!, scenarios: [] };
    const aside = String(
      PLAYABLE_CARDS.find(
        (card) => "encounterSetIds" in card && (card.encounterSetIds as readonly string[]).includes("standard"),
      )!.id,
    );
    expect(customScenarioProblems({ ...record, setAsideCardIds: [aside] } as never, content)).toEqual([]);
    const changed = { ...pack, scenarios: [{ ...record, setAsideCardIds: [aside] }] } as unknown as PackInput;
    const seat = { players: [{ starterDeckId: PRECON }], seed: 1 } as const;
    const plain = scenarioWithPacks(SCENARIO, seat, [changed]);
    expect(plain.setAside?.every((id) => String(id) === aside)).toBe(true);
    expect(plain.setAside?.length).toBeGreaterThan(0);
    expect((plain.encounterDeck ?? []).map(String)).not.toContain(aside);
    const replaced = scenarioWithPacks(SCENARIO, { ...seat, difficultySets: { standard: "standard_iii" } as never }, [
      changed,
    ]);
    expect(replaced.setAside).toBeUndefined();
  });
  it("needs the villain to have every stage between a mode's first and last, as skirmish offers each (#786)", () => {
    const record = pack.scenarios![0] as never as Record<string, unknown>;
    const problemsAt = (standard: [number, number], cards = pack.cards) =>
      customScenarioProblems({ ...record, villainStages: { standard, expert: [2, 2] } } as never, {
        cards,
        encounterSets: pack.encounterSets!,
        scenarios: [],
      }).join(" ");
    // A villain printed with stages I and III: both ends exist, the middle one does not.
    const skipping = pack.cards.map((card) =>
      card.type === "villain"
        ? {
            ...card,
            sides: card.sides.map((side) => ({
              ...side,
              stages: side.stages.map((stage) => (stage.stageNumber === 2 ? { ...stage, stageNumber: 3 } : stage)),
            })),
          }
        : card,
    ) as typeof pack.cards;
    expect(problemsAt([1, 3], skipping)).toMatch(/the villain has no stage 2/);
    expect(problemsAt([1, 3], skipping)).not.toMatch(/stage 3/);
    // A pack-controlled range answers at once, however wide, and an unsafe number is no stage range at all.
    const started = Date.now();
    expect(problemsAt([1, 1_000_000_000])).toMatch(/the villain has no stage 1000000000/);
    expect(problemsAt([1, Number.MAX_SAFE_INTEGER + 2])).toMatch(/villainStages.standard must be/);
    expect(Date.now() - started).toBeLessThan(1000);
  });
  it("refuses the Standard or Expert set among a pack scenario's own sets, where a replacement would deal both", () => {
    const record = pack.scenarios![0] as never as Record<string, unknown>;
    const content = { cards: pack.cards, encounterSets: pack.encounterSets!, scenarios: [] };
    const own = record.encounterSetIds as string[];
    for (const set of ["standard", "expert"])
      expect(customScenarioProblems({ ...record, encounterSetIds: [...own, set] } as never, content).join(" ")).toMatch(
        new RegExp(`"${set}" is a ${set} set; list it in ${set}EncounterSetIds`),
      );
  });
  it("checks the recommended modular sets against the scenario's modular count", () => {
    const record = pack.scenarios![0] as never as Record<string, unknown>;
    const content = { cards: pack.cards, encounterSets: pack.encounterSets!, scenarios: [] };
    const two = customScenarioProblems(
      { ...record, modularSetCount: 1, recommendedModularSetIds: [GEARS, "bomb_scare"] } as never,
      content,
    );
    expect(two.join("\n")).toMatch(/recommendedModularSetIds: .*uses 1 modular set/);
  });
});

describe("validatePack: base ids, base sets and required packs", () => {
  const changed = (change: (copy: { cards: any[]; encounterSets: any[]; scenarios: any[] }) => void) => {
    const copy = {
      cards: structuredClone(pack.cards) as any[],
      encounterSets: structuredClone(pack.encounterSets ?? []) as any[],
      scenarios: structuredClone(pack.scenarios ?? []) as any[],
    };
    change(copy);
    return { ...pack, ...copy } as unknown as PackInput;
  };
  const text = (input: PackInput, options = {}): string =>
    validatePack(input, options)
      .filter((issue) => !/sha256|size is|listed in pack.json|not listed|totalBytes/.test(issue.message))
      .map((issue) => `${issue.path}: ${issue.message}`)
      .join("\n");

  it("rejects a set or scenario id that is a base-game id", () => {
    expect(text(changed((c) => (c.encounterSets[0].id = "bomb_scare")))).toMatch(/base-game set id/);
    expect(text(changed((c) => (c.scenarios[0].id = "rhino")))).toMatch(/base-game scenario id/);
  });

  it("rejects a pack card that joins a base-game set", () => {
    expect(
      text(changed((c) => (c.cards.find((card) => card.id === `${PACK}03`).encounterSetIds = ["bomb_scare"]))),
    ).toMatch(/may not join a base-game set/);
  });

  it("requires a Standard or Expert classification on a pack set used as one", () => {
    expect(text(changed((c) => (c.scenarios[0].standardEncounterSetIds = [GEARS])))).toMatch(
      /needs classification "standard"/,
    );
    expect(text(changed((c) => (c.scenarios[0].expertEncounterSetIds = [GEARS])))).toMatch(
      /needs classification "expert"/,
    );
  });

  it("lets a scenario recommend a required pack's set when that pack's content is given", () => {
    const other = {
      ...structuredClone(pack.cards.find((card) => card.id === `${PACK}09`)),
      id: "x.other-pack.01",
    } as any;
    other.encounterSetIds = ["other-pack-set"];
    const set = { id: "other-pack-set", name: "Other", packCodes: ["other-pack"] };
    const input = changed((c) => (c.scenarios[0].recommendedModularSetIds = ["other-pack-set"]));
    expect(text(input)).toMatch(/"other-pack-set" is in neither the pack nor the base game/);
    expect(text(input, { requiredPackContent: { cards: [other], encounterSets: [set] } })).toBe("");
  });
});

describe("a pack set marked scenarioBound (#1220)", () => {
  const seat = { players: [{ starterDeckId: PRECON }], seed: 1 } as const;
  // The pack's Gears set becomes its scenario's own second set instead of its recommended modular.
  const bound = (): PackInput => {
    const copy = {
      encounterSets: structuredClone(pack.encounterSets ?? []).map((set) =>
        set.id === GEARS ? { ...set, scenarioBound: true } : set,
      ),
      scenarios: (structuredClone(pack.scenarios ?? []) as any[]).map((s) => ({
        ...s,
        encounterSetIds: [...s.encounterSetIds, GEARS],
        recommendedModularSetIds: [],
        modularSetCount: 0,
      })),
    };
    return declaring({ ...pack, ...copy }, "set:scenarioBound");
  };
  const rhino = CORE_SCENARIOS.find((s) => s.id === "rhino")!;

  it("is not a modular choice at Rhino, and its own scenario still deals it", () => {
    const input = bound();
    expect(packModularSetChoices(rhino, [input]).map((set) => String(set.id))).not.toContain(GEARS);
    expect(() => scenarioWithPacks("rhino", { ...seat, modularSetIds: [GEARS] }, [input])).toThrow(
      /encounterSetIds instead/,
    );
    const deck = scenarioWithPacks(SCENARIO, { ...seat, modularSetIds: [] }, [input]).encounterDeck!.map(String);
    expect(deck).toContain(`${PACK}08`);
  });

  it("without the field, the pack modular is still offered at Rhino", () => {
    expect(packModularSetChoices(rhino, [pack]).map((set) => String(set.id))).toContain(GEARS);
  });

  it("is reported when no scenario of the pack lists it", () => {
    const unlisted = declaring(
      {
        ...pack,
        encounterSets: (pack.encounterSets ?? []).map((set) =>
          set.id === GEARS ? { ...set, scenarioBound: true } : set,
        ),
      },
      "set:scenarioBound",
    );
    const messages = validatePack(unlisted).map((issue) => issue.message);
    expect(messages).toContain(
      "is scenarioBound but no scenario of this pack or its required packs lists it in encounterSetIds or " +
        "mainSchemeModularSets",
    );
    expect(validatePack(bound()).map((issue) => issue.message)).not.toContain(messages.at(-1));
  });

  it("may be set aside by its scenario's main scheme instead of dealt, and is still no modular choice elsewhere (#1256)", () => {
    const scheme = `${PACK}02a`;
    const schemeBound = (entry: object): PackInput =>
      declaring(
        {
          ...pack,
          encounterSets: (pack.encounterSets ?? []).map((set) =>
            set.id === GEARS ? { ...set, scenarioBound: true } : set,
          ),
          scenarios: (pack.scenarios ?? []).map((s) => ({
            ...(s as object),
            recommendedModularSetIds: [],
            modularSetCount: 0,
            mainSchemeModularSets: [{ mainSchemeCardId: scheme, ...entry }],
          })) as never,
        },
        "set:scenarioBound",
        "scenario:mainSchemeModularSets",
      );
    for (const entry of [{ always: [GEARS] }, { choices: [[GEARS], ["bomb_scare"]], recommendedChoice: 0 }]) {
      const input = schemeBound(entry);
      const messages = validatePack(input)
        .filter((issue) => !/sha256|size is|listed in pack.json|not listed|totalBytes/.test(issue.message))
        .map((issue) => `${issue.path}: ${issue.message}`);
      expect(messages).toEqual([]);
      expect(packModularSetChoices(rhino, [input]).map((set) => String(set.id))).not.toContain(GEARS);
      const config = scenarioWithPacks(SCENARIO, seat, [input]);
      expect(config.setAsideModularSets?.map((set) => [set.encounterSetId, set.boundTo])).toContainEqual([
        GEARS,
        scheme,
      ]);
      expect(config.encounterDeck!.map(String)).not.toContain(`${PACK}08`);
    }
  });

  it("validates, and records its feature key", () => {
    const messages = validatePack(bound())
      .filter((issue) => !/sha256|size is|listed in pack.json|not listed|totalBytes/.test(issue.message))
      .map((issue) => `${issue.path}: ${issue.message}`);
    expect(messages).toEqual([]);
    const sets = [{ id: "x", scenarioBound: true }];
    expect(dslFeatures({}, [], { encounterSets: sets })).toEqual(["set:scenarioBound"]);
    expect(dslFeatures({}, [], { encounterSets: [{ id: "x" }] })).toEqual([]);
    expect(SUPPORTED_DSL_FEATURES).toContain("set:scenarioBound");
  });
});

describe("a set or scenario sets aside a required pack's card (#1238)", () => {
  const seat = { players: [{ starterDeckId: PRECON }], seed: 1 } as const;
  const FRANKLIN = "x.other-pack.40";
  // A player card (no encounter set) of another pack, as the Franklin Richards ally is.
  const plainAlly = PLAYABLE_CARDS.find((card) => card.type === "ally" && card.aspect === "basic")!;
  const ally = { ...(structuredClone(plainAlly) as object), id: FRANKLIN } as unknown as PackInput["cards"][number];
  const other = { cards: [ally], abilities: {} } as unknown as PackInput;
  const withSetAside = (): PackInput => {
    const copy = {
      encounterSets: structuredClone(pack.encounterSets ?? []).map((set) =>
        set.id === GEARS ? { ...set, setAsideCardIds: [FRANKLIN] } : set,
      ),
    };
    return declaring({ ...pack, ...copy }, "set:setAsideCardIds");
  };
  const asideOf = (modularSetIds: string[], packs: PackInput[]) =>
    scenarioWithPacks(SCENARIO, { ...seat, modularSetIds }, packs).setAside?.map(String);

  it("is set aside when the set is chosen as a modular, and not when it is not", () => {
    const input = withSetAside();
    expect(asideOf([GEARS], [input, other])).toEqual([FRANKLIN]);
    expect(asideOf(["masters_of_evil"], [input, other])).toBeUndefined();
  });

  it("is set aside when the set is the scenario's own, and the game holds it set aside", () => {
    const input = withSetAside();
    const own = {
      ...input,
      scenarios: (structuredClone(input.scenarios ?? []) as any[]).map((s) => ({
        ...s,
        encounterSetIds: [...s.encounterSetIds, GEARS],
        recommendedModularSetIds: [],
        modularSetCount: 0,
      })),
    } as unknown as PackInput;
    const config = scenarioWithPacks(SCENARIO, { ...seat, modularSetIds: [] }, [own, other]);
    expect(config.setAside?.map(String)).toEqual([FRANKLIN]);
    const created = createGame(config, gameDepsWithPacks(PLAYABLE_DEPS, [own, other]));
    expect(created.ok ? "" : JSON.stringify(created)).toBe("");
    if (created.ok) {
      const aside = created.state.encounterSetAside.map((id) => created.state.instances[id]?.cardId);
      expect(aside.map(String)).toContain(FRANKLIN);
    }
  });

  it("validates with the required pack, and names an unknown or wrong-kind card", () => {
    const required = { requiredPackContent: { cards: [ally], encounterSets: [] } };
    const text = (input: PackInput, options = {}): string =>
      validatePack(input, options)
        .filter((issue) => !/sha256|size is|listed in pack.json|not listed|totalBytes/.test(issue.message))
        .map((issue) => `${issue.path}: ${issue.message}`)
        .join("\n");
    expect(text(withSetAside(), required)).toBe("");
    expect(text(withSetAside())).toMatch(/is a card of neither this pack nor the packs it requires/);
    const retarget = (id: string): PackInput => {
      const input = withSetAside();
      return {
        ...input,
        encounterSets: input.encounterSets!.map((set) => (set.id === GEARS ? { ...set, setAsideCardIds: [id] } : set)),
      } as PackInput;
    };
    expect(text(retarget(`${PACK}01`), required)).toMatch(/is a villain, which a scenario places/);
    expect(text(retarget(`${PACK}07`), required)).toMatch(/belongs to another encounter set/);
  });

  it("lets a scenario's own setAsideCardIds name a required pack's card, and refuses a base-game one", () => {
    const record = pack.scenarios![0] as never as Record<string, unknown>;
    const content = { cards: [...pack.cards, ally], encounterSets: pack.encounterSets!, scenarios: [] };
    const withAside = (ids: string[]) => ({ ...record, setAsideCardIds: ids }) as never;
    expect(customScenarioProblems(withAside([FRANKLIN]), content)).toEqual([]);
    const baseAlly = PLAYABLE_CARDS.find((card) => card.type === "ally" && !("encounterSetIds" in card))!;
    expect(customScenarioProblems(withAside([baseAlly.id as string]), content).join(" ")).toMatch(/not one of a pack/);
    const changed = { ...pack, scenarios: [{ ...record, setAsideCardIds: [FRANKLIN] }] } as unknown as PackInput;
    expect(scenarioWithPacks(SCENARIO, seat, [changed, other]).setAside?.map(String)).toEqual([FRANKLIN]);
  });

  it("records its feature key", () => {
    expect(dslFeatures({}, [], { encounterSets: [{ id: "x", setAsideCardIds: ["a"] }] })).toEqual([
      "set:setAsideCardIds",
    ]);
    expect(SUPPORTED_DSL_FEATURES).toContain("set:setAsideCardIds");
  });
});

describe("a set's set-aside cards: where and how often (#1238 review)", () => {
  const seat = { players: [{ starterDeckId: PRECON }], seed: 1 } as const;
  const FRANKLIN = "x.other-pack.40";
  const GEAR_CARD = `${PACK}08`; // the Gears set's side scheme, one copy
  const plainAlly = PLAYABLE_CARDS.find((card) => card.type === "ally" && card.aspect === "basic")!;
  const ally = { ...(structuredClone(plainAlly) as object), id: FRANKLIN } as unknown as PackInput["cards"][number];
  const other = { cards: [ally], abilities: {} } as unknown as PackInput;
  const edited = (change: (copy: { encounterSets: any[]; scenarios: any[] }) => void): PackInput => {
    const copy = {
      encounterSets: structuredClone(pack.encounterSets ?? []) as any[],
      scenarios: structuredClone(pack.scenarios ?? []) as any[],
    };
    change(copy);
    return declaring({ ...pack, ...copy }, "set:setAsideCardIds");
  };
  const gears = (copy: { encounterSets: any[] }) => copy.encounterSets.find((set) => set.id === GEARS);
  const count = (list: readonly unknown[] | undefined, id: string) =>
    (list ?? []).filter((x) => String(x) === id).length;

  it("a Standard set that lists a card sets it aside", () => {
    const input = edited((c) => {
      Object.assign(gears(c), { classification: "standard", setAsideCardIds: [GEAR_CARD] });
      Object.assign(c.scenarios[0], {
        standardEncounterSetIds: [GEARS],
        recommendedModularSetIds: [],
        modularSetCount: 0,
      });
    });
    const config = scenarioWithPacks(SCENARIO, { ...seat, modularSetIds: [] }, [input]);
    expect(count(config.setAside, GEAR_CARD)).toBe(1);
    expect(count(config.encounterDeck, GEAR_CARD)).toBe(0);
  });

  it("an extra modular set that lists its own card sets it aside and never shuffles it in too", () => {
    const input = edited((c) => {
      Object.assign(gears(c), { extraModular: true, setAsideCardIds: [GEAR_CARD] });
      Object.assign(c.scenarios[0], { recommendedModularSetIds: [], modularSetCount: 0 });
    });
    const config = scenarioWithPacks(SCENARIO, { ...seat, modularSetIds: [], extraModularSetIds: [GEARS] }, [input]);
    expect(count(config.setAside, GEAR_CARD)).toBe(1);
    expect(count(config.encounterDeck, GEAR_CARD)).toBe(0);
    expect(config.encounterDeck?.length).toBeGreaterThan(0);
  });

  it("a set set aside until called sets its own cards aside, out of the set it shuffles in", () => {
    const input = edited((c) => {
      gears(c).setAsideCardIds = [GEAR_CARD];
      Object.assign(c.scenarios[0], { recommendedModularSetIds: [], modularSetCount: 0, setAsideModularSetCount: 1 });
    });
    const config = scenarioWithPacks(SCENARIO, { ...seat, modularSetIds: [], setAsideModularSetIds: [GEARS] }, [input]);
    expect(config.setAsideModularSets?.map((set) => set.encounterSetId)).toEqual([GEARS]);
    // The listed card is set aside on its own, and calling the set in later shuffles in everything but it.
    expect(count(config.setAside, GEAR_CARD)).toBe(1);
    expect(count(config.setAsideModularSets?.[0]?.cardIds, GEAR_CARD)).toBe(0);
  });

  it("a card the scenario and its set both list is set aside once", () => {
    const input = edited((c) => {
      gears(c).setAsideCardIds = [FRANKLIN];
      c.scenarios[0].setAsideCardIds = [FRANKLIN];
    });
    const config = scenarioWithPacks(SCENARIO, { ...seat, modularSetIds: [GEARS] }, [input, other]);
    expect(count(config.setAside, FRANKLIN)).toBe(1);
  });

  it("a set may list only a card with no encounter set or one of its own", () => {
    const input = edited((c) => (gears(c).setAsideCardIds = [`${PACK}07`]));
    const messages = validatePack(input).map((issue) => issue.message);
    expect(messages.join("\n")).toMatch(/belongs to another encounter set/);
    expect(() => scenarioWithPacks(SCENARIO, { ...seat, modularSetIds: [GEARS] }, [input])).toThrow(
      /belongs to another encounter set/,
    );
  });

  it("a set bound to a main scheme sets its own cards aside, and shuffling the set in leaves them out", () => {
    const scheme = `${PACK}02a`;
    const input = declaring(
      edited((c) => {
        gears(c).setAsideCardIds = [GEAR_CARD];
        c.scenarios[0].mainSchemeModularSets = [{ mainSchemeCardId: scheme, always: [GEARS] }];
        Object.assign(c.scenarios[0], { recommendedModularSetIds: [], modularSetCount: 0 });
      }),
      "set:setAsideCardIds",
      "scenario:mainSchemeModularSets",
    );
    expect(validatePack(input)).toEqual([]);
    const config = scenarioWithPacks(SCENARIO, { ...seat, modularSetIds: [] }, [input]);
    expect(count(config.setAside, GEAR_CARD)).toBe(1);
    const boundSet = config.setAsideModularSets?.find((set) => set.encounterSetId === GEARS);
    expect(boundSet?.boundTo).toBe(scheme);
    expect(boundSet?.cardIds.length).toBeGreaterThan(0);
    expect(count(boundSet?.cardIds, GEAR_CARD)).toBe(0);
    expect(count(config.encounterDeck, GEAR_CARD)).toBe(0);
    expect(createGame(config, gameDepsWithPacks(PLAYABLE_DEPS, [input])).ok).toBe(true);
  });

  it("a pack set picked or added by a house rule at a base scenario sets its own cards aside", () => {
    const input = edited((c) => (gears(c).setAsideCardIds = [GEAR_CARD]));
    const picked = scenarioWithPacks("rhino", { ...seat, modularSetIds: [GEARS] }, [input]);
    expect(count(picked.setAside, GEAR_CARD)).toBe(1);
    expect(count(picked.encounterDeck, GEAR_CARD)).toBe(0);
    expect(picked.encounterDeck?.some((id) => String(id).startsWith(PACK))).toBe(true);
    expect(createGame(picked, gameDepsWithPacks(PLAYABLE_DEPS, [input])).ok).toBe(true);
    const house = scenarioWithPacks("rhino", { ...seat, houseModularSetIds: [GEARS] }, [input]);
    expect(count(house.setAside, GEAR_CARD)).toBe(1);
    expect(count(house.encounterDeck, GEAR_CARD)).toBe(0);
  });

  it("a set or scenario sets aside a double-sided card by its front, never its back", () => {
    // Two records of one card in the Gears set: 30a is dealt, 30b is its other face.
    const gearCard = pack.cards.find((card) => String(card.id) === GEAR_CARD)!;
    const face = (id: string, otherFaceId: string) =>
      ({ ...structuredClone(gearCard), id, otherFaceId }) as unknown as PackInput["cards"][number];
    const withFaces = (change: (copy: { encounterSets: any[]; scenarios: any[] }) => void): PackInput => {
      const input = edited(change);
      return { ...input, cards: [...input.cards, face(`${PACK}30a`, `${PACK}30b`), face(`${PACK}30b`, `${PACK}30a`)] };
    };
    const text = (input: PackInput) => validatePack(input).map((issue) => `${issue.path}: ${issue.message}`);
    const backAside = /setAsideCardIds "x\.sample-scenario\.30b" is the back face of "x\.sample-scenario\.30a"/;
    expect(text(withFaces((c) => (gears(c).setAsideCardIds = [`${PACK}30b`]))).join("\n")).toMatch(backAside);
    expect(text(withFaces((c) => (c.scenarios[0].setAsideCardIds = [`${PACK}30b`]))).join("\n")).toMatch(backAside);
    expect(text(withFaces((c) => (gears(c).setAsideCardIds = [`${PACK}30a`]))).join("\n")).not.toMatch(/back face/);
    // A back listing no set is a back too; faces in two different sets are two dealt cards.
    const retyped = (sets: string[]) => (input: PackInput) => ({
      ...input,
      cards: input.cards.map((card) => (String(card.id) === `${PACK}30b` ? { ...card, encounterSetIds: sets } : card)),
    });
    const bare = retyped([])(withFaces((c) => (c.scenarios[0].setAsideCardIds = [`${PACK}30b`])) as PackInput);
    expect(text(bare as PackInput).join("\n")).toMatch(backAside);
    const apart = retyped([SCENARIO])(withFaces((c) => (c.scenarios[0].setAsideCardIds = [`${PACK}30b`])) as PackInput);
    expect(text(apart as PackInput).join("\n")).not.toMatch(/back face/);
  });

  it("the set-aside ally is tucked under a scheme and then given to a player's hand, owned by them", () => {
    const input = edited((c) => (gears(c).setAsideCardIds = [FRANKLIN]));
    // Rescue Franklin!'s shape: When Revealed tucks the set-aside ally, and the ally is then handed to the first player.
    const abilities = {
      ...input.abilities,
      [`${PACK}08.when-revealed`]: whenRevealed(
        tuckCards(encounterSetAside(query("ally", { name: String((plainAlly as { name: string }).name) })), self),
        grantOwnedCards(tuckedUnder(self), "hand", firstPlayer),
      ),
    };
    const game = { ...input, abilities } as unknown as PackInput;
    const config = scenarioWithPacks(SCENARIO, { ...seat, modularSetIds: [GEARS] }, [game, other]);
    const deps = gameDepsWithPacks(PLAYABLE_DEPS, [game, other]);
    const created = createGame({ ...config, encounterDeck: [GEAR_CARD as CardId] }, deps);
    if (!created.ok) throw new Error(created.error.message);
    const franklin = (state: GameState) =>
      Object.values(state.instances).find((instance) => String(instance.cardId) === FRANKLIN)!;
    expect(franklin(created.state).ownerId).toBeNull();
    const result = playToOutcome(created.state, deps, { maxCommands: 60 });
    const after = result.session.state;
    const held = franklin(after);
    // Owned by the first player and out of the set-aside area; the driver may already have played it from the hand.
    expect(String(held.ownerId)).toBe(String(after.players[0]!.playerId));
    expect(after.encounterSetAside).not.toContain(held.instanceId);
  });
});
