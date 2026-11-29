// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { find, findAll, mount, wordsOf } from "../../test-support.js";
import type { FinaleCopyModel, FinaleEvent } from "../../finale.types.js";
import "../mc-finale-copy.js";

afterEach(() => document.body.replaceChildren());

const model: FinaleCopyModel = {
  caption: "Hydra falls",
  headline: "The campaign is won.",
  stats: [
    { label: "Issues", value: "5/5" },
    { label: "Units", value: "12" },
  ],
  primary: { label: "Expert campaign unlocked ▸", glyph: null },
  reread: "Reread the run",
};

describe("mc-finale-copy", () => {
  it("says the caption, the headline a word to a line, the stat boxes and both buttons as stops", async () => {
    const el = await mount("mc-finale-copy", { model });
    const words = wordsOf(el);
    expect(words).toContain("HYDRA FALLS");
    expect(find(el, "h1")!.textContent).toBe("The\ncampaign\nis\nwon.");
    expect(words).toContain("5/5");
    expect(findAll(el, "[data-stop]").map((node) => node.getAttribute("data-stop"))).toEqual(["primary", "reread"]);
  });

  it("raises one typed event per button and leaves the caption out where the art carries it", async () => {
    const el = await mount("mc-finale-copy", { model: { ...model, caption: null } });
    expect(find(el, ".caption")).toBeNull();
    const seen: FinaleEvent[] = [];
    el.addEventListener("mc-finale", (e) => seen.push((e as CustomEvent<FinaleEvent>).detail));
    for (const stop of ["primary", "reread"]) find(el, `[data-stop='${stop}']`)!.click();
    expect(seen).toEqual([{ type: "primary" }, { type: "reread" }]);
  });
});
