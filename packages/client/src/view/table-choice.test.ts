import { existsSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defaultSettings } from "../settings.js";
import { TABLE_LAYOUTS } from "../table-layouts/index.js";
import {
  markTableChoiceAnswered,
  notePlainOpen,
  openedPlainly,
  resetTableChoiceForTests,
  settingsAfterTableChoice,
  TABLE_ASKED_KEY,
  tableChoiceDue,
  tableChoiceWords,
} from "./table-choice.js";

function memory(): Pick<Storage, "getItem" | "setItem"> {
  const values = new Map<string, string>();
  return { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => void values.set(key, value) };
}

afterEach(() => {
  resetTableChoiceForTests();
  vi.unstubAllGlobals();
});

describe("when the table is asked", () => {
  it("is due on a device that has not answered, and never after an answer", () => {
    const storage = memory();
    expect(tableChoiceDue(storage)).toBe(true);
    markTableChoiceAnswered(storage);
    expect(storage.getItem(TABLE_ASKED_KEY)).toBe("1");
    expect(tableChoiceDue(storage)).toBe(false);
    // The next launch.
    resetTableChoiceForTests();
    expect(tableChoiceDue(storage)).toBe(false);
  });

  it("is not asked again in a launch whose storage refuses the answer", () => {
    const storage = {
      getItem: () => null,
      setItem: () => {
        throw new Error("full");
      },
    };
    markTableChoiceAnswered(storage);
    expect(tableChoiceDue(storage)).toBe(false);
  });

  it("is not asked where there is one layout", () => {
    expect(tableChoiceDue(memory(), TABLE_LAYOUTS.slice(0, 1))).toBe(false);
  });

  it("is kept from automation unless the address asks for it", () => {
    vi.stubGlobal("navigator", { webdriver: true });
    vi.stubGlobal("location", { search: "" });
    expect(tableChoiceDue(memory())).toBe(false);
    vi.stubGlobal("location", { search: "?tableChoice=ask" });
    expect(tableChoiceDue(memory())).toBe(true);
  });

  it("waits for a plain open", () => {
    expect(openedPlainly()).toBe(false);
    notePlainOpen();
    expect(openedPlainly()).toBe(true);
  });
});

describe("the answer", () => {
  const settings = defaultSettings();

  it("leaves a device that keeps its table as it was", () => {
    expect(settingsAfterTableChoice(settings, TABLE_LAYOUTS[0]!.id)).toBe(settings);
  });

  it("keeps another layout as the setting", () => {
    const other = TABLE_LAYOUTS[1]!.id;
    expect(settingsAfterTableChoice(settings, other).tableLayout).toBe(other);
  });
});

describe("what the step says", () => {
  it("names the list's first layout in its message, in either language", () => {
    for (const language of ["en", "es"] as const)
      expect(tableChoiceWords(language).message).toContain(TABLE_LAYOUTS[0]!.name[language]);
  });

  it("has a sentence and both pictures for every layout that ships", () => {
    for (const { id, about, pictures } of TABLE_LAYOUTS) {
      expect(about.en, id).not.toBe("");
      expect(about.es, id).not.toBe("");
      for (const name of ["wide", "tall"]) {
        const file = fileURLToPath(new URL(`../table-layouts/${id}/preview-${name}.webp`, import.meta.url));
        expect(existsSync(file) && statSync(file).size > 10_000, file).toBe(true);
        expect(pictures?.[name as "wide" | "tall"], id).toContain(`preview-${name}`);
      }
    }
  });
});
