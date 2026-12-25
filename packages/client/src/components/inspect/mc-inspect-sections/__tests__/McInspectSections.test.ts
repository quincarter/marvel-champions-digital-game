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
    const keyword = el.shadowRoot!.querySelector("mc-keyword-card")!;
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

describe("mc-inspect-sections icons (#1518)", () => {
  const icons = {
    heading: "icons on this card",
    entries: [
      {
        glyph: "H",
        label: "Hazard icon ×2",
        glossaryId: "hazard-icon",
        definition: "Adds threat. (RRG 1.8 p. 21)",
        note: "Counts now: a scheme is in play.",
        applies: true,
      },
      {
        glyph: "C",
        label: "Crisis icon",
        glossaryId: "crisis-icon",
        definition: "Blocks removal. (RRG 1.8 p. 10)",
        note: null,
        applies: null,
      },
    ],
  };

  it("draws each icon with its glyph, label, definition and note", async () => {
    const el = await sections({ ...base, icons });
    const root = el.shadowRoot!;
    expect(root.querySelector(".label")!.textContent).toBe("icons on this card");
    const rows = root.querySelectorAll(".icon");
    expect(rows).toHaveLength(2);
    expect(rows[0]!.querySelector(".glyph")!.textContent).toBe("H");
    expect(
      rows[0]!.querySelector("mc-chip")!.getAttribute("label") ?? (rows[0]!.querySelector("mc-chip") as any).label,
    ).toBe("Hazard icon ×2");
    expect(rows[0]!.querySelector(".icon-def")!.textContent).toContain("RRG 1.8 p. 21");
    expect(rows[0]!.querySelector(".icon-note")!.textContent).toBe("Counts now: a scheme is in play.");
    expect(rows[0]!.classList.contains("counts")).toBe(true);
    expect(rows[1]!.querySelector(".icon-note")).toBeNull();
  });

  it("raises the keyword press with the glossary id, and sits on the sheet after the keywords", async () => {
    const el = await sections({
      ...base,
      ground: "paper",
      icons,
      keywords: { heading: "keywords", entries: [{ id: "toughness", term: "Toughness", definition: "x" }] },
    });
    const root = el.shadowRoot!;
    const chip = root.querySelector("mc-chip") as HTMLElement & { action: unknown };
    expect(chip.action).toEqual({ type: "keyword", id: "hazard-icon" });
    expect(chip.dataset.stop).toBe("chip:keyword:hazard-icon");
    const labels = [...root.querySelectorAll(".label")].map((l) => l.textContent);
    expect(labels).toEqual(["keywords", "icons on this card"]);
  });

  it("names each stop once when a card shows two icons of a kind, the first unchanged (#1679)", async () => {
    const [first] = icons.entries;
    const el = await sections({ ...base, icons: { ...icons, entries: [first!, first!] } });
    const stops = [...el.shadowRoot!.querySelectorAll(".icon-name")].map((chip) => chip.getAttribute("data-stop"));
    expect(stops).toEqual([`chip:keyword:${first!.glossaryId}`, `chip:keyword:${first!.glossaryId}:2`]);
  });

  it("draws nothing when icons is null", async () => {
    const el = await sections({ ...base, icons: null });
    expect(el.shadowRoot!.querySelector(".icons")).toBeNull();
  });
});
