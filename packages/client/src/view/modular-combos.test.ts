import { describe, expect, test } from "vitest";
import { CARDS_BY_ID, POOL_SCENARIOS } from "../content/pool.js";
import {
  effectiveIncludedSetIds,
  hasSetAsideModularChoice,
  includedCountFor,
  setAsideCandidateIdsFor,
  toggleHoodIncludedSet,
} from "./hood-modular-sets.js";
import { houseModularSetIdsOf } from "./house-modular-sets.js";
import {
  cleanModularComboName,
  comboSetNameOf,
  defaultModularComboName,
  loadModularCombo,
  MODULAR_COMBO_NAME_MAX,
  modularComboSetIdsOf,
  parseModularCombos,
  withModularCombo,
  withoutModularCombo,
  type ModularCombo,
} from "./modular-combos.js";
import { withRandomModularSets } from "./modular-random.js";
import { effectiveModularSetIds, modularPickRangeFor, modularSetOptionsFor } from "./modular-sets.js";
import { initialSetupDraft, setModularSetIds } from "./setup-draft.js";

const scenarioOf = (id: string) => POOL_SCENARIOS.find((s) => (s.id as string) === id)!;
const draftFor = (id: string) =>
  initialSetupDraft({ scenarioId: id, seatDeckId: "precon:core-spider-man-justice", seed: 1 });
/** The first `n` sets a table could pick by hand for the scenario. */
const pickable = (id: string, n: number): string[] =>
  modularSetOptionsFor({ ...draftFor(id), modularSetIds: [] }, scenarioOf(id), CARDS_BY_ID)
    .filter((o) => o.kind === "set" && o.disabledReason === null)
    .map((o) => o.id)
    .slice(0, n);

const combo = (name: string, id = name): ModularCombo => ({
  id,
  name,
  setIds: ["a"],
  setNames: ["A"],
  savedAt: 1,
});

describe("the saved list", () => {
  test("reads back what it wrote and drops anything malformed", () => {
    const good = combo("Hydra night");
    const raw = JSON.stringify([good, { id: "x" }, { ...good, id: "y", setIds: [] }, "nope", { ...good, name: " " }]);
    expect(parseModularCombos(raw)).toEqual([good]);
    expect(parseModularCombos("{")).toEqual([]);
    expect(parseModularCombos(null)).toEqual([]);
    expect(parseModularCombos(JSON.stringify([good, { ...good, name: "Copy" }]))).toEqual([good]);
  });

  test("a new save goes first and replaces one under the same name, in any case", () => {
    const list = withModularCombo([combo("Hydra", "1"), combo("Doom", "2")], combo("hydra", "3"));
    expect(list.map((c) => c.id)).toEqual(["3", "2"]);
    expect(withoutModularCombo(list, "3").map((c) => c.id)).toEqual(["2"]);
  });

  test("names are trimmed and cut to fit; the offered name joins the sets", () => {
    expect(cleanModularComboName("  Hydra   night ")).toBe("Hydra night");
    expect(cleanModularComboName("x".repeat(80))).toHaveLength(MODULAR_COMBO_NAME_MAX);
    expect(defaultModularComboName(["Bomb Scare", "Legions of Hydra"])).toBe("Bomb Scare + Legions of Hydra");
    // A name cut short can match another combination's: the offer takes a number instead of replacing it.
    const long = ["Legions of Hydra", "Masters of Evil", "The Doomsday Chair"];
    const first = defaultModularComboName(long);
    expect(first.length).toBeLessThanOrEqual(MODULAR_COMBO_NAME_MAX);
    const second = defaultModularComboName([...long, "Under Attack"], [combo(first)]);
    expect(second.endsWith(" (2)")).toBe(true);
    expect(second.length).toBeLessThanOrEqual(MODULAR_COMBO_NAME_MAX);
    expect(second.slice(0, -4)).toBe(first.slice(0, second.length - 4).trim());
  });
});

