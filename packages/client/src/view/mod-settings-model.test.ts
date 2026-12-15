import { describe, expect, it } from "vitest";
import type { PackSetting } from "@mc/content";
import { CATALOGS } from "../i18n/translate.js";
import { modSettingsRowsOf, modPackSettingsRowsOf, packsWithSettings } from "./mod-settings-model.js";

const settings: readonly PackSetting[] = [
  {
    id: "hard-mode",
    kind: "toggle",
    default: false,
    label: { en: "Hard mode", es: "Modo difícil" },
    detail: "More threat.",
  },
  {
    id: "art",
    kind: "choice",
    default: "classic",
    label: "Art",
    options: [
      { value: "classic", label: { en: "Classic", es: "Clásico" } },
      { value: "dark", label: "Dark" },
    ],
  },
];
const withSettings = { id: "moon", name: "Moon Knight", settings };
const without = { id: "plain", name: "Plain" };

describe("mod settings model", () => {
  it("lists only the packs that declare settings", () => {
    expect(packsWithSettings([without, withSettings, { id: "e", name: "E", settings: [] }])).toEqual([withSettings]);
    expect(modSettingsRowsOf([without], () => undefined, "en")).toEqual([]);
  });

  it("makes a heading, a switch and a choice with defaults, stops and actions", () => {
    const rows = modSettingsRowsOf([without, withSettings], () => undefined, "en");
    expect(rows.map((row) => row.kind)).toEqual(["heading", "switch", "choice"]);
    expect(rows[0]).toMatchObject({ text: "Moon Knight" });
    expect(rows[1]).toMatchObject({
      kind: "switch",
      stop: "mod:moon:hard-mode",
      title: "Hard mode",
      detail: "More threat.",
      on: false,
      action: { type: "mod-setting", pack: "moon", setting: "hard-mode", value: true },
    });
    const choice = rows[2]!;
    if (choice.kind !== "choice") throw new Error("choice");
    expect(choice.options.map((option) => [option.stop, option.label, option.selected])).toEqual([
      ["mod:moon:art:classic", "Classic", true],
      ["mod:moon:art:dark", "Dark", false],
    ]);
    expect(choice.options[1]!.action).toEqual({ type: "mod-setting", pack: "moon", setting: "art", value: "dark" });
  });

  it("shows saved values, drops invalid ones, and words the labels in the app's language", () => {
    const rows = modSettingsRowsOf([withSettings], () => ({ "hard-mode": true, art: "neon" }), "es");
    expect(rows[1]).toMatchObject({ title: "Modo difícil", on: true, action: { value: false } });
    const choice = rows[2]!;
    if (choice.kind !== "choice") throw new Error("choice");
    expect(choice.options.map((option) => [option.label, option.selected])).toEqual([
      ["Clásico", true],
      ["Dark", false],
    ]);
  });

  it("gives a house-rule pack a block with its on-by-default switch first, with or without other settings (#1424)", () => {
    const rules = [
      { id: "lost", name: "Lost Traits", description: "Adds traits." },
      { id: "moon", name: "Moon Knight" },
    ];
    const packs = [{ id: "lost", name: "Lost Traits" }, without, withSettings];
    expect(packsWithSettings(packs, { rules, defaults: [] }).map((pack) => pack.id)).toEqual(["lost", "moon"]);
    const rows = modSettingsRowsOf(packs, () => undefined, "en", { rules, defaults: ["lost"] });
    expect(rows.map((row) => row.kind)).toEqual(["heading", "switch", "heading", "switch", "switch", "choice"]);
    expect(rows[1]).toMatchObject({
      stop: "mod:lost::house-rule-default",
      title: "On by default",
      on: true,
      state: "ON",
      action: { type: "mod-setting", pack: "lost", setting: ":house-rule-default", value: false },
    });
    expect(rows[1]).toMatchObject({ detail: expect.stringContaining("Adds traits.") });
    expect(rows[3]).toMatchObject({
      stop: "mod:moon::house-rule-default",
      on: false,
      action: { value: true },
    });
    expect(rows[4]).toMatchObject({ stop: "mod:moon:hard-mode" });
  });

  it("a house rule that declares a setting named house-rule-default has both rows, with their own ids and stops", () => {
    const declared: PackSetting = { id: "house-rule-default", kind: "toggle", default: true, label: "Mine" };
    const pack = { id: "lost", name: "Lost Traits", settings: [declared] };
    const rows = modSettingsRowsOf([pack], () => undefined, "en", {
      rules: [{ id: "lost", name: "Lost Traits" }],
      defaults: [],
    });
    expect(rows.map((row) => row.kind)).toEqual(["heading", "switch", "switch"]);
    expect(rows[1]).toMatchObject({ stop: "mod:lost::house-rule-default", action: { setting: ":house-rule-default" } });
    expect(rows[2]).toMatchObject({
      stop: "mod:lost:house-rule-default",
      title: "Mine",
      action: { setting: "house-rule-default" },
    });
    expect(rows[1]!.id).not.toBe(rows[2]!.id);
  });

  it("one pack's block comes without its heading, the same rows the tab draws, and is null for a pack with none", () => {
    const tab = modSettingsRowsOf([without, withSettings], () => undefined, "en");
    const block = modPackSettingsRowsOf("moon", [without, withSettings], () => undefined, "en");
    expect(block).toEqual({ name: "Moon Knight", rows: tab.slice(1) });
    expect(modPackSettingsRowsOf("plain", [without, withSettings], () => undefined, "en")).toBeNull();
  });

  describe("a checklist row (#1443)", () => {
    const heroes: PackSetting = {
      id: "heroes",
      kind: "checklist",
      label: { en: "Heroes", es: "Héroes" },
      detail: "Which heroes.",
      options: [
        { value: "spider-man", label: "Spider-Man" },
        { value: "hulk", label: { en: "Hulk", es: "Hulk" }, default: false },
      ],
      effect: { kind: "houseRuleScope" },
    };
    const pack = { id: "lost", name: "Lost Traits", settings: [heroes] };

    it("is an All on / All off strip, then one switch per option, each pressing the whole new record", () => {
      const rows = modSettingsRowsOf([pack], () => undefined, "en");
      expect(rows.map((row) => row.kind)).toEqual(["heading", "choice", "switch", "switch"]);
      expect(rows[1]).toMatchObject({ heading: "Heroes", detail: "Which heroes." });
      const [allOn, allOff] = (rows[1] as Extract<(typeof rows)[number], { kind: "choice" }>).options;
      expect(allOn).toMatchObject({ stop: "mod:lost:heroes:all-on", label: "All on", selected: false });
      expect(allOn!.action).toEqual({
        type: "mod-setting",
        pack: "lost",
        setting: "heroes",
        value: { "spider-man": true, hulk: true },
      });
      expect(allOff!.action).toMatchObject({ value: { "spider-man": false, hulk: false } });
      expect(rows[2]).toMatchObject({ stop: "mod:lost:heroes:opt:spider-man", title: "Spider-Man", on: true });
      expect(rows[2]).toMatchObject({ action: { value: { "spider-man": false, hulk: false } } });
      expect(rows[3]).toMatchObject({
        title: "Hulk",
        on: false,
        action: { value: { "spider-man": true, hulk: true } },
      });
      expect(new Set(rows.map((row) => row.id)).size).toBe(rows.length);
    });

    it("keeps an option named all-on or all out of the strip's ids and stops", () => {
      const odd: PackSetting = {
        ...(heroes as Extract<PackSetting, { kind: "checklist" }>),
        options: [
          { value: "all", label: "All" },
          { value: "all-on", label: "All on" },
        ],
      };
      const rows = modSettingsRowsOf([{ id: "lost", name: "L", settings: [odd] }], () => undefined, "en");
      const stops = rows.flatMap((row) =>
        row.kind === "switch" ? [row.stop] : row.kind === "choice" ? row.options.map((option) => option.stop) : [],
      );
      expect(new Set(stops).size).toBe(stops.length);
      expect(new Set(rows.map((row) => row.id)).size).toBe(rows.length);
    });

    it("shows the saved record, marks the strip's All on / All off when every option matches, and speaks Spanish", () => {
      const on = modSettingsRowsOf([pack], () => ({ heroes: { hulk: true } }), "es");
      const [allOn, allOff] = (on[1] as Extract<(typeof on)[number], { kind: "choice" }>).options;
      expect(allOn).toMatchObject({ selected: true });
      expect(CATALOGS.es["modSettings.allOn"]).toBe("Activar todo");
      expect(CATALOGS.es["modSettings.allOff"]).toBe("Desactivar todo");
      expect(allOff).toMatchObject({ selected: false });
      expect(on[1]).toMatchObject({ heading: "Héroes" });
      const off = modSettingsRowsOf([pack], () => ({ heroes: { "spider-man": false } }), "en");
      expect((off[1] as Extract<(typeof off)[number], { kind: "choice" }>).options[1]).toMatchObject({
        selected: true,
      });
    });
  });
});
