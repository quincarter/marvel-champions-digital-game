import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { PLAYABLE_DEPS, customScenarioProblems } from "@mc/cards";
import { createRng, shuffle } from "@mc/engine";
import type { CardId, PackManifest } from "@mc/content";
import { createGame } from "@mc/engine";
import { buildPack } from "./build.js";
import { gameDepsWithPacks, scenarioWithPacks } from "./game.js";
import { readPackInput, validatePack, type PackInput } from "./validate.js";

// Two main-scheme entries whose option pools overlap: every seed finds a legal assignment, a clash is refused clearly.
const PACK = "x.sample-scenario.";
const SCENARIO = "sample-scenario-clockwork";
const PRECON = "core-spider-man-justice";
const SCHEME = `${PACK}02a`;
const [FIRST, SECOND] = [`${PACK}10a`, `${PACK}11a`];

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });

let dir = "";
let pack: PackInput;
beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), "mc-scheme-set-conflicts-"));
  await buildPack(fileURLToPath(new URL("../../../content-packs/sample-scenario", import.meta.url)), dir);
  const manifest = JSON.parse(readFileSync(join(dir, "pack.json"), "utf8")) as PackManifest;
  const files = new Map<string, Uint8Array>();
  for (const full of walk(dir)) {
    const path = relative(dir, full).split(sep).join("/");
    if (!["pack.json", "preview.json", "thumb.webp"].includes(path) && !path.endsWith(".zip"))
      files.set(path, new Uint8Array(readFileSync(full)));
  }
  pack = readPackInput(manifest, files);
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

function withEntries(entries: readonly object[]) {
  const cards: PackInput["cards"] = pack.cards.map((card) =>
    card.id === SCHEME && card.type === "main_scheme"
      ? {
          ...card,
          stages: card.stages.map((stage, i) => ({
            ...stage,
            printedCardId: [FIRST, SECOND][i] as CardId,
          })) as unknown as typeof card.stages,
        }
      : card,
  );
  const record = pack.scenarios![0] as never as Record<string, unknown>;
  const scenario = { ...record, mainSchemeModularSets: entries };
  const requires = pack.manifest.requires;
  const dslFeatures = [...new Set([...requires.dslFeatures, "scenario:mainSchemeModularSets"])].sort();
  const changed = {
    ...pack,
    cards,
    scenarios: [scenario],
    manifest: { ...pack.manifest, requires: { ...requires, dslFeatures } },
  } as unknown as PackInput;
  const content = { cards, encounterSets: pack.encounterSets!, scenarios: [] };
  return { scenario, changed, content };
}

const open = [
  { mainSchemeCardId: FIRST, choices: [["bomb_scare"], ["under_attack"]] },
  { mainSchemeCardId: SECOND, choices: [["bomb_scare"], ["under_attack"]] },
];
const bound = (config: ReturnType<typeof scenarioWithPacks>) =>
  config.setAsideModularSets?.map((set) => [set.encounterSetId, set.boundTo]);

describe("main scheme modular sets with overlapping options", () => {
  it("picks distinct sets for every seed, the same for the same seed", () => {
    const { scenario, changed, content } = withEntries(open);
    expect(customScenarioProblems(scenario as never, content)).toEqual([]);
    expect(validatePack(changed)).toEqual([]);
    const deps = gameDepsWithPacks(PLAYABLE_DEPS, [changed]);
    const seen = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) {
      const config = scenarioWithPacks(SCENARIO, { players: [{ starterDeckId: PRECON }], seed }, [changed]);
      const ids = (config.setAsideModularSets ?? []).map((set) => set.encounterSetId);
      expect(new Set(ids).size).toBe(2);
      expect(bound(scenarioWithPacks(SCENARIO, { players: [{ starterDeckId: PRECON }], seed }, [changed]))).toEqual(
        bound(config),
      );
      seen.add(ids.join());
      if (seed <= 5) expect(createGame(config, deps).ok).toBe(true);
    }
    expect(seen.size).toBe(2);
  });
  it("keeps the old first seeded draw for each entry when nothing clashes", () => {
    const disjoint = [
      { mainSchemeCardId: FIRST, choices: [["bomb_scare"], ["under_attack"]] },
      { mainSchemeCardId: SECOND, choices: [["legions_of_hydra"], ["masters_of_evil"]] },
    ];
    const { changed } = withEntries(disjoint);
    for (let seed = 1; seed <= 20; seed++) {
      const config = scenarioWithPacks(SCENARIO, { players: [{ starterDeckId: PRECON }], seed }, [changed]);
      const expected = disjoint.map((entry, index) => {
        const draw = shuffle([0, 1], createRng(seed + 100 + index))[0]![0]!;
        return [entry.choices[draw]![0], entry.mainSchemeCardId];
      });
      expect(bound(config)).toEqual(expected);
    }
  });
  it("leaves a seat's pick alone and gives the other entry the remaining set", () => {
    const { changed } = withEntries(open);
    const config = scenarioWithPacks(
      SCENARIO,
      { players: [{ starterDeckId: PRECON }], seed: 3, mainSchemeModularChoices: { [SECOND]: 0 } },
      [changed],
    );
    expect(bound(config)).toEqual([
      ["under_attack", FIRST],
      ["bomb_scare", SECOND],
    ]);
  });
  it("refuses two explicit picks of the same set", () => {
    const { changed } = withEntries(open);
    expect(() =>
      scenarioWithPacks(
        SCENARIO,
        { players: [{ starterDeckId: PRECON }], seed: 1, mainSchemeModularChoices: { [FIRST]: 0, [SECOND]: 0 } },
        [changed],
      ),
    ).toThrow(`(the chosen options of ${FIRST}, ${SECOND} share a set)`);
  });
  it("refuses an option listing the same set twice", () => {
    const { scenario, content } = withEntries([
      { mainSchemeCardId: FIRST, choices: [["bomb_scare", "bomb_scare"], ["under_attack"]] },
    ]);
    expect(customScenarioProblems(scenario as never, content).join(" ")).toMatch(/lists "bomb_scare" twice/);
  });
  it("refuses a configuration no distinct assignment satisfies", () => {
    const { scenario, content } = withEntries([
      { mainSchemeCardId: FIRST, choices: [["bomb_scare"]] },
      { mainSchemeCardId: SECOND, choices: [["bomb_scare"]] },
    ]);
    expect(customScenarioProblems(scenario as never, content).join(" ")).toMatch(
      /shared sets "bomb_scare" \(.*10a, .*11a\)/,
    );
  });
});
