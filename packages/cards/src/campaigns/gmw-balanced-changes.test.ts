/** The mod SDK's list of Balanced's optional changes (`PACK_HOUSE_RULE_CHANGES`) matches the toggles the game scripts (#1443). */
import { describe, expect, it } from "vitest";
import { PACK_HOUSE_RULE_CHANGES } from "@mc/content";
import { GMW_BALANCED_TOGGLES } from "./gmw-balanced.js";

describe("Balanced optional changes a mod checklist may name", () => {
  it("are exactly the toggles of the run-start prompt, so the two lists cannot drift", () => {
    expect([...PACK_HOUSE_RULE_CHANGES.balanced].sort()).toEqual(
      GMW_BALANCED_TOGGLES.map((toggle) => toggle.id).sort(),
    );
  });
});
