// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { find, mount, proposal, stopsOf, wordsOf } from "../../test-support.js";
import "../../mc-between-option/mc-between-option.js";
import "../mc-between-proposal.js";
import type { CampaignBetweenEvent } from "../../campaign-between.types.js";

afterEach(() => document.body.replaceChildren());

describe("mc-between-proposal", () => {
  it("shows what the host proposes and every hero's mark in words", async () => {
    const el = await mount("mc-between-proposal", { model: proposal });
    const words = wordsOf(el);
    expect(words).toContain("The host proposes: Shield Gear");
    expect(words).toContain("She-Hulk is fine with it");
    expect(words).toContain("Spider-Man has not said");
    expect(stopsOf(el)).toEqual(["mark:group:1:fine", "mark:group:1:wait"]);
  });

  it("marks Fine or Wait for the proposal", async () => {
    const el = await mount("mc-between-proposal", { model: proposal });
    const seen: CampaignBetweenEvent[] = [];
    el.addEventListener("mc-campaign-between", (event) =>
      seen.push((event as CustomEvent<CampaignBetweenEvent>).detail),
    );
    for (const stop of ["mark:group:1:fine", "mark:group:1:wait"])
      find(el, `[data-stop="${stop}"]`)?.dispatchEvent(new CustomEvent("mc-press", { bubbles: true, composed: true }));
    expect(seen).toEqual([
      { type: "mark", key: "group:1", mark: "fine" },
      { type: "mark", key: "group:1", mark: "wait" },
    ]);
  });

  it("takes no mark once it is locked, and says so", async () => {
    const el = await mount("mc-between-proposal", { model: { ...proposal, mine: null, locked: "Locked" } });
    expect(stopsOf(el)).toEqual([]);
    expect(wordsOf(el)).toContain("Locked");
  });
});
