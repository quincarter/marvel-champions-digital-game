// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { findAll, mount, wordsOf } from "../../test-support.js";
import type { FinaleGridModel } from "../../finale.types.js";
import "../mc-finale-grid.js";

afterEach(() => document.body.replaceChildren());

const panel = (key: string, line: string) => ({ key, picture: null, line, speaker: "", focusY: 0.2 });

const model: FinaleGridModel = {
  villain: { ...panel("villain", "You cannot stop us."), sfx: "Crash" },
  heroes: [panel("1", "We did."), panel("2", "Told you.")],
};

describe("mc-finale-grid", () => {
  it("draws the villain's line and sound effect and one panel with a line for each hero", async () => {
    const el = await mount("mc-finale-grid", { model });
    const words = wordsOf(el);
    expect(words).toContain("You cannot stop us.");
    expect(words).toContain("CRASH");
    expect(findAll(el, ".hero")).toHaveLength(2);
    expect(words).toContain("Told you.");
  });

  it("stacks however many seats there are, and leaves a panel's bubble out when it has no line", async () => {
    const el = await mount("mc-finale-grid", {
      model: {
        villain: { ...model.villain, line: "", sfx: "" },
        heroes: [panel("1", ""), panel("2", ""), panel("3", "")],
      },
    });
    expect(findAll(el, ".hero")).toHaveLength(3);
    expect(findAll(el, "mc-briefing-speech-bubble")).toHaveLength(0);
  });
});
