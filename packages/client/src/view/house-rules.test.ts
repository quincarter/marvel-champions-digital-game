/** "House rules on by default" and a campaign's house rule picks (the owner, 2026-12-02), as plain data. */
import { describe, expect, test } from "vitest";
import { defaultSettings } from "../settings.js";
import { parseSettingsOverrides, serializeSettingsOverrides } from "../settings-store.js";
import { defaultGuidePrefs } from "../guide/guide-prefs.js";
import { houseRuleDefaultRowInfoOf, nextSettingsAfterHouseRuleDefault, guideRowInfoOf } from "./settings-rows.js";
import { settingsSectionsOf } from "./settings-sections.js";
import { initialSetupDraft, toSessionConfig } from "./setup-draft.js";
import {
  defaultPrintingFor,
  houseRuleNamesOf,
  houseRulesTagOf,
  seedHouseRules,
  toggledDefaultHouseRules,
  toggledHouseRules,
} from "./house-rules.js";

const INSTALLED = [
  { id: "a", name: "Alpha", description: "Adds A." },
  { id: "b", name: "Beta", description: "Adds B." },
];

describe("the setting", () => {
  test("is off to start, and is saved and read back like the other settings", () => {
    expect(defaultSettings().houseRulesDefault).toEqual([]);
    const raw = serializeSettingsOverrides({ houseRulesDefault: ["a", "b"] });
    expect(parseSettingsOverrides(raw).houseRulesDefault).toEqual(["a", "b"]);
    // Untrusted storage: anything that is not a list of ids is dropped.
    expect(parseSettingsOverrides(JSON.stringify({ houseRulesDefault: "a" })).houseRulesDefault).toBeUndefined();
    expect(parseSettingsOverrides(JSON.stringify({ houseRulesDefault: ["a", 3, null] })).houseRulesDefault).toEqual([
      "a",
    ]);
    // A settings file from before the option existed has none.
    expect(parseSettingsOverrides(JSON.stringify({ sound: false })).houseRulesDefault).toBeUndefined();
  });

  test("has one switch row per installed rule (shown in Mod settings), on as the setting says", () => {
    const settings = { houseRulesDefault: ["b", "gone"] };
    const [a, b] = INSTALLED.map((rule) => houseRuleDefaultRowInfoOf(settings, rule));
    expect(a).toMatchObject({ id: "house-rule-default:a", title: "On by default", on: false });
    expect(a?.detail).toContain("Adds A.");
    expect(b).toMatchObject({ id: "house-rule-default:b", on: true });
    // The text says what the switch is at, not what it would do.
    expect(a?.detail).toContain("New games start with it off");
    expect(b?.detail).toContain("Every new game starts with it on");
  });

  test("a press switches one rule on or off, keeps a rule that is not installed right now, and refuses one that never was", () => {
    const base = defaultSettings();
    const on = nextSettingsAfterHouseRuleDefault(base, "a", INSTALLED);
    expect(on.houseRulesDefault).toEqual(["a"]);
    expect(nextSettingsAfterHouseRuleDefault(on, "a", INSTALLED).houseRulesDefault).toEqual([]);
    expect(nextSettingsAfterHouseRuleDefault(base, "never", INSTALLED)).toBe(base);
    const kept = { ...base, houseRulesDefault: ["gone", "a"] };
    expect(nextSettingsAfterHouseRuleDefault(kept, "a", INSTALLED).houseRulesDefault).toEqual(["gone"]);
  });

  test("Settings no longer lists the defaults: they live in each mod's Mod settings block (#1424)", () => {
    const guideRowIds = guideRowInfoOf(defaultGuidePrefs).map((row) => row.id);
    const custom = settingsSectionsOf({ guideRowIds, cardHover: true }).find((s) => s.id === "custom")!.items;
    expect(custom).toEqual(["custom-placement", "custom-unlocked"]);
  });
});

describe("seeding a new game or campaign", () => {
  test("starts with the installed defaults on, each once, in the setting's order", () => {
    expect(seedHouseRules(["b", "a", "b", "gone"], INSTALLED)).toEqual(["b", "a"]);
    expect(seedHouseRules([], INSTALLED)).toEqual([]);
  });

  test("a setup draft carries the seeded rules into its session config, and none when none are on", () => {
    const seeded = initialSetupDraft({ scenarioId: "rhino", seatDeckId: null, seed: 1, houseRules: ["a"] });
    expect(seeded.houseRules).toEqual(["a"]);
    const config = toSessionConfig(seeded, []);
    expect(config.houseRules).toEqual(["a"]);
    const bare = initialSetupDraft({ scenarioId: "rhino", seatDeckId: null, seed: 1, houseRules: [] });
    expect(Object.hasOwn(bare, "houseRules")).toBe(false);
    expect(Object.hasOwn(initialSetupDraft({ scenarioId: "rhino", seatDeckId: null, seed: 1 }), "houseRules")).toBe(
      false,
    );
  });

  test("the player can still switch a seeded rule off for this game", () => {
    expect(toggledHouseRules(["a", "b"], "a", INSTALLED)).toEqual(["b"]);
    expect(toggledHouseRules(["b"], "a", INSTALLED)).toEqual(["b", "a"]);
    expect(toggledHouseRules(["b"], "never", INSTALLED)).toEqual(["b"]);
    expect(toggledHouseRules(["gone"], "gone", INSTALLED)).toEqual([]);
  });

  test("the setting's own toggle keeps an uninstalled rule", () => {
    expect(toggledDefaultHouseRules(["gone"], "a", INSTALLED)).toEqual(["gone", "a"]);
    expect(toggledDefaultHouseRules(["gone", "a"], "gone", INSTALLED)).toEqual(["a"]);
  });
});

describe("naming a run's rules", () => {
  test("uses the run's own pack copies, an id with no copy as itself, and says nothing for none", () => {
    expect(houseRuleNamesOf({ houseRules: ["a", "z"], houseRulePacks: [{ id: "a", name: "Alpha" }] })).toEqual([
      "Alpha",
      "z",
    ]);
    expect(houseRuleNamesOf({})).toEqual([]);
    expect(houseRulesTagOf([])).toBeNull();
    expect(houseRulesTagOf(["Alpha"])).toBe("House rule: Alpha");
    expect(houseRulesTagOf(["Alpha", "Beta"])).toBe("House rules: Alpha, Beta");
  });
});

describe("defaultPrintingFor (issue #1443)", () => {
  const rules = [
    { id: "a", printings: [{ id: "x.a.01001a", identityCardId: "01001a" }] },
    { id: "b", printings: [{ id: "x.b.01001a", identityCardId: "01001a" }] },
    { id: "c" },
  ];
  test("is the first default-on rule's printing of the identity", () => {
    expect(defaultPrintingFor({ id: "01001a" }, ["b", "a"], rules)).toBe("x.b.01001a");
    expect(defaultPrintingFor({ id: "01001a" }, ["c", "a"], rules)).toBe("x.a.01001a");
  });
  test("is nothing without a default-on rule that prints this identity", () => {
    expect(defaultPrintingFor({ id: "01001a" }, [], rules)).toBeUndefined();
    expect(defaultPrintingFor({ id: "02001a" }, ["a", "b"], rules)).toBeUndefined();
    expect(defaultPrintingFor({ id: "01001a" }, ["gone"], rules)).toBeUndefined();
  });
});
