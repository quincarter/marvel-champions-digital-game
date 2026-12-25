// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { mount } from "../../test-support.js";
import "../mc-market-keeper.js";
import type { McMarketKeeper } from "../McMarketKeeper.js";
import type { McBriefingSpeechBubble } from "../../../briefing/mc-briefing-speech-bubble/McBriefingSpeechBubble.js";

const model = { face: null, name: "Stall keeper", text: "Good eye. No returns.", seq: "a", pop: false };

afterEach(() => document.body.replaceChildren());

const bubbleOf = (el: Element) =>
  el.shadowRoot!.querySelector<McBriefingSpeechBubble>("mc-briefing-speech-bubble:not(.sizer)")!;

describe("mc-market-keeper", () => {
  it("speaks its line in the story's bubble, announced politely", async () => {
    const el = await mount("mc-market-keeper", { model });
    expect(bubbleOf(el).text).toBe("Good eye. No returns.");
    expect(bubbleOf(el).speaker).toBe("Stall keeper");
    expect(el.shadowRoot!.querySelector(".says")!.getAttribute("aria-live")).toBe("polite");
    expect(el.hasAttribute("pop")).toBe(false);
  });

  it("on a phone leaves the name to the portrait", async () => {
    const el = await mount("mc-market-keeper", { model, compact: true });
    expect(bubbleOf(el).speaker).toBe("");
    expect(el.shadowRoot!.querySelector(".face")!.getAttribute("aria-label")).toBe("Stall keeper");
    const tablet = await mount("mc-market-keeper", { model });
    expect(tablet.shadowRoot!.querySelector(".face")!.getAttribute("aria-hidden")).toBe("true");
  });

  it("on a phone holds the greeting's room, unseen, under another line", async () => {
    const el = await mount("mc-market-keeper", { model: { ...model, greeting: "A long greeting." }, compact: true });
    expect(el.shadowRoot!.querySelector<McBriefingSpeechBubble>(".sizer")!.text).toBe("A long greeting.");
    expect(bubbleOf(el).text).toBe("Good eye. No returns.");
  });

  it("shows the face from the stall's picture, or draws one without it", async () => {
    const drawn = await mount("mc-market-keeper", { model });
    expect(drawn.shadowRoot!.querySelector(".face svg")).not.toBeNull();
    const rect = { x: 1, y: 1, w: 2, h: 2 };
    const face = { src: "stall.webp", crop: { file: "stall", width: 9, height: 9, rect, beats: [rect] } };
    const cut = await mount("mc-market-keeper", { model: { ...model, face } });
    expect(cut.shadowRoot!.querySelector(".face mc-page-crop")).not.toBeNull();
    expect(cut.shadowRoot!.querySelector(".face svg")).toBeNull();
  });

  it("over the picture has no portrait, only the bubble pointing down at it", async () => {
    const el = await mount("mc-market-keeper", { model, atPicture: true });
    expect(el.shadowRoot!.querySelector(".face")).toBeNull();
    expect(bubbleOf(el).getAttribute("tail") ?? bubbleOf(el).tail).toBe("down");
  });

  it("opens a new bubble for a new line, popping only when asked", async () => {
    const el = (await mount("mc-market-keeper", { model })) as McMarketKeeper;
    const first = bubbleOf(el);
    el.model = { ...model, text: "Ooh.", seq: "b", pop: true };
    await el.updateComplete;
    expect(bubbleOf(el)).not.toBe(first);
    expect(el.hasAttribute("pop")).toBe(true);
  });
});
