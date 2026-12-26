// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { find, findAll, mount, stopsOf, wordsOf } from "../../../briefing/test-support.js";
import "../mc-mission-card.js";
import type { McMissionCard } from "../mc-mission-card.js";
import type { MissionCardModel } from "../mc-mission-card.types.js";

afterEach(() => document.body.replaceChildren());

const point = {
  id: "a",
  title: "Catch her ship",
  lead: "A second clock.",
  text: "It counts up.",
  items: ["One card."],
};
const model = (over: Partial<MissionCardModel> = {}): MissionCardModel => ({
  mission: "Nebula",
  heading: "What's different in this mission",
  story: { speaker: "Nebula", text: "Catch me.", meaning: "her ship counts up", note: null, citation: null },
  points: [{ ...point, page: "MC16 p. 14" }],
  open: false,
  labels: { more: "Tell me more", guide: "Mission guide", close: "Play" },
  closeGlyph: null,
  ...over,
});
const show = (over: Partial<MissionCardModel> = {}, props: Record<string, unknown> = {}) =>
  mount<McMissionCard>("mc-mission-card", { model: model(over), ...props });
/** Ends a playing entrance, as any press does. */
const interrupt = () => window.dispatchEvent(new KeyboardEvent("keydown", { code: "Enter" }));

describe("mc-mission-card", () => {
  it("draws nothing without a model", async () => {
    const el = await mount("mc-mission-card", { model: null });
    expect(wordsOf(el)).toBe("");
    expect(el.hasAttribute("entering")).toBe(false);
  });

  it("closed, shows each point's title and lead only", async () => {
    const words = wordsOf(await show({ mission: "closed" }));
    expect(words).toContain("Catch her ship");
    expect(words).toContain("A second clock.");
    expect(words).not.toContain("It counts up.");
    expect(words).not.toContain("One card.");
    expect(words).not.toContain("MC16 p. 14");
  });

  it("open, shows the text, the items as a list and the page instead of the lead", async () => {
    const el = await show({ mission: "open", open: true });
    const words = wordsOf(el);
    expect(words).toContain("It counts up.");
    expect(words).toContain("MC16 p. 14");
    expect(words).not.toContain("A second clock.");
    expect(findAll(el, "ul.items li").map((li) => li.textContent)).toEqual(["One card."]);
  });

  it("has three stops, and no `more` when no point says more than its lead", async () => {
    expect(stopsOf(await show({ mission: "stops" }))).toEqual(["more", "guide", "close"]);
    const flat = { ...point, text: point.lead, items: [] };
    expect(stopsOf(await show({ mission: "flat", points: [flat] }))).toEqual(["guide", "close"]);
  });

  it("raises each press as its own event, which leaves the element", async () => {
    const el = await show({ mission: "events" });
    const heard: string[] = [];
    const listen = (event: HTMLElementEventMap["mc-mission-card"]) => heard.push(event.detail.type);
    document.body.addEventListener("mc-mission-card", listen);
    for (const stop of ["more", "guide", "close"]) find(el, `[data-stop="${stop}"]`)!.click();
    document.body.removeEventListener("mc-mission-card", listen);
    expect(heard).toEqual(["more", "guide", "close"]);
  });

  it("gives a named speaker the speech bubble and the narrator the caption box", async () => {
    const spoken = await show({ mission: "spoken" });
    expect(find(spoken, "mc-briefing-speech-bubble")).not.toBeNull();
    expect(find(spoken, ".caption")).toBeNull();
    expect(wordsOf(spoken)).toContain("Catch me. (her ship counts up)");

    const story = { speaker: null, text: "Deep space.", meaning: null, note: "Count up.", citation: "MC16 p. 9" };
    const told = await show({ mission: "told", story });
    expect(find(told, "mc-briefing-speech-bubble")).toBeNull();
    expect(find(told, ".caption")!.textContent).toBe("Deep space.");
    expect(wordsOf(told)).toContain("Count up. MC16 p. 9");
  });

  it("enters for a new mission only, never when `open` or another field changes", async () => {
    const el = await show({ mission: "first" });
    expect(el.hasAttribute("entering")).toBe(true);
    interrupt();
    expect(el.hasAttribute("entering")).toBe(false);
    el.model = model({ mission: "first", open: true, heading: "Otra" });
    await el.updateComplete;
    expect(el.hasAttribute("entering")).toBe(false);
    el.model = model({ mission: "second" });
    await el.updateComplete;
    expect(el.hasAttribute("entering")).toBe(true);
    interrupt();
    // A panel mounted again for a mission already seen stands still.
    expect((await show({ mission: "first" })).hasAttribute("entering")).toBe(false);
  });

  it("stands still when less motion is asked for", async () => {
    const el = await show({ mission: "still" }, { reducedMotion: true });
    expect(el.hasAttribute("entering")).toBe(false);
  });
});
