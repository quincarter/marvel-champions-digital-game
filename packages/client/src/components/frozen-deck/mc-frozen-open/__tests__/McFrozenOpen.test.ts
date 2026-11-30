// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { find, findAll, mount, wordsOf } from "../../test-support.js";
import type { FrozenOpenModel } from "../../frozen-deck.types.js";
import "../mc-frozen-open.js";

afterEach(() => document.body.replaceChildren());

const model: FrozenOpenModel = {
  heading: "Still yours to change",
  cards: [{ key: "a", name: "Shock Knuckles", note: "Granted after #2.", citation: "MC27 p. 6" }],
  market: { open: false, title: "Market opens when you set up issue #4.", hint: "2 units saved." },
  caption: "On Standard this is the normal builder.",
};

describe("mc-frozen-open", () => {
  it("lists the campaign cards, then the Market as one more row, then the caption", async () => {
    const el = await mount("mc-frozen-open", { model });
    expect(findAll(el, "li")).toHaveLength(2);
    const words = wordsOf(el);
    expect(words).toContain("Shock Knuckles");
    expect(words).toContain("Market opens when you set up issue #4.");
    expect(words).toContain("On Standard this is the normal builder.");
    expect(find(el, ".market .mark.closed")).not.toBeNull();
  });

  it("marks an open Market, and leaves the list out when there is nothing in it", async () => {
    const open = await mount("mc-frozen-open", {
      model: { ...model, market: { open: true, title: "The Market is open", hint: null } },
    });
    expect(find(open, ".market .mark.open")).not.toBeNull();
    const none = await mount("mc-frozen-open", { model: { ...model, cards: [], market: null } });
    expect(find(none, "ul")).toBeNull();
  });
});