describe("a set from a mod pack that is gone", () => {
  const saved: ModularCombo = {
    id: "1",
    name: "Pack night",
    setIds: ["legions_of_hydra", "mephisto-nep-blackheart"],
    setNames: ["Legions of Hydra (old)", "Blackheart"],
    savedAt: 1,
  };

  test("keeps the name it was saved with; a set the game still has takes its name now", () => {
    const now = (id: string) => (id === "legions_of_hydra" ? "Legions of Hydra" : null);
    expect(comboSetNameOf(saved, "mephisto-nep-blackheart", now)).toBe("Blackheart");
    expect(comboSetNameOf(saved, "legions_of_hydra", now)).toBe("Legions of Hydra");
    expect(comboSetNameOf(saved, "unknown", now)).toBe("unknown");
  });

  test("loads the rest and lists it as not available, never as an error", () => {
    const load = loadModularCombo(draftFor("rhino"), scenarioOf("rhino"), CARDS_BY_ID, saved.setIds);
    expect(load.unavailable).toEqual(["mephisto-nep-blackheart"]);
    expect(load.loaded).toEqual(["legions_of_hydra"]);
  });
});

describe("modularComboSetIdsOf", () => {
  test("records the picks in effect, the house-rule sets and the extra sets", () => {
    const scenario = scenarioOf("rhino");
    const draft = draftFor("rhino");
    expect(modularComboSetIdsOf(draft, scenario, false)).toEqual([...scenario.recommendedModularSetIds]);
    const [a, b] = pickable("rhino", 2) as [string, string];
    const withHouse = { ...draft, modularSetIds: [a], houseModularSetIds: [b], extraModularSetIds: ["longshot"] };
    expect(modularComboSetIdsOf(withHouse, scenario, true)).toEqual([a, b, "longshot"]);
    expect(modularComboSetIdsOf(withHouse, scenario, false)).toEqual([a, "longshot"]);
  });
});

