// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { findAll, mount, wordsOf } from "../../test-support.js";
import type { RosterPairModel } from "../../roster.types.js";
import "../mc-roster-pairs.js";

afterEach(() => document.body.replaceChildren());

const pair: RosterPairModel = {
  key: "colossus-shadowcat",
  caption: "Team-Up: Colossus and Shadowcat",
  seats: [1, 3],
  reach: [true, false],
  picture: null,
};

describe("mc-roster-pairs", () => {
  it("says each pair in words, with a stem only for a partner the strip can reach", async () => {
    const el = await mount("mc-roster-pairs", { pairs: [pair], columns: 2 });
    expect(wordsOf(el)).toBe("TEAM-UP: COLOSSUS AND SHADOWCAT");
    expect(findAll(el, ".stem")).toHaveLength(1);
    expect(findAll(el, ".row")).toHaveLength(1);
  });

  it("draws nothing for no pairs", async () => {
    const el = await mount("mc-roster-pairs");
    expect(findAll(el, ".row")).toHaveLength(0);
  });
});
