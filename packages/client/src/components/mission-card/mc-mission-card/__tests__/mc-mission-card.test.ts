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
  text: "It counts up.",
  items: ["One card."],
};
const model = (over: Partial<MissionCardModel> = {}): MissionCardModel => ({
  id: "nebula",
  mission: "Nebula",
  heading: "What's different in this mission",
  story: { speaker: "Nebula", text: "Catch me.", meaning: "her ship counts up", note: null, citation: null },
  points: [{ ...point, page: "MC16 p. 14" }],
  labels: { guide: "Mission guide", close: "Play" },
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

  it("shows each point in full: its text, its items as a list and its page", async () => {
    const el = await show({ id: "full" });
    const words = wordsOf(el);
    expect(words).toContain("Catch her ship");
    expect(words).toContain("It counts up.");
    expect(words).toContain("MC16 p. 14");
    expect(findAll(el, "ul.items li").map((li) => li.textContent)).toEqual(["One card."]);
    expect(stopsOf(el)).toEqual(["guide", "close"]);
  });

  it("raises each press as its own event, which leaves the element", async () => {
    const el = await show({ id: "events" });
    const heard: string[] = [];
    const listen = (event: HTMLElementEventMap["mc-mission-card"]) => heard.push(event.detail.type);
    document.body.addEventListener("mc-mission-card", listen);
    for (const stop of ["guide", "close"]) find(el, `[data-stop="${stop}"]`)!.click();
    document.body.removeEventListener("mc-mission-card", listen);
    expect(heard).toEqual(["guide", "close"]);
  });

  it("gives a named speaker the speech bubble and the narrator the caption box", async () => {
    const spoken = await show({ id: "spoken" });
    expect(find(spoken, "mc-briefing-speech-bubble")).not.toBeNull();
    expect(find(spoken, ".caption")).toBeNull();
    expect(wordsOf(spoken)).toContain("Catch me. (her ship counts up)");

    const story = { speaker: null, text: "Deep space.", meaning: null, note: "Count up.", citation: "MC16 p. 9" };
    const told = await show({ id: "told", story });
    expect(find(told, "mc-briefing-speech-bubble")).toBeNull();
    expect(find(told, ".caption")!.textContent).toBe("Deep space.");
    expect(wordsOf(told)).toContain("Count up. MC16 p. 9");
  });

  it("enters for a new mission only, never when another field changes", async () => {
    const el = await show({ id: "first" });
    expect(el.hasAttribute("entering")).toBe(true);
    interrupt();
    expect(el.hasAttribute("entering")).toBe(false);
    el.model = model({ id: "first", mission: "Otra", heading: "Otra" });
    await el.updateComplete;
    expect(el.hasAttribute("entering")).toBe(false);
    el.model = model({ id: "second" });
    await el.updateComplete;
    expect(el.hasAttribute("entering")).toBe(true);
    interrupt();
    // A panel mounted again for a mission already seen stands still.
    expect((await show({ id: "first" })).hasAttribute("entering")).toBe(false);
  });

  it("stands still when less motion is asked for", async () => {
    const el = await show({ id: "still" }, { reducedMotion: true });
    expect(el.hasAttribute("entering")).toBe(false);
  });
  it("on the sheet says the issue before the mission and pictures the cards in play", async () => {
    const face = { kind: "front" } as const;
    const cards = [{ cardId: "32090", name: "Zero Tolerance", picture: { src: null }, wide: true, face }];
    const plain = await show({ id: "plain", issue: "Issue #2", cards });
    expect(find(plain, "[data-card-id]")).toBeNull();
    expect(find(plain, ".mission")!.textContent!.trim()).toBe("Nebula");

    const sheet = await show({ id: "sheet", issue: "Issue #2", cards }, { look: "sheet" });
    expect(find(sheet, ".mission")!.textContent!.trim()).toBe("Issue #2, Nebula");
    expect(findAll(sheet, "[data-card-id]").map((card) => card.getAttribute("aria-label"))).toEqual(["Zero Tolerance"]);
    // Each is a stop the focus ring walks, printed the way it lies.
    const thumb = find(sheet, "mc-briefing-card-thumb") as unknown as { stop: string; shape: string };
    expect([thumb.stop, thumb.shape]).toEqual(["card:32090", "landscape"]);
  });
});
