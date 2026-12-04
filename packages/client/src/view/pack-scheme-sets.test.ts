import "fake-indexeddb/auto";
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { IDBFactory } from "fake-indexeddb";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { PackManifest } from "@mc/content";
import { buildPack } from "@mc/mod-sdk/build";
import { loadActivePacks } from "../packs/active-packs.js";
import { loadedPacks, setLoadedPacks } from "../packs/pack-registry.js";
import { IdbPackStore } from "../packs/pack-store.js";
import { useEnglish, useSpanish } from "../i18n/test-language.js";
import { lt } from "../scenes/table-setup/text/lt.js";
import { buildScenarioWithLoadedPacks, currentScenarios } from "../content/pool.js";
import { applySetupOption, optionActionsOf, setupOptionRowsOf } from "./setup-options.js";
import { initialSetupDraft, toSessionConfig, type SetupDraft } from "./setup-draft.js";

// #1193: a pack scenario whose main scheme sets one of several modular sets aside with itself offers the choice.
const SCENARIO = "sample-scenario-clockwork";
const SCHEME = "x.sample-scenario.02a";
const ROW = `schemeSets:${SCHEME}`;

let outDir = "";
let manifest: PackManifest;
const files = new Map<string, Uint8Array>();
const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });

beforeAll(async () => {
  outDir = mkdtempSync(join(tmpdir(), "mc-pack-scheme-sets-"));
  await buildPack(fileURLToPath(new URL("../../../../content-packs/sample-scenario", import.meta.url)), outDir);
  manifest = JSON.parse(readFileSync(join(outDir, "pack.json"), "utf8")) as PackManifest;
  for (const full of walk(outDir)) {
    const path = relative(outDir, full).split(sep).join("/");
    if (!["pack.json", "preview.json", "thumb.webp"].includes(path) && !path.endsWith(".zip"))
      files.set(path, new Uint8Array(readFileSync(full)));
  }
});
afterAll(() => rmSync(outDir, { recursive: true, force: true }));
beforeEach(() => setLoadedPacks([]));
afterEach(useEnglish);

async function load(recommendedChoice?: number): Promise<void> {
  const store = new IdbPackStore({ factory: new IDBFactory() });
  await store.install(manifest, files);
  await loadActivePacks(store);
  setLoadedPacks(
    loadedPacks().map((pack) => ({
      ...pack,
      scenarios: (pack.scenarios ?? []).map((scenario) => ({
        ...scenario,
        mainSchemeModularSets: [
          {
            mainSchemeCardId: SCHEME,
            always: ["masters_of_evil"],
            choices: [["bomb_scare"], ["under_attack"]],
            ...(recommendedChoice !== undefined ? { recommendedChoice } : {}),
          },
        ],
      })),
    })) as never,
  );
}

const scenario = () => currentScenarios().find((one) => (one.id as string) === SCENARIO)!;
const draft = (): SetupDraft => initialSetupDraft({ scenarioId: SCENARIO, seatDeckId: null, seed: 7 });
const PLAYERS = [{ starterDeckId: "core-spider-man-justice" }] as never;
const row = (d: SetupDraft) => setupOptionRowsOf(d, new Map()).find((r) => r.id === ROW);
const value = (d: SetupDraft) => {
  const control = row(d)?.control;
  return control?.kind === "stepper" ? control.valueLabel : undefined;
};

describe("a pack scenario's main scheme modular set choice (#1193)", () => {
  it("shows the recommended option, steps through the options and sends only a pick", async () => {
    await load(0);
    const d = draft();
    expect(row(d)).toMatchObject({ name: "Modular set", meta: "Ticking Away · Recommended" });
    expect(optionActionsOf([row(d)!])).toEqual([`${ROW}:prev`, `${ROW}:next`]);
    expect(toSessionConfig(d, PLAYERS, scenario()).mainSchemeModularChoices).toBeUndefined();
    const next = applySetupOption(d, `${ROW}:next`);
    expect(next.mainSchemeModularChoices).toEqual({ [SCHEME]: 1 });
    expect(row(next)?.meta).toBe("Ticking Away · Your pick");
    expect(toSessionConfig(next, PLAYERS, scenario()).mainSchemeModularChoices).toEqual({ [SCHEME]: 1 });
    // The game takes the pick: the second option is set aside beside the fixed set, both bound to the scheme.
    const built = buildScenarioWithLoadedPacks(SCENARIO, {
      players: PLAYERS,
      seed: 7,
      mainSchemeModularChoices: { [SCHEME]: 1 },
    } as never);
    expect(built.setAsideModularSets?.map((set) => [set.encounterSetId, set.boundTo])).toEqual([
      ["masters_of_evil", SCHEME],
      ["under_attack", SCHEME],
    ]);
    expect(applySetupOption(next, `${ROW}:prev`).mainSchemeModularChoices).toBeUndefined();
  });

  it("starts on Random without a recommendation, and offers nothing at another scenario or for another scheme", async () => {
    await load();
    const d = draft();
    expect(value(d)).toBe("Random");
    expect(row(d)?.meta).toBe("Ticking Away · Chosen at random");
    expect(applySetupOption(d, `${ROW}:next`).mainSchemeModularChoices).toEqual({ [SCHEME]: 0 });
    expect(applySetupOption(d, "schemeSets:nope:next")).toBe(d);
    expect(setupOptionRowsOf({ ...d, scenarioId: "rhino" }, new Map()).some((r) => r.id === ROW)).toBe(false);
  });

  it("names a row for a stage of the scheme by that stage's name (#1192)", async () => {
    await load();
    const stageId = "x.sample-scenario.11a";
    setLoadedPacks(
      loadedPacks().map((pack) => ({
        ...pack,
        cards: pack.cards.map((card) =>
          card.id === SCHEME && card.type === "main_scheme"
            ? {
                ...card,
                stages: card.stages.map((stage, i) => ({ ...stage, printedCardId: `x.sample-scenario.1${i}a` })),
              }
            : card,
        ),
        scenarios: (pack.scenarios ?? []).map((one) => ({
          ...one,
          mainSchemeModularSets: [{ mainSchemeCardId: stageId, choices: [["bomb_scare"], ["under_attack"]] }],
        })),
      })) as never,
    );
    const stageRow = setupOptionRowsOf(draft(), new Map()).find((r) => r.id === `schemeSets:${stageId}`);
    expect(stageRow?.name).toBe("Modular set");
    expect(stageRow?.meta).toContain("Last Hour");
  });

  it("has its row name and Random in Spanish", () => {
    useSpanish();
    expect(lt("Modular set")).toBe("Conjunto modular");
    expect(lt("Ticking Away · Your pick")).toBe("Ticking Away · Tu elección");
    expect(lt("Random")).toBe("Al azar");
    // The row's help is translated by the same layer as every Table setup row (Codex review, PR #1204).
    const help =
      "Ticking Away sets one of these modular sets aside with itself at setup and shuffles it into the encounter deck when it is revealed. Masters of Evil is always set aside with it too.";
    expect(lt(help)).not.toBe(help);
    expect(lt(help)).toContain("Ticking Away");
  });
});
