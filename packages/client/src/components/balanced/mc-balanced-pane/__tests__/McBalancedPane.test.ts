// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { findAll, mount, wordsOf } from "../../test-support.js";
import type { BalancedEvent, BalancedPaneModel } from "../../balanced.types.js";
import "../mc-balanced-pane.js";

afterEach(() => document.body.replaceChildren());

const model: BalancedPaneModel = {
  heading: "Rebalance the campaign",
  intro: "A house rule.",
  groupsHeading: "What changes",
  groups: [{ heading: "Ronan", lines: ["No Command Ship.", "Free mods."] }],
  footnote: "Same points.",
  toggles: {
    heading: "Optional extra challenge",
    note: "Each is off.",
    rows: [
      { stop: "toggle-spacePirates", kind: "check", title: "Space Pirates", detail: "d", chosen: false, badge: "Off" },
    ],
  },
};

describe("mc-balanced-pane", () => {
  it("says the heading, the groups with their lines, the footnote and the toggles as stops", async () => {
    const el = await mount("mc-balanced-pane", { model });
    const words = wordsOf(el);
    expect(words).toContain("REBALANCE THE CAMPAIGN");
    expect(words).toContain("No Command Ship.");
    expect(words).toContain("Same points.");
    expect(findAll(el, "[data-stop]").map((node) => node.getAttribute("data-stop"))).toEqual(["toggle-spacePirates"]);
  });

  it("raises a toggle event naming the toggle, and leaves the toggles out for Play as normal", async () => {
    const el = await mount("mc-balanced-pane", { model });
    const seen: BalancedEvent[] = [];
    el.addEventListener("mc-balanced", (e) => seen.push((e as CustomEvent<BalancedEvent>).detail));
    findAll(el, "[data-stop]")[0]!.click();
    expect(seen).toEqual([{ type: "toggle", id: "spacePirates" }]);
    const plain = await mount("mc-balanced-pane", { model: { ...model, toggles: null } });
    expect(findAll(plain, "[data-stop]")).toHaveLength(0);
  });
});
