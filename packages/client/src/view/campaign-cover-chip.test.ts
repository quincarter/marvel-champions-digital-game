import { describe, expect, it } from "vitest";

import { chipOf, type CoverModel } from "./campaign-cover-model.js";

const model = (over: Partial<CoverModel>): CoverModel =>
  ({ boxCode: "MC10", balancedTag: null, houseRulesTag: null, ...over }) as CoverModel;

describe("the cover's box chip with house rules (#1135)", () => {
  it("names the locked rules in full, after the Balanced marker when there is one", () => {
    expect(chipOf(model({}))).toBe("MC10 · Campaign box");
    expect(chipOf(model({ houseRulesTag: "House rule: Lost Traits" }))).toBe(
      "MC10 · Campaign box · House rule: Lost Traits",
    );
    expect(chipOf(model({ balancedTag: "Balanced", houseRulesTag: "House rules: A, B" }))).toBe(
      "MC10 · Campaign box · Balanced · House rules: A, B",
    );
  });

  it("names a pack campaign, which has no box code, by the mod pack badge", () => {
    expect(chipOf(model({ boxCode: "" }))).toBe("MOD PACK · Campaign box");
  });
});
