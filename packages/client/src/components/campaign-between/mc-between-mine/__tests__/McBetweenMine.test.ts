// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { find, findAll, mine, mount, stopsOf, wordsOf } from "../../test-support.js";
import "../../mc-between-option/mc-between-option.js";
import "../mc-between-mine.js";
import type { CampaignBetweenEvent } from "../../campaign-between.types.js";

afterEach(() => document.body.replaceChildren());

describe("mc-between-mine", () => {
  it("offers the rewards, the deck edit, the switch and the freeze as stops", async () => {
    const el = await mount("mc-between-mine", { model: mine });
    expect(findAll(el, "mc-between-option")).toHaveLength(1);
    expect(stopsOf(el)).toEqual(expect.arrayContaining(["edit:deck", "edit:switch:01010a", "edit:freeze"]));
    expect(wordsOf(el)).toContain("Optional rewards");
  });

  it("asks for each edit by kind", async () => {
    const el = await mount("mc-between-mine", { model: mine });
    const seen: CampaignBetweenEvent[] = [];
    el.addEventListener("mc-campaign-between", (event) =>
      seen.push((event as CustomEvent<CampaignBetweenEvent>).detail),
    );
    for (const stop of ["edit:deck", "edit:switch:01010a", "edit:freeze"])
      find(el, `[data-stop="${stop}"]`)?.dispatchEvent(new CustomEvent("mc-press", { bubbles: true, composed: true }));
    expect(seen).toEqual([
      { type: "edit", kind: "deck", hero: "01001a" },
      { type: "edit", kind: "switch", hero: "01010a" },
      { type: "edit", kind: "freeze", hero: "01001a" },
    ]);
  });

  it("says a deck is frozen and offers no freeze", async () => {
    const el = await mount("mc-between-mine", { model: { ...mine, freeze: null, frozen: "Your deck is frozen." } });
    expect(wordsOf(el)).toContain("Your deck is frozen.");
    expect(stopsOf(el)).not.toContain("edit:freeze");
  });
});
