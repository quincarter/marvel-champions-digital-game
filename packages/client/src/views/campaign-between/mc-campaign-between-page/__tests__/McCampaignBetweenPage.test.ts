// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { find, mount, page, wordsOf } from "../../../../components/campaign-between/test-support.js";
import "../mc-campaign-between-page.js";
import type { CampaignBetweenEvent } from "../../../../components/campaign-between/campaign-between.types.js";

afterEach(() => document.body.replaceChildren());

describe("mc-campaign-between-page", () => {
  it("composes the seats, my hero, the questions and the group proposals under the bar", async () => {
    const el = await mount("mc-campaign-between-page", { model: page });
    const words = wordsOf(el);
    for (const text of ["Between scenarios", "Heroes", "Your hero", "Questions for the heroes", "For the whole group"])
      expect(words).toContain(text);
  });

  it("says why nothing is asked of me, and the host's refusal, in a status line", async () => {
    const el = await mount("mc-campaign-between-page", {
      model: {
        ...page,
        prompts: [],
        proposals: [],
        mine: null,
        waiting: "Waiting for Cleo.",
        note: "The host cannot accept that.",
      },
    });
    const words = wordsOf(el);
    expect(words).toContain("Waiting for Cleo.");
    expect(words).toContain("The host cannot accept that.");
  });

  it("shows the status alone before the host has sent anything, and is inert while a request is on its way", async () => {
    const el = await mount("mc-campaign-between-page", {
      model: {
        ...page,
        status: { message: "Waiting for the host.", busy: true },
        seats: [],
        prompts: [],
        proposals: [],
      },
    });
    expect(wordsOf(el)).toContain("Waiting for the host.");
    const busy = await mount("mc-campaign-between-page", { model: { ...page, busy: true } });
    expect(busy.hasAttribute("busy")).toBe(true);
  });

  it("tells the route Back was pressed", async () => {
    const el = await mount("mc-campaign-between-page", { model: page });
    const seen: CampaignBetweenEvent[] = [];
    el.addEventListener("mc-campaign-between", (event) =>
      seen.push((event as CustomEvent<CampaignBetweenEvent>).detail),
    );
    find(el, "mc-campaign-page")?.dispatchEvent(new CustomEvent("mc-campaign-back", { bubbles: true, composed: true }));
    expect(seen).toEqual([{ type: "back" }]);
  });
});
