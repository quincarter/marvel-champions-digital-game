import { describe, expect, it } from "vitest";
import type { EncounterSet } from "./sets.js";
import { validateEncounterSet } from "./validation.js";

describe("EncounterSet.scenarioBound (#1220)", () => {
  const base = { id: "x-bound", name: "Bound", packCodes: ["x"] } as unknown as EncounterSet;
  const errorsOf = (extra: object): string[] => [...validateEncounterSet({ ...base, ...extra } as EncounterSet).errors];

  it("accepts true and refuses false", () => {
    expect(errorsOf({ scenarioBound: true })).toEqual([]);
    expect(errorsOf({ scenarioBound: false })).toEqual([
      "encounter set x-bound scenarioBound must be true when present",
    ]);
  });

  it("refuses combining it with a nemesis, classification or extra set", () => {
    const message =
      "encounter set x-bound is scenarioBound, so it cannot also be an extra, Standard/Expert or nemesis set";
    for (const extra of [{ nemesisOfIdentityId: "x.01" }, { classification: "standard" }, { extraModular: true }])
      expect(errorsOf({ scenarioBound: true, ...extra })).toEqual([message]);
  });
});
