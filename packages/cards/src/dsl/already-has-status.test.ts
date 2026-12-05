/**
 * Issue #1224: `on.wouldGainStatus(…, { alreadyHas: true })` (`EventPattern.alreadyHasStatus`) is read on a
 * `statusBeingGiven` pattern's own fields only, so the validator refuses it anywhere else.
 */

import { describe, expect, it } from "vitest";
import { forcedInterrupt, on } from "./abilities.js";
import { addCounters } from "./effects.js";
import { validateDefinition } from "./validate.js";
import { self } from "./values.js";

const MESSAGE = /alreadyHasStatus needs on statusBeingGiven, at the top level/;
const bump = addCounters("allPurpose", 1, self);

describe("alreadyHasStatus (#1224)", () => {
  it("validates on a statusBeingGiven pattern", () => {
    expect(
      validateDefinition(forcedInterrupt(on.wouldGainStatus("self", "tough", { alreadyHas: true }), bump)),
    ).toEqual([]);
  });

  it("is refused on another event kind, beside another kind, or inside an anyOf alternative", () => {
    const misplaced = [
      { on: "dealDamage", selfIs: "target", alreadyHasStatus: true },
      { on: ["statusBeingGiven", "dealDamage"], selfIs: "target", alreadyHasStatus: true },
      {
        on: ["statusBeingGiven", "dealDamage"],
        anyOf: [
          { on: "statusBeingGiven", selfIs: "target", alreadyHasStatus: true },
          { on: "dealDamage", selfIs: "target" },
        ],
      },
    ] as const;
    for (const pattern of misplaced)
      expect(validateDefinition(forcedInterrupt(pattern as never, bump)).join("\n")).toMatch(MESSAGE);
  });
});
