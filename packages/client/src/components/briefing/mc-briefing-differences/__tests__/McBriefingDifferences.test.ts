// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { find, findAll, mount, wordsOf } from "../../test-support.js";
import { McBriefingDifferences } from "../McBriefingDifferences.js";
import "../mc-briefing-differences.js";

afterEach(() => {
  document.body.replaceChildren();
  McBriefingDifferences.seen.clear();
});

const model = {
  key: "nebula",
  points: [
    { id: "a", title: "Catch her ship", lead: "It counts up.", text: "It counts up.", items: [], page: "MC16 p. 14" },
    {
      id: "b",
      title: "The Stone",
      lead: "It moves.",
      text: "It moves.",
      items: ["One card.", "Another card."],
      page: "MC16 p. 14",
    },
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

  it("opens and closes on a press, saying which it is, with add-ons as a list", async () => {
    const el = await mount<McBriefingDifferences>("mc-briefing-differences", { model });
    const expanded = () =>
      find(el, '[data-stop="differences-more"]')!.shadowRoot!.querySelector("button")!.getAttribute("aria-expanded");
    expect(expanded()).toBe("false");
    await press(el, "differences-more");
    expect(expanded()).toBe("true");
    expect(wordsOf(el)).toContain("It counts up.");
    expect(wordsOf(el)).toContain("MC16 p. 14");
    expect(findAll(el, "ul.items li").map((li) => li.textContent)).toEqual(["One card.", "Another card."]);
  });

  it("never opens or closes by itself once seen, and the next issue starts its own way", async () => {
    const el = await mount<McBriefingDifferences>("mc-briefing-differences", { model });
    el.model = { ...model, startOpen: true };
    await el.updateComplete;
    expect(wordsOf(el)).not.toContain("It counts up.");
    // Back on the Briefing later, in a new element.
    const again = await mount("mc-briefing-differences", { model: { ...model, startOpen: true } });
    expect(wordsOf(again)).not.toContain("It counts up.");
    const next = await mount("mc-briefing-differences", { model: { ...model, key: "next", startOpen: true } });
    expect(wordsOf(next)).toContain("It counts up.");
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