describe("loadModularCombo", () => {
  test("loads a combination that fits, for any villain", () => {
    const sets = pickable("four-horsemen", 2);
    const load = loadModularCombo(draftFor("four-horsemen"), scenarioOf("four-horsemen"), CARDS_BY_ID, sets);
    expect(effectiveModularSetIds(load.draft, scenarioOf("four-horsemen"))).toEqual(sets);
    expect(load.loaded).toEqual(sets);
    expect(load.unavailable).toEqual([]);
    expect(load.leftOver).toEqual([]);
    expect(load.counted).toBe(2);
  });

  test("leaves out the scenario's own set and a set no one has, and says so", () => {
    const scenario = scenarioOf("rhino");
    const own = scenario.encounterSetIds[0] as string;
    const [a] = pickable("rhino", 1) as [string];
    const load = loadModularCombo(draftFor("rhino"), scenario, CARDS_BY_ID, [own, "no-such-set", a]);
    expect(load.loaded).toEqual([a]);
    expect(load.unavailable).toEqual([own, "no-such-set"]);
  });

  test("a saved nemesis set (#1559) comes back as the counted pick with its option on, else says why not", () => {
    const scenario = scenarioOf("rhino");
    // Saved from a draft where Random took Iron Man's nemesis set as Rhino's one modular set.
    const saved = modularComboSetIdsOf(setModularSetIds(draftFor("rhino"), ["iron_man_nemesis"]), scenario, false);
    expect(saved).toEqual(["iron_man_nemesis"]);
    const on = (seatedIdentityIds: readonly string[]) => ({ kind: "on" as const, seatedIdentityIds });
    const load = (setIds: readonly string[], nemesis?: Parameters<typeof loadModularCombo>[5], at = scenario) =>
      loadModularCombo(draftFor(at.id as string), at, CARDS_BY_ID, setIds, { allowMore: true }, nemesis);

    const loaded = load(saved, on(["01001a"]));
    expect(effectiveModularSetIds(loaded.draft, scenario)).toEqual(["iron_man_nemesis"]);
    expect(loaded.counted).toBe(1);
    expect(loaded.unavailable).toEqual([]);
    expect(loaded.nemesisRefused).toEqual([]);

    const reason = (nemesis: Parameters<typeof loadModularCombo>[5], setIds = saved, at = scenario) =>
      load(setIds, nemesis, at).nemesisRefused.map((r) => r.reason);
    expect(reason(undefined)).toEqual(["off"]);
    expect(reason({ kind: "room" })).toEqual(["room"]);
    // Iron Man at the table: his own set is never a modular set.
    expect(reason(on(["01029a"]))).toEqual(["seated"]);
    expect(reason(on(["01001a"]), ["black_widow_nemesis"], scenarioOf("taskmaster"))).toEqual(["villain"]);
    expect(
      reason(
        on(["01001a"]),
        saved,
        POOL_SCENARIOS.find((s) => s.modularSetPool !== undefined)!,
      ),
    ).toEqual(["scenario"]);
    const coreOnly = loadModularCombo(
      draftFor("rhino"),
      scenario,
      CARDS_BY_ID,
      ["groot_nemesis"],
      {
        scope: { isCycleOpen: (id: string) => id === "core" },
      },
      on(["01001a"]),
    );
    expect(coreOnly.nemesisRefused).toEqual([{ setId: "groot_nemesis", reason: "locked" }]);

    // Rhino's one place already taken by a set named first: the nemesis set is left over, never added beyond the count.
    const full = load([...pickable("rhino", 1), "iron_man_nemesis"], on(["01001a"]));
    expect(full.nemesisLeftOver).toEqual(["iron_man_nemesis"]);
    expect(full.leftOver).toEqual([]);
    expect(effectiveModularSetIds(full.draft, scenario)).not.toContain("iron_man_nemesis");
  });

  test("a full count takes no more without the house rule, and adds them beyond the count with it", () => {
    const scenario = scenarioOf("rhino");
    const sets = pickable("rhino", 3);
    const strict = loadModularCombo(draftFor("rhino"), scenario, CARDS_BY_ID, sets);
    expect(effectiveModularSetIds(strict.draft, scenario)).toEqual([sets[0]]);
    expect(strict.leftOver).toEqual(sets.slice(1));
    const house = loadModularCombo(draftFor("rhino"), scenario, CARDS_BY_ID, sets, { allowMore: true });
    expect(effectiveModularSetIds(house.draft, scenario)).toEqual([sets[0]]);
    expect(houseModularSetIdsOf(house.draft)).toEqual(sets.slice(1));
    expect(house.counted).toBe(3);
    expect(house.leftOver).toEqual([]);
  });

  test.each(["breakout", "sinister-six"])(
    "%s takes no modular set: it is left out by count, and the house rule adds it",
    (id) => {
      const load = (allowMore: boolean) =>
        loadModularCombo(draftFor(id), scenarioOf(id), CARDS_BY_ID, ["bomb_scare"], { allowMore });
      expect(load(false)).toMatchObject({ leftOver: ["bomb_scare"], unavailable: [], houseAllowed: true });
      expect(houseModularSetIdsOf(load(true).draft)).toEqual(["bomb_scare"]);
    },
  );

  test("a short combination leaves the count short rather than filling it in", () => {
    const scenario = scenarioOf("four-horsemen");
    const [a] = pickable("four-horsemen", 1) as [string];
    const load = loadModularCombo(draftFor("four-horsemen"), scenario, CARDS_BY_ID, [a]);
    expect(effectiveModularSetIds(load.draft, scenario)).toEqual([a]);
    expect(load.counted).toBe(1);
    expect(load.range.min).toBe(2);
  });

  test("replaces the extra sets too", () => {
    const scenario = scenarioOf("rhino");
    const [a] = pickable("rhino", 1) as [string];
    const draft = { ...draftFor("rhino"), extraModularSetIds: ["longshot"] };
    expect(loadModularCombo(draft, scenario, CARDS_BY_ID, [a]).draft.extraModularSetIds).toEqual([]);
  });

  test("Mojo's picks go to its set-aside sets, and the pick never spills past its count", () => {
    const scenario = scenarioOf("mojo");
    const n = modularPickRangeFor(scenario, 1).max;
    const sets = pickable("mojo", n + 1);
    const load = loadModularCombo(draftFor("mojo"), scenario, CARDS_BY_ID, sets);
    expect(load.draft.setAsideModularSetIds).toEqual(sets.slice(0, n));
    expect(load.leftOver).toEqual(sets.slice(n));
    expect(load.houseAllowed).toBe(false);
    expect(load.pooled).toBe(true);
  });

  test("a pooled scenario (Magog) takes the picks and says it is pooled; an empty load leaves it drawing at random", () => {
    const scenario = scenarioOf("magog");
    const [a] = pickable("magog", 1) as [string];
    const load = loadModularCombo(draftFor("magog"), scenario, CARDS_BY_ID, [a]);
    expect(effectiveModularSetIds(load.draft, scenario)).toEqual([a]);
    expect(load.pooled).toBe(true);
    const none = loadModularCombo(draftFor("magog"), scenario, CARDS_BY_ID, ["random", "no-such-set"]);
    expect(none.draft.modularSetIds).toBeNull();
    expect(none.unavailable).toEqual(["random", "no-such-set"]);
  });

  test("a range (Civil War, 3 to 4) stops at its most, even with the house rule on", () => {
    const scenario = scenarioOf("registration-iron-man");
    const sets = pickable("registration-iron-man", 5);
    const load = loadModularCombo(draftFor("registration-iron-man"), scenario, CARDS_BY_ID, sets, { allowMore: true });
    expect(effectiveModularSetIds(load.draft, scenario)).toEqual(sets.slice(0, 4));
    expect(houseModularSetIdsOf(load.draft)).toEqual([]);
    expect(load.leftOver).toEqual(sets.slice(4));
    expect(load.houseAllowed).toBe(false);
  });

  test("a barred pairing and a set from a product not unlocked are left out", () => {
    const zemo = loadModularCombo(draftFor("baron-zemo"), scenarioOf("baron-zemo"), CARDS_BY_ID, [
      "s.h.i.e.l.d._executive_board",
    ]);
    expect(zemo.unavailable).toEqual(["s.h.i.e.l.d._executive_board"]);
    const closed = { scope: { isCycleOpen: () => false } };
    const open = pickable("rhino", 99);
    const shut = new Set(
      modularSetOptionsFor({ ...draftFor("rhino"), modularSetIds: [] }, scenarioOf("rhino"), CARDS_BY_ID, closed)
        .filter((o) => o.kind === "set" && o.disabledReason === null)
        .map((o) => o.id),
    );
    const locked = open.find((id) => !shut.has(id))!;
    expect(locked).toBeDefined();
    const load = loadModularCombo(draftFor("rhino"), scenarioOf("rhino"), CARDS_BY_ID, [locked], closed);
    expect(load.unavailable).toEqual([locked]);
  });

  test("a scenario that takes no modular set still saves and loads an extra set (Longshot)", () => {
    const scenario = POOL_SCENARIOS.find(
      (s) => modularPickRangeFor(s, 1).max === 0 && !s.modularSetPool && !hasSetAsideModularChoice(s),
    )!;
    const id = scenario.id as string;
    const extra = modularSetOptionsFor(draftFor(id), scenario, CARDS_BY_ID).find(
      (o) => o.kind === "extra" && o.disabledReason === null,
    )!;
    expect(extra).toBeDefined();
    const load = loadModularCombo(draftFor(id), scenario, CARDS_BY_ID, ["legions_of_hydra", extra.id]);
    expect(load.draft.extraModularSetIds).toEqual([extra.id]);
    expect(modularComboSetIdsOf(load.draft, scenario, false)).toEqual([extra.id]);
    expect(load.counted).toBe(0);
  });

  test("loading the combination already chosen keeps the Gene Pool threat (Infinites is in the whole time)", () => {
    const rhino = scenarioOf("rhino");
    const draft = { ...setModularSetIds(draftFor("rhino"), ["infinites"]), genePoolThreatPerPlayer: 2 };
    const saved = modularComboSetIdsOf(draft, rhino, false);
    expect(saved).toEqual(["infinites"]);
    const load = loadModularCombo(draft, rhino, CARDS_BY_ID, saved);
    expect(load.loaded).toEqual(["infinites"]);
    expect(load.draft.genePoolThreatPerPlayer).toBe(2);
    // A combination without Infinites still drops the threat, once the selection is complete.
    const other = pickable("rhino", 3).find((id) => id !== "infinites")!;
    expect(loadModularCombo(draft, rhino, CARDS_BY_ID, [other]).draft.genePoolThreatPerPlayer).toBe(0);
  });
});

