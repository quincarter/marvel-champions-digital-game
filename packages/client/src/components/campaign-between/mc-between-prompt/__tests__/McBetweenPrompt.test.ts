// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { find, findAll, mount, prompt, stopsOf, wordsOf } from "../../test-support.js";
import "../../mc-between-option/mc-between-option.js";
import "../mc-between-prompt.js";
import type { CampaignBetweenEvent } from "../../campaign-between.types.js";
import type { McBetweenPrompt } from "../McBetweenPrompt.js";

afterEach(() => document.body.replaceChildren());

const heard = (el: Element): CampaignBetweenEvent[] => {
  const seen: CampaignBetweenEvent[] = [];
  el.addEventListener("mc-campaign-between", (event) => seen.push((event as CustomEvent<CampaignBetweenEvent>).detail));
  return seen;
};

describe("mc-between-prompt", () => {
  it("shows the hero, the printed text, its page and the answers, with Keep none and Confirm as stops", async () => {
    const el = await mount<McBetweenPrompt>("mc-between-prompt", { model: prompt });
    const words = wordsOf(el);
    expect(words).toContain("Spider-Man");
    expect(words).toContain("Take one card.");
    expect(words).toContain("MC27 p. 22");
    expect(findAll(el, "mc-between-option")).toHaveLength(2);
    expect(stopsOf(el)).toEqual(expect.arrayContaining(["decline:reward:1", "confirm:reward:1"]));
    expect(el.hasAttribute("mine")).toBe(true);
  });

  it("sends the answer or none, only through the buttons", async () => {
    const el = await mount<McBetweenPrompt>("mc-between-prompt", { model: prompt });
    const seen = heard(el);
    find(el, ".decline")?.dispatchEvent(new CustomEvent("mc-press", { bubbles: true, composed: true }));
    find(el, ".confirm")?.dispatchEvent(new CustomEvent("mc-press", { bubbles: true, composed: true }));
    expect(seen).toEqual([
      { type: "decline", key: "reward:1" },
      { type: "confirm", key: "reward:1" },
    ]);
  });

  it("sends nothing from a Confirm that is not enabled yet", async () => {
    const el = await mount<McBetweenPrompt>("mc-between-prompt", {
      model: { ...prompt, confirm: { ...prompt.confirm!, enabled: false, reason: "pick your answer first" } },
    });
    const seen = heard(el);
    find(el, ".confirm")?.dispatchEvent(new CustomEvent("mc-press", { bubbles: true, composed: true }));
    expect(seen).toEqual([]);
  });

  it("is read-only on another seat's question: no buttons, and not marked mine", async () => {
    const el = await mount<McBetweenPrompt>("mc-between-prompt", {
      model: {
        ...prompt,
        mine: false,
        decline: null,
        confirm: null,
        line: "Ava is choosing",
        options: prompt.options.map((option) => ({ ...option, pickable: false, action: "none" as const })),
      },
    });
    expect(stopsOf(el)).toEqual([]);
    expect(el.hasAttribute("mine")).toBe(false);
    expect(wordsOf(el)).toContain("Ava is choosing");
  });
});
