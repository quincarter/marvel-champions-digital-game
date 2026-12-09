// @vitest-environment happy-dom
import { beforeEach, describe, expect, test, vi } from "vitest";
import { MODULAR_COMBOS_MAX } from "../view/modular-combos.js";
import { deleteModularCombo, saveModularCombo, savedModularCombos } from "./modular-combos.js";

beforeEach(() => localStorage.clear());

describe("saved modular combinations", () => {
  test("saves, replaces one of the same name and deletes", () => {
    expect(saveModularCombo("Hydra", ["a"], ["A"], 1)).toBe("saved");
    expect(saveModularCombo("hydra", ["b"], ["B"], 2)).toBe("saved");
    const list = savedModularCombos();
    expect(list.map((c) => c.setIds)).toEqual([["b"]]);
    expect(deleteModularCombo(list[0]!.id)).toBe(true);
    expect(savedModularCombos()).toEqual([]);
  });

  test("a delete the device cannot write says so and keeps the combination", () => {
    saveModularCombo("Hydra", ["a"], ["A"], 1);
    const id = savedModularCombos()[0]!.id;
    const blocked = vi.spyOn(localStorage, "setItem").mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });
    try {
      expect(deleteModularCombo(id)).toBe(false);
    } finally {
      blocked.mockRestore();
    }
    expect(savedModularCombos().map((c) => c.id)).toEqual([id]);
    expect(deleteModularCombo(id)).toBe(true);
    expect(savedModularCombos()).toEqual([]);
  });

  test("refuses an empty name, and a new name once the list is full rather than forgetting the oldest", () => {
    expect(saveModularCombo("  ", ["a"], ["A"])).toBe("empty");
    for (let i = 0; i < MODULAR_COMBOS_MAX; i++) expect(saveModularCombo(`Combo ${i}`, ["a"], ["A"], i)).toBe("saved");
    expect(saveModularCombo("One more", ["a"], ["A"])).toBe("full");
    expect(savedModularCombos()).toHaveLength(MODULAR_COMBOS_MAX);
    // Replacing one already saved still works when full.
    expect(saveModularCombo("Combo 0", ["b"], ["B"])).toBe("saved");
  });
});
