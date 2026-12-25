// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { findAll, mount, recap, wordsOf } from "../../test-support.js";
import "../mc-aftermath-recap.js";

afterEach(() => document.body.replaceChildren());

describe("mc-aftermath-recap", () => {
  it("says what was logged, which way it counts, what it changes later and why, once per instruction", async () => {
    const el = await mount("mc-aftermath-recap", { model: recap });
    const boxes = findAll(el, ".group").map((box) => wordsOf(box));
    expect(boxes).toHaveLength(2);
    for (const said of ["units → Groot", "units → Rocket", "Helps you", "Spend them at the Market."])
      expect(boxes[0]).toContain(said);
    expect(boxes[0]!.split("Record units for each player.")).toHaveLength(2);
    expect(boxes[0]).toContain("MC16 p. 8");
    expect(boxes[1]).toContain("Against you");
  });

  it("counts a number up over the real one, and leaves a line that opens with a word as text", async () => {
    const el = await mount("mc-aftermath-recap", { model: recap });
    expect(findAll(el, "mc-count-up").map((count) => count.getAttribute("value"))).toEqual(["3", "2"]);
  });
});
