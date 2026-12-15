import { afterEach, describe, expect, test } from "vitest";
import { POOL_SCENARIOS, CARDS_BY_ID } from "../content/pool.js";
import { setLoadedPacks } from "../packs/pack-registry.js";
import { modularCandidatesFor } from "./modular-candidates.js";
import { randomModularSetIds } from "./modular-random.js";
import { modularSetOptionsFor, withoutHiddenModularSets } from "./modular-sets.js";
import { initialSetupDraft, setModularSetIds } from "./setup-draft.js";

const rhino = POOL_SCENARIOS.find((s) => (s.id as string) === "rhino")!;
const draft = initialSetupDraft({ scenarioId: "rhino", seatDeckId: "precon:core-spider-man-justice", seed: 1 });
const ALL_OPEN = { isCycleOpen: () => true, officialPrintAndPlay: true };

describe("a hidden set (#1443)", () => {
  afterEach(() => setLoadedPacks([]));

  // Any optional (not recommended) candidate stands in for a pack's set: the filter works on ids alone.
  const optional = modularCandidatesFor(rhino, ALL_OPEN).find((c) => !c.recommended && c.disabledReason === undefined)!;
  const hidden = new Map([[optional.id, "somepack"]]);
  const scope = { ...ALL_OPEN, hiddenSets: hidden };

  test("the candidates, the picker tiles and the random draw leave it out", () => {
    const id = [...hidden.keys()][0]!;
    const open = modularCandidatesFor(rhino, ALL_OPEN).map((c) => c.id);
    expect(open).toContain(id);
    expect(modularCandidatesFor(rhino, scope).map((c) => c.id)).not.toContain(id);
    expect(modularSetOptionsFor(draft, rhino, CARDS_BY_ID, { scope }).map((o) => o.id)).not.toContain(id);
    for (let seed = 0; seed < 25; seed++) {
      const picks = randomModularSetIds(draft, rhino, CARDS_BY_ID, () => (seed % 100) / 100, { scope });
      expect(picks).not.toContain(id);
    }
  });

  test("a set the scenario recommends stays", () => {
    const recommended = rhino.recommendedModularSetIds[0] as string;
    const keep = { ...ALL_OPEN, hiddenSets: new Map([[recommended, "somepack"]]) };
    expect(modularCandidatesFor(rhino, keep).map((c) => c.id)).toContain(recommended);
  });

  test("picks that became hidden are dropped from the draft", () => {
    const picked = setModularSetIds(draft, [optional.id, "other"]);
    expect(withoutHiddenModularSets(picked, new Set([optional.id])).modularSetIds).toEqual(["other"]);
    expect(withoutHiddenModularSets(picked, new Set())).toBe(picked);
  });
});
