import { describe, expect, test } from "vitest";
import type { ModularComboLoad, NemesisComboReason } from "../../view/modular-combos.js";
import type { SetupDraft } from "../../view/setup-draft.js";
import { comboLoadNotice } from "./combo-notice.js";

const load = (over: Partial<ModularComboLoad>): ModularComboLoad => ({
  draft: {} as SetupDraft,
  loaded: [],
  unavailable: [],
  nemesisRefused: [],
  nemesisLeftOver: [],
  leftOver: [],
  filled: [],
  counted: 1,
  range: { min: 1, max: 1 },
  houseAllowed: true,
  pooled: false,
  ...over,
});
const name = (id: string) => id.toUpperCase();

describe("comboLoadNotice", () => {
  test("a combination that fits says only that it loaded", () => {
    expect(comboLoadNotice("Hydra", load({}), name)).toBe("Loaded “Hydra”.");
  });

  test("names what this scenario cannot use and what the full count left out, with the house rule where it helps", () => {
    const text = comboLoadNotice("Hydra", load({ unavailable: ["rhino"], leftOver: ["moe"] }), name);
    expect(text).toContain("Not available for this scenario: RHINO.");
    expect(text).toContain("Left out, since this scenario takes 1: MOE.");
    expect(text).toContain("Allow extra modular sets");
    const noHouse = comboLoadNotice("Hydra", load({ leftOver: ["moe"], houseAllowed: false }), name);
    expect(noHouse).not.toContain("Allow extra modular sets");
  });

  test("a saved nemesis set the table cannot take says why, one line for each reason (#1559)", () => {
    const say = (reason: NemesisComboReason) =>
      comboLoadNotice("N", load({ nemesisRefused: [{ setId: "iron", reason }], counted: 0 }), name);
    expect(say("off")).toContain("Nemesis sets as modular sets house option");
    expect(say("room")).toContain("online room");
    expect(say("scenario")).toContain("This scenario takes no nemesis set");
    expect(say("seated")).toContain("hero at the table");
    expect(say("villain")).toContain("this scenario's villain");
    expect(say("locked")).toContain("not unlocked");
    expect(say("notNemesis")).toContain("Not available for this scenario: IRON.");
    for (const reason of ["room", "scenario", "seated", "villain", "locked"] as const)
      expect(say(reason), reason).not.toContain("house option");
    const two = comboLoadNotice(
      "N",
      load({
        nemesisRefused: [
          { setId: "a", reason: "seated" },
          { setId: "b", reason: "seated" },
        ],
        counted: 0,
      }),
      name,
    );
    expect(two).toContain("A, B");
  });

  test("a saved nemesis set left out by a full count gets no Allow extra modular sets hint (#1559)", () => {
    const text = comboLoadNotice("N", load({ nemesisLeftOver: ["iron"] }), name);
    expect(text).toContain("IRON");
    expect(text).toContain("nemesis set only takes one of those places");
    expect(text).not.toContain("Allow extra modular sets");
  });

  test("The Hood loaded with fewer of its sets names the ones kept in to fill its count", () => {
    const text = comboLoadNotice(
      "Hood",
      load({ loaded: ["a"], filled: ["b"], counted: 2, range: { min: 2, max: 2 } }),
      name,
    );
    expect(text).toBe("Loaded “Hood”. Also kept in, since this scenario takes 2: B.");
  });

  test("short of the count: pick more, or, in a pooled scenario, the sets come at random", () => {
    expect(comboLoadNotice("H", load({ counted: 1, range: { min: 3, max: 3 } }), name)).toContain(
      "Pick 2 more modular sets to deal it out.",
    );
    expect(comboLoadNotice("H", load({ counted: 0, range: { min: 1, max: 1 }, pooled: true }), name)).toContain(
      "drawn at random",
    );
  });

  test("past the count under the house rule says by how many", () => {
    expect(comboLoadNotice("H", load({ counted: 3, range: { min: 1, max: 1 } }), name)).toContain(
      "That's 2 sets more than the 1 this scenario recommends",
    );
  });
});
