// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import type { FrontPageMomentModel } from "../../../../../view/campaign-moment/moment.types.js";
import { ENTERING_ATTRIBUTE } from "../../../shared/entrance.controller.js";
import type { McMomentFrontPage } from "../McMomentFrontPage.js";
import "../mc-moment-front-page.js";

const model: FrontPageMomentModel = {
  kind: "front-page",
  key: "moment:front:0",
  covers: "completed.the-getaway",
  reducedMotion: false,
  heading: "The front page",
  masthead: "Daily Bugle",
  edition: "Game 2 of your run",
  flash: "Extra!",
  headline: "Bullseye beaten!",
  deck: "Daredevil closes the case: The Getaway.",
  hero: { cardId: "60001a", name: "Daredevil", face: null },
  photoLabel: "A newsprint picture of Daredevil.",
  caption: "Daredevil, lead hero of your run",
  storiesTitle: "Also in this run",
  stories: [{ mark: { label: "Failed", tone: "harm" }, title: "Protection Racket", text: "It Failed." }],
  note: "Next. (MC60 p. 8)",
};

afterEach(() => document.body.replaceChildren());

async function mount(over: Partial<FrontPageMomentModel> = {}): Promise<McMomentFrontPage> {
  const el = document.createElement("mc-moment-front-page") as McMomentFrontPage;
  el.model = { ...model, ...over };
  document.body.append(el);
  await el.updateComplete;
  return el;
}
const all = (el: McMomentFrontPage, selector: string) => [...el.renderRoot.querySelectorAll<HTMLElement>(selector)];
const words = (el: Element) => el.textContent!.replace(/\s+/g, " ").trim();

describe("mc-moment-front-page", () => {
  it("prints the headline, the labelled picture and each earlier case in words", async () => {
    const el = await mount({ key: "front-words" });
    expect(words(el.renderRoot.querySelector(".headline")!)).toBe(model.headline);
    expect(el.renderRoot.querySelector('[role="img"]')!.getAttribute("aria-label")).toBe(model.photoLabel);
    expect(words(el.renderRoot.querySelector(".stories li")!)).toBe("Protection Racket It Failed.");
    expect(el.renderRoot.querySelector(".stories mc-campaign-mark")!.getAttribute("label")).toBe("Failed");
    expect(words(el.renderRoot.querySelector(".note")!)).toBe(model.note);
  });

  it("prints no side column for a first case", async () => {
    const el = await mount({ key: "front-first", stories: [] });
    expect(el.renderRoot.querySelector(".stories")).toBeNull();
  });

  it("names the hero's card on the picture, so it opens the card hover popover", async () => {
    const el = await mount({
      key: "front-hover",
      hero: { cardId: "60001a", name: "Daredevil", face: { src: "a.jpg" } },
    });
    expect(el.renderRoot.querySelector("mc-picture-tile")!.getAttribute("card-id")).toBe("60001a");
  });

  it("has nothing to focus, and plays its entrance once unless less motion is asked for", async () => {
    const el = await mount({ key: "mc-moment-front-page-enter" });
    expect(all(el, "button, a, input, [tabindex]")).toHaveLength(0);
    expect(el.hasAttribute(ENTERING_ATTRIBUTE)).toBe(true);
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "Space" }));
    expect(el.hasAttribute(ENTERING_ATTRIBUTE)).toBe(false);
    expect(
      (await mount({ key: "mc-moment-front-page-still", reducedMotion: true })).hasAttribute(ENTERING_ATTRIBUTE),
    ).toBe(false);
  });
});
