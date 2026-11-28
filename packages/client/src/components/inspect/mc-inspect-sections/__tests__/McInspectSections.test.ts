// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-inspect-sections";
import type { InspectSectionsInput } from "../../shared/inspect.types";
import type { InspectEventDetail } from "../../shared/inspect-events.types";

afterEach(() => document.body.replaceChildren());

const base: InspectSectionsInput = {
  ground: "ink",
  notices: [],
  rightNow: null,
  perPlayer: null,
  howItWorks: null,
  timing: null,
  notes: [],
  chipRows: [],
  keywords: null,
  yourPlay: null,
  history: null,
  empty: null,
};

async function sections(input: InspectSectionsInput) {
  const el = document.createElement("mc-inspect-sections");
  el.input = input;
  document.body.append(el);
  await el.updateComplete;
  return el;
}

describe("mc-inspect-sections", () => {
  it("lists each section it is given and reflects its ground", async () => {
    const el = await sections({
      ...base,
      ground: "paper",
      rightNow: { heading: "right now", text: "Playable. Cost 3." },
      notes: [{ title: "damage on this card", text: "3/5 damage" }],
      yourPlay: { heading: "Your play", lines: [{ label: "Played", value: "4" }] },
      history: { heading: "this game", rows: [{ tag: "1.01", text: "Drawn." }] },
    });
    expect(el.getAttribute("ground")).toBe("paper");
    const root = el.shadowRoot!;
    expect([...root.querySelectorAll(".label")].map((l) => l.textContent)).toEqual([
      "right now",
      "damage on this card",
      "Your play",
    ]);
    expect(root.querySelector("mc-inspect-history")).not.toBeNull();
    expect(root.querySelector(".play strong")!.textContent).toBe("4");
  });

  it("says there is nothing to add when it is told to", async () => {
    const el = await sections({ ...base, empty: "No traits, keywords or rules notes on this card." });
    expect(el.shadowRoot!.querySelector(".empty")!.textContent).toContain("No traits");
  });

  it("relays a keyword's press as one mc-inspect-page event and stops the original", async () => {
    const el = await sections({
      ...base,
      keywords: { heading: "keywords", entries: [{ id: "Retaliate", term: "Retaliate", definition: "Deals damage." }] },
    });
    const seen: InspectEventDetail[] = [];
    el.addEventListener("mc-inspect-page", (e) => seen.push(e.detail));
    let leaked = 0;
    document.addEventListener("mc-pressed", () => leaked++);
    const keyword = el.shadowRoot!.querySelector("mc-pause-keyword")!;
    keyword.dispatchEvent(
      new CustomEvent("mc-pressed", {
        detail: { action: { type: "keyword", id: "Retaliate" }, hold: false },
        bubbles: true,
        composed: true,
      }),
    );
    expect(seen).toEqual([{ type: "keyword", id: "Retaliate" }]);
    expect(leaked).toBe(0);
  });
});
