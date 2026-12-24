import type { InstanceId } from "@mc/engine";
import { describe, expect, test } from "vitest";
import type { InspectContext } from "./context.js";
import { PLAYABLE_CARDS, type AnyCard } from "@mc/content";
import { cardInspectModel } from "../../view/inspect-model.js";
import { linkedRowsOf, namedRowsOf, panelSections, sheetHeader, sheetSections } from "./sections-model.js";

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

describe("Cards named here (#1679)", () => {
  const card = PLAYABLE_CARDS.find((c) => c.id === "40191b")!;
  const ctx = (extra: Partial<InspectContext>): InspectContext =>
    ({
      model: cardInspectModel(card, { kind: "front" }),
      linked: null,
      choice: null,
      named: [{ cardId: "40197", name: "Safehouse" }],
      ...extra,
    }) as unknown as InspectContext;

  test("is a row of chips on the panel and on the phone sheet", () => {
    const row = {
      heading: "Cards named here",
      chips: [{ text: "Safehouse", action: { type: "cardId", id: "40197" } }],
    };
    expect(panelSections(ctx({})).chipRows).toContainEqual(row);
    expect(sheetHeader(ctx({})).chipRows).toContainEqual(row);
  });

  test("leaves out a card the linked rows already open", () => {
    // By id, whatever each side calls it: the linked row's label need not read as the chip's does.
    const linked = { brings: [{ cardId: "40197", name: "Refugio" }], broughtBy: [] };
    expect(namedRowsOf(ctx({ linked }))).toEqual([]);
  });

  test("leaves out an attached card by its id, and keeps another card of the same name", () => {
    const attached = (cardId: string) => ({
      ...cardInspectModel(card, { kind: "front" }),
      attached: { host: null, attachments: [{ instanceId: "i9" as InstanceId, name: "Safehouse", cardId }] },
    });
    expect(namedRowsOf(ctx({ model: attached("40197") }))).toEqual([]);
    expect(namedRowsOf(ctx({ model: attached("40198") }))).toHaveLength(1);
  });
});

describe("a villain's side named beside a link to the villain (#1679)", () => {
  const attachment = PLAYABLE_CARDS.find((c) => c.id === "60114")!;
  const sidesNamed = (stands: number): readonly string[] =>
    namedRowsOf({
      model: {
        ...cardInspectModel(attachment, { kind: "front" }),
        attached: { host: { instanceId: "i1" as InstanceId, name: "The villain", cardId: "60110" }, attachments: [] },
      },
      linked: null,
      choice: null,
      named: [
        { cardId: "60110", name: "Bloody Mary", side: 0, stands },
        { cardId: "60110", name: "Typhoid Mary", side: 1, stands },
      ],
    } as unknown as InspectContext).flatMap((row) => row.chips.map((chip) => chip.text));

  test("only the side the link does not open keeps its chip", () => {
    expect(sidesNamed(1)).toEqual(["Bloody Mary"]);
    expect(sidesNamed(0)).toEqual(["Typhoid Mary"]);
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
