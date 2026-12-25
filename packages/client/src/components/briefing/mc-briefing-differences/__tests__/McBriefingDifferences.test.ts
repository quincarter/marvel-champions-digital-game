// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { find, findAll, mount, wordsOf } from "../../test-support.js";
import type { McBriefingDifferences } from "../McBriefingDifferences.js";
import "../mc-briefing-differences.js";

afterEach(() => document.body.replaceChildren());

const model = {
  key: "nebula",
  points: [
    { id: "a", title: "Catch her ship", text: "It counts up.", page: "MC16 p. 14" },
    { id: "b", title: "The Stone", text: "It moves.", page: "MC16 p. 14" },
  ],
  startOpen: false,
  guide: true,
};
const press = async (el: Element & { updateComplete?: Promise<unknown> }, stop: string) => {
  find(el, `[data-stop="${stop}"]`)!.click();
  await el.updateComplete;
};

describe("what's different in this mission", () => {
  it("closed, shows each headline under a heading and none of the words", async () => {
    const el = await mount("mc-briefing-differences", { model });
    expect(findAll(el, "h2")).toHaveLength(1);
    expect(findAll(el, "h3").map((h) => h.textContent)).toEqual(["Catch her ship", "The Stone"]);
    expect(wordsOf(el)).not.toContain("It counts up.");
  });

  it("opens and closes, and starts over on the next issue", async () => {
    const el = await mount<McBriefingDifferences>("mc-briefing-differences", { model });
    await press(el, "differences-more");
    expect(wordsOf(el)).toContain("It counts up.");
    expect(wordsOf(el)).toContain("MC16 p. 14");
    el.model = { ...model };
    await el.updateComplete;
    expect(wordsOf(el)).toContain("It counts up.");
    el.model = { ...model, key: "ronan-the-accuser" };
    await el.updateComplete;
    expect(wordsOf(el)).not.toContain("It counts up.");
  });

  it("asks for the guide's section", async () => {
    const el = await mount("mc-briefing-differences", { model });
    const heard: unknown[] = [];
    el.addEventListener("mc-briefing", (event) => heard.push((event as CustomEvent).detail));
    await press(el, "differences-guide");
    expect(heard).toEqual([{ type: "mission-guide", section: "differences" }]);
  });

  it("draws nothing with no point", async () => {
    const el = await mount("mc-briefing-differences", { model: { ...model, points: [] } });
    expect(el.shadowRoot!.querySelector("h2")).toBeNull();
    expect(wordsOf(el).trim()).toBe("");
  });
});
