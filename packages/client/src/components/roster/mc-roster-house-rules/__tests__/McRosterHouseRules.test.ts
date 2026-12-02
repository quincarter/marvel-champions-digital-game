// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { findAll, mount, wordsOf } from "../../test-support.js";
import type { RosterEvent, RosterHouseRulesModel } from "../../roster.types.js";
import "../mc-roster-house-rules.js";

afterEach(() => document.body.replaceChildren());

const model: RosterHouseRulesModel = {
  heading: "House rules",
  note: "Locked for the whole campaign once you sign.",
  rules: [
    {
      id: "lost-traits",
      stop: "house-rule:lost-traits",
      name: "Lost Traits",
      description: "Heroes regain a trait.",
      state: "ON",
      on: true,
    },
    { id: "other", stop: "house-rule:other", name: "Other", description: "Another rule.", state: "OFF", on: false },
  ],
};

describe("mc-roster-house-rules", () => {
  it("says the lock, and names each rule with its words and its state in words", async () => {
    const el = await mount("mc-roster-house-rules", { model });
    const words = wordsOf(el);
    expect(words).toContain("HOUSE RULES");
    expect(words).toContain("Locked for the whole campaign once you sign.");
    expect(words).toContain("Lost Traits");
    expect(words).toContain("Heroes regain a trait.");
    expect(words).toContain("ON");
    expect(words).toContain("OFF");
  });

  it("is one focus stop per rule, and a press raises the rule's id", async () => {
    const el = await mount("mc-roster-house-rules", { model });
    const stops = findAll(el, "[data-stop]").map((node) => node.getAttribute("data-stop"));
    expect(stops).toEqual(["house-rule:lost-traits", "house-rule:other"]);
    const seen: RosterEvent[] = [];
    el.addEventListener("mc-roster", (event) => seen.push((event as CustomEvent<RosterEvent>).detail));
    findAll(el, "[data-stop='house-rule:other']")[0]!.click();
    expect(seen).toEqual([{ type: "house-rule", id: "other" }]);
  });

  it("draws nothing without a model", async () => {
    const el = await mount("mc-roster-house-rules");
    expect(wordsOf(el)).toBe("");
  });
});
