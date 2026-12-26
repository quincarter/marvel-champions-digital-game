// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import type { BoardMomentModel } from "../../../../../view/campaign-moment/moment.types.js";
import { ENTERING_ATTRIBUTE } from "../../../shared/entrance.controller.js";
import type { McMomentBoard } from "../McMomentBoard.js";
import "../mc-moment-board.js";

const model: BoardMomentModel = {
  kind: "board",
  key: "moment:board:0",
  covers: "secrets1",
  reducedMotion: false,
  heading: "The Board convenes",
  summary: "1 Board Member has turned against you.",
  pictureLabel: "Three chairs.",
  light: 0.25,
  members: [0, 2, 4].map((secrets, index) => ({
    id: `m${index}`,
    name: `Officer ${index}`,
    secrets,
    turned: secrets === 4,
    secretsText: `${secrets} secrets`,
    change: null,
    turnedText: secrets === 4 ? "Turned against you" : null,
  })),
  note: null,
};

afterEach(() => document.body.replaceChildren());

async function mount(over: Partial<BoardMomentModel> = {}): Promise<McMomentBoard> {
  const el = document.createElement("mc-moment-board") as McMomentBoard;
  el.model = { ...model, ...over };
  document.body.append(el);
  await el.updateComplete;
  return el;
}
const all = (el: McMomentBoard, selector: string) => [...el.renderRoot.querySelectorAll<HTMLElement>(selector)];
const words = (el: Element) => el.textContent!.replace(/\s+/g, " ").trim();

describe("mc-moment-board", () => {
  it("turns the flipped chair, drops a file a secret and dims the lamp", async () => {
    const el = await mount({ key: "board-picture" });
    expect(all(el, ".chair").map((chair) => chair.hasAttribute("data-turned"))).toEqual([false, false, true]);
    expect(all(el, ".file")).toHaveLength(6);
    const stage = el.renderRoot.querySelector('[role="img"]')!;
    expect(stage.getAttribute("style")).toContain("--light:0.25");
    expect(stage.getAttribute("aria-label")).toBe(model.pictureLabel);
    expect(words(all(el, ".members li")[2]!)).toBe("Officer 2 4 secrets Turned against you");
  });

  it("has nothing to focus, and plays its entrance once unless less motion is asked for", async () => {
    const el = await mount({ key: "mc-moment-board-enter" });
    expect(all(el, "button, a, input, [tabindex]")).toHaveLength(0);
    expect(el.hasAttribute(ENTERING_ATTRIBUTE)).toBe(true);
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "Space" }));
    expect(el.hasAttribute(ENTERING_ATTRIBUTE)).toBe(false);
    expect((await mount({ key: "mc-moment-board-still", reducedMotion: true })).hasAttribute(ENTERING_ATTRIBUTE)).toBe(
      false,
    );
  });
});
