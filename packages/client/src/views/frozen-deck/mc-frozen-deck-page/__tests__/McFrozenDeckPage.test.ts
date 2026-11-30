// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import { findAll, mount, wordsOf } from "../../../../components/campaign/test-support.js";
import type { FrozenDeckEvent, FrozenDeckPageModel } from "../../../../components/frozen-deck/frozen-deck.types.js";
import "../mc-frozen-deck-page.js";

afterEach(() => document.body.replaceChildren());

const model: FrozenDeckPageModel = {
  phone: false,
  wide: true,
  bar: { backLabel: "◂ Back", backName: "Back", title: "Rocket's deck", right: "Expert campaign", backGlyph: null },
  art: null,
  status: null,
  banner: { title: "FROZEN SINCE ISSUE #1", reason: "Aspect and basic cards stay as they were." },
  breakdown: {
    header: "40 CARDS · 38 + 2 CAMPAIGN",
    rows: [{ key: "heroSet", count: 15, label: "Hero set", sublabel: "Always in.", badge: "LOCKED", locked: true }],
  },
  open: {
    heading: "Still yours to change",
    cards: [],
    market: { open: true, title: "The Market is open", hint: null },
    caption: "A caption.",
  },
  market: { label: "The Market", enabled: true, reason: null },
  done: { label: "Done ▸", glyph: null },
};

const stops = (el: Element): string[] =>
  findAll(el, "[data-stop]")
    .map((node) => node.getAttribute("data-stop") ?? "")
    .sort();

const listen = (el: Element): FrozenDeckEvent[] => {
  const seen: FrozenDeckEvent[] = [];
  el.addEventListener("mc-frozen-deck", (event) => seen.push((event as CustomEvent<FrozenDeckEvent>).detail));
  return seen;
};

describe("mc-frozen-deck-page", () => {
  it("composes the banner, the breakdown, the open list and the bar, each control a stop", async () => {
    const el = await mount("mc-frozen-deck-page", { model });
    const words = wordsOf(el);
    expect(words).toContain("FROZEN SINCE ISSUE #1");
    expect(words).toContain("40 CARDS · 38 + 2 CAMPAIGN");
    expect(words).toContain("Still yours to change");
    expect(stops(el)).toEqual(["back", "done", "market"]);
    expect(el.hasAttribute("wide")).toBe(true);
  });

  it("raises one typed event for Done and the Market, and nothing for a Market that is not open", async () => {
    const el = await mount("mc-frozen-deck-page", { model });
    const seen = listen(el);
    findAll(el, "[data-stop='done']")[0]!.click();
    findAll(el, "[data-stop='market']")[0]!.click();
    expect(seen).toEqual([{ type: "done" }, { type: "market" }]);

    const shut = await mount("mc-frozen-deck-page", {
      model: { ...model, market: { label: "The Market", enabled: false, reason: "Opens at issue #4." } },
    });
    const none = listen(shut);
    findAll(shut, "[data-stop='market']")[0]!.click();
    expect(none).toEqual([]);
  });

  it("leaves the Market button out for a box with none, and shows a failure with Back and Try again", async () => {
    const el = await mount("mc-frozen-deck-page", { model: { ...model, market: null } });
    expect(stops(el)).toEqual(["back", "done"]);
    const failed = await mount("mc-frozen-deck-page", {
      model: {
        ...model,
        status: { message: "This campaign run could not be found.", busy: false, retryLabel: "Try again" },
        banner: null,
        breakdown: null,
        open: null,
        market: null,
        done: null,
      },
    });
    expect(wordsOf(failed)).toContain("This campaign run could not be found.");
    expect(stops(failed)).toEqual(["back", "retry"]);
    const seen = listen(failed);
    findAll(failed, "[data-stop='retry']")[0]!.click();
    expect(seen).toEqual([{ type: "retry" }]);
  });
});
