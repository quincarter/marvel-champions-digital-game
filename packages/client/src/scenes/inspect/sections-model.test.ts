import { describe, expect, test } from "vitest";
import type { InspectContext } from "./context.js";
import { PLAYABLE_CARDS, type AnyCard } from "@mc/content";
import { cardInspectModel } from "../../view/inspect-model.js";
import { linkedRowsOf, panelSections, sheetSections } from "./sections-model.js";

const ctxWith = (linked: InspectContext["linked"]): InspectContext => ({ linked }) as InspectContext;

describe("linkedRowsOf (#1135)", () => {
  test("each linked card is a chip that opens it by card id", () => {
    const rows = linkedRowsOf(
      ctxWith({
        brings: [{ cardId: "63035", name: "Linked Thing" }],
        broughtBy: [{ cardId: "63030", name: "Double-Cross" }],
      }),
    );
    expect(rows).toHaveLength(2);
    expect(rows[0]!.chips).toEqual([{ text: "Linked Thing", action: { type: "cardId", id: "63035" } }]);
    expect(rows[1]!.chips[0]!.action).toEqual({ type: "cardId", id: "63030" });
  });

  test("a card with no links adds no rows", () => {
    expect(linkedRowsOf(ctxWith(null))).toEqual([]);
    expect(linkedRowsOf(ctxWith({ brings: [], broughtBy: [] }))).toEqual([]);
  });
});

describe("the Icons section (#1518)", () => {
  const ctxFor = (card: AnyCard): InspectContext =>
    ({ model: cardInspectModel(card, { kind: "front" }), linked: null, choice: null }) as unknown as InspectContext;

  test("a side scheme's icons are defined on the panel and the sheet, each opening its glossary entry", () => {
    const breakin = PLAYABLE_CARDS.find((card) => card.id === "01107")!; // Breakin' & Takin': hazard, 2 boost icons
    const panel = panelSections(ctxFor(breakin)).icons!;
    expect(panel.heading).toBe("icons on this card");
    expect(panel.entries.map((e) => [e.glyph, e.label, e.glossaryId])).toEqual([
      ["h", "Hazard icon", "hazardIcon"],
      ["b", "Boost icon ×2", "boostIcon"],
    ]);
    expect(panel.entries[0]!.definition).toMatch(/\(RRG 1\.8 p\. 21\)$/);
    expect(sheetSections(ctxFor(breakin)).icons!.entries).toHaveLength(2);
  });

  test("a card with no icons has no Icons section", () => {
    const event = PLAYABLE_CARDS.find((card) => card.type === "event")!;
    expect(panelSections(ctxFor(event)).icons).toBeNull();
  });
});