describe("The Hood's sets", () => {
  const hood = scenarioOf("the-hood");
  const candidates = setAsideCandidateIdsFor(hood);
  const cap = includedCountFor(hood, candidates.length);

  test("the sets it keeps in are saved, and loading them puts the same sets back in", () => {
    expect(cap).toBeGreaterThan(0);
    // Pick the first `cap` candidates (the default keeps the last ones), so the choice differs from the default.
    let draft = draftFor("the-hood");
    for (const id of effectiveIncludedSetIds(draft, hood)) draft = toggleHoodIncludedSet(draft, hood, id);
    for (const id of candidates.slice(0, cap)) draft = toggleHoodIncludedSet(draft, hood, id);
    const chosen = [...effectiveIncludedSetIds(draft, hood)];
    expect(chosen).toEqual(candidates.slice(0, cap));
    const saved = modularComboSetIdsOf(draft, hood, false);
    expect(saved).toEqual(chosen);

    const load = loadModularCombo(draftFor("the-hood"), hood, CARDS_BY_ID, saved);
    expect([...effectiveIncludedSetIds(load.draft, hood)].sort()).toEqual([...chosen].sort());
    expect(load.draft.setAsideModularSetIds).toHaveLength(candidates.length - cap);
    expect(load.loaded).toEqual(chosen);
    expect(load.unavailable).toEqual([]);
    expect(load.leftOver).toEqual([]);
    expect(load.filled).toEqual([]);
    expect(load.counted).toBe(cap);
    expect(load.range).toEqual({ min: cap, max: cap });
  });

  test("more of its sets than it keeps: the first go in, the rest are left over", () => {
    const saved = candidates.slice(0, cap + 1);
    const load = loadModularCombo(draftFor("the-hood"), hood, CARDS_BY_ID, saved);
    expect(load.loaded).toEqual(saved.slice(0, cap));
    expect(load.leftOver).toEqual(saved.slice(cap));
    expect([...effectiveIncludedSetIds(load.draft, hood)].sort()).toEqual(saved.slice(0, cap).sort());
  });

  test("fewer than it keeps: the open places keep the player's own sets, so the game never starts short", () => {
    const before = effectiveIncludedSetIds(draftFor("the-hood"), hood);
    const fresh = candidates.find((id) => !before.includes(id))!;
    const load = loadModularCombo(draftFor("the-hood"), hood, CARDS_BY_ID, [fresh]);
    const after = effectiveIncludedSetIds(load.draft, hood);
    expect(after).toHaveLength(cap);
    expect(after).toContain(fresh);
    expect(load.counted).toBe(cap);
    // The sets kept in besides the saved one are reported, so the notice can name them.
    expect([...load.filled].sort()).toEqual(after.filter((id) => id !== fresh).sort());
    expect(load.filled.every((id) => before.includes(id))).toBe(true);
  });

  test("with fewer of its sets in than it keeps, a load still fills every place", () => {
    let draft = draftFor("the-hood");
    for (const id of effectiveIncludedSetIds(draft, hood)) draft = toggleHoodIncludedSet(draft, hood, id);
    expect(effectiveIncludedSetIds(draft, hood)).toEqual([]);
    const load = loadModularCombo(draft, hood, CARDS_BY_ID, [candidates[0]!]);
    const after = effectiveIncludedSetIds(load.draft, hood);
    expect(after).toHaveLength(cap);
    expect(after).toContain(candidates[0]);
    expect(load.draft.setAsideModularSetIds).toHaveLength(candidates.length - cap);
    expect(load.filled).toHaveLength(cap - 1);
  });

  test("a combination with none of its sets leaves its choice alone, and its sets load on another villain", () => {
    const load = loadModularCombo(draftFor("the-hood"), hood, CARDS_BY_ID, ["legions_of_hydra"]);
    expect(load.draft.setAsideModularSetIds).toBeNull();
    expect(load.loaded).toEqual([]);
    const rhino = loadModularCombo(draftFor("rhino"), scenarioOf("rhino"), CARDS_BY_ID, candidates.slice(0, 1));
    expect(rhino.unavailable.length + rhino.loaded.length).toBe(1);
  });
});

