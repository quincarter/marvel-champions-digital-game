// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import type { WebMomentModel } from "../../../../../view/campaign-moment/moment.types.js";
import { ENTERING_ATTRIBUTE } from "../../../shared/entrance.controller.js";
import { webPoint, type McMomentWeb } from "../McMomentWeb.js";
import "../mc-moment-web.js";

const model: WebMomentModel = {
  kind: "web",
  key: "moment:test:0",
  covers: "reputation",
  reducedMotion: false,
  heading: "The city's web",
  summary: "Your reputation rose from 4 to 9.",
  pictureLabel: "A web over the city: Ghost-Spider swings from reputation 4 to 9, on a track of 25.",
  before: 4,
  after: 9,
  max: 25,
  rewards: [1, 5, 9, 13, 17, 21, 25].map((at) => ({ at, label: String(at) })),
  crossed: [5, 9].map((at) => ({
    at,
    title: `Reputation ${at}`,
    effects: [
      { mark: { label: "Helps you", tone: "help" as const }, text: `gift ${at}` },
      { mark: { label: "Against you", tone: "harm" as const }, text: `debt ${at}` },
    ],
  })),
  note: "4 more reputation reaches the next reward, at 13.",
  why: "Victory points.",
  hero: { cardId: "27001a", name: "Ghost-Spider", face: null },
};

afterEach(() => document.body.replaceChildren());

async function mount(over: Partial<WebMomentModel> = {}): Promise<McMomentWeb> {
  const el = document.createElement("mc-moment-web") as McMomentWeb;
  el.model = { ...model, ...over };
  document.body.append(el);
  await el.updateComplete;
  return el;
}
const all = (el: McMomentWeb, selector: string) => [...el.renderRoot.querySelectorAll<HTMLElement>(selector)];
const words = (el: Element) => el.textContent!.replace(/\s+/g, " ").trim();

describe("mc-moment-web", () => {
  it("draws a node a step, numbers the reward ones and lights those crossed", async () => {
    const el = await mount({ key: "nodes" });
    expect(all(el, ".node")).toHaveLength(25);
    expect(all(el, ".node[data-reward] .number").map(words)).toEqual(["1", "5", "9", "13", "17", "21", "25"]);
    expect(all(el, ".node[data-crossed]").map((node) => node.dataset["step"])).toEqual(["5", "9"]);
    expect(all(el, ".node[data-marked]")).toHaveLength(9);
  });

  it("says it all in words, with the picture as a labelled image and nothing to focus", async () => {
    const el = await mount({ key: "words" });
    expect(words(el.renderRoot.querySelector(".summary")!)).toBe(model.summary);
    expect(el.renderRoot.querySelector('[role="img"]')!.getAttribute("aria-label")).toBe(model.pictureLabel);
    const said = all(el, ".crossed li").map(words);
    expect(said).toHaveLength(2);
    expect(said[0]).toContain("Reputation 5");
    expect(said[0]).toContain("gift 5");
    expect(said[0]).toContain("debt 5");
    expect(words(el.renderRoot.querySelector(".note")!)).toBe(model.note);
    expect(all(el, "button, a, input, [tabindex]")).toHaveLength(0);
  });

  it("swings from the old step to the new, and draws no travel when the number held", async () => {
    const el = await mount({ key: "swing" });
    const style = el.renderRoot.querySelector(".swinger")!.getAttribute("style")!;
    expect(style).toContain(`--from-x:${Math.round(webPoint(4, 25).x * 100) / 100}%`);
    expect(style).toContain(`--to-x:${Math.round(webPoint(9, 25).x * 100) / 100}%`);
    expect(el.renderRoot.querySelector(".travelled")!.getAttribute("data-way")).toBe("up");

    const held = await mount({ key: "held", before: 9, crossed: [] });
    expect(held.renderRoot.querySelector(".travelled")).toBeNull();
    expect(held.renderRoot.querySelector(".was")).toBeNull();
    expect(held.renderRoot.querySelector(".crossed")).toBeNull();
  });

  it("plays its entrance once, ends it on a key, and never starts it with less motion", async () => {
    const el = await mount({ key: "enter" });
    expect(el.hasAttribute(ENTERING_ATTRIBUTE)).toBe(true);
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "Space" }));
    expect(el.hasAttribute(ENTERING_ATTRIBUTE)).toBe(false);
    expect((await mount({ key: "still", reducedMotion: true })).hasAttribute(ENTERING_ATTRIBUTE)).toBe(false);
  });
});
