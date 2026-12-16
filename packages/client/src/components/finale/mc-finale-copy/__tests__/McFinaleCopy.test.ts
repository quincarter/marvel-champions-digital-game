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
  expert: null,
  back: "Back to the saga",
};

describe("mc-finale-copy", () => {
  it("says the caption, the headline a word to a line, the stat boxes and every button as a stop", async () => {
    const el = await mount("mc-finale-copy", { model });
    const words = wordsOf(el);
    expect(words).toContain("HYDRA FALLS");
    expect(find(el, "h1")!.textContent).toBe("The\ncampaign\nis\nwon.");
    expect(words).toContain("5/5");
    expect(findAll(el, "[data-stop]").map((node) => node.getAttribute("data-stop"))).toEqual([
      "primary",
      "reread",
      "back",
    ]);
    expect(words).toContain("BACK TO THE SAGA");
  });

  it("leaves Back to the saga out when the big button already goes there (#1521)", async () => {
    const el = await mount("mc-finale-copy", { model: { ...model, back: null } });
    expect(findAll(el, "[data-stop]").map((node) => node.getAttribute("data-stop"))).toEqual(["primary", "reread"]);
  });

  it("puts Expert campaign beside Reread when the big button shows what was unlocked (#1524)", async () => {
    const el = await mount("mc-finale-copy", {
      model: { ...model, primary: { label: "Show what I unlocked ▸", glyph: null }, expert: "Expert campaign ▸" },
    });
    expect(findAll(el, "[data-stop]").map((node) => node.getAttribute("data-stop"))).toEqual([
      "primary",
      "reread",
      "expert",
      "back",
    ]);
    const seen: FinaleEvent[] = [];
    el.addEventListener("mc-finale", (e) => seen.push((e as CustomEvent<FinaleEvent>).detail));
    find(el, "[data-stop='expert']")!.click();
    expect(seen).toEqual([{ type: "expert" }]);
  });

  it("raises one typed event per button and leaves the caption out where the art carries it", async () => {
    const el = await mount("mc-finale-copy", { model: { ...model, caption: null } });
    expect(find(el, ".caption")).toBeNull();
    const seen: FinaleEvent[] = [];
    el.addEventListener("mc-finale", (e) => seen.push((e as CustomEvent<FinaleEvent>).detail));
    for (const stop of ["primary", "reread", "back"]) find(el, `[data-stop='${stop}']`)!.click();
    expect(seen).toEqual([{ type: "primary" }, { type: "reread" }, { type: "back" }]);
  });
});