describe("loading a combination after Random extra set (#1559)", () => {
  test("a set Random added that the combination names is the player's, and the next Random keeps it", () => {
    const rhino = scenarioOf("rhino");
    const options = { extraSet: true, allowMore: true } as const;
    // Every chance comes up: Random adds a set beyond the count and an uncounted one.
    const drawn = withRandomModularSets(draftFor("rhino"), rhino, CARDS_BY_ID, () => 0, {}, options);
    const [house] = houseModularSetIdsOf(drawn);
    const [extra] = drawn.extraModularSetIds;
    expect(drawn.randomAddedSetIds).toEqual(expect.arrayContaining([house, extra]));
    const load = loadModularCombo(drawn, rhino, CARDS_BY_ID, [...drawn.modularSetIds!, house!, extra!], {
      allowMore: true,
    });
    expect(houseModularSetIdsOf(load.draft)).toContain(house);
    expect(load.draft.extraModularSetIds).toContain(extra);
    expect(load.draft.randomAddedSetIds).toBeUndefined();
    // No chance comes up: Random adds nothing and keeps both.
    const second = withRandomModularSets(load.draft, rhino, CARDS_BY_ID, () => 0.999, {}, options);
    expect(houseModularSetIdsOf(second)).toContain(house);
    expect(second.extraModularSetIds).toContain(extra);
  });
});
