// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-inspect-page";
import type {
  InspectCardInput,
  InspectPageInput,
  InspectSectionsInput,
} from "../../../../components/inspect/shared/inspect.types";
import type { InspectEventDetail } from "../../../../components/inspect/shared/inspect-events.types";

afterEach(() => document.body.replaceChildren());

const sections: InspectSectionsInput = {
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

const card: InspectCardInput = {
  name: "Photon Blast",
  typeLine: "Event",
  cost: { value: "4", caption: null },
  stats: null,
  rulesText: "Deal 3 damage.",
  printed: null,
  flavor: null,
  pips: null,
  footerLeft: "Core Set · 004",
  footerRight: "",
  picture: null,
  artMissing: null,
  artAspect: 1,
  largeText: false,
};

const panels = (over: Partial<InspectPageInput> = {}): InspectPageInput => ({
  mode: "panels",
  card,
  rules: {
    compact: false,
    title: "Rules & state",
    closeLabel: "Esc",
    closeGlyph: null,
    side: null,
    sections,
    actions: { stack: false, note: null, buttons: [] },
  },
  sheet: null,
  hint: { lead: "click anywhere to dismiss", close: "", glyph: null },
  stripHeight: 0,
  ...over,
});

async function page(input: InspectPageInput) {
  const el = document.createElement("mc-inspect-page");
  el.input = input;
  document.body.append(el);
  await el.updateComplete;
  return el;
}

describe("mc-inspect-page", () => {
  it("composes the card beside Rules & state with the hint row, and exposes the picture box", async () => {
    const el = await page(panels());
    expect(el.getAttribute("mode")).toBe("panels");
    const root = el.shadowRoot!;
    expect(root.querySelector("mc-inspect-card")).not.toBeNull();
    expect(root.querySelector("mc-inspect-rules")).not.toBeNull();
    expect(root.querySelector(".hint")!.textContent).toContain("click anywhere to dismiss");
    await root.querySelector("mc-inspect-card")!.updateComplete;
    expect(el.artArea).not.toBeNull();
  });

  it("draws the controller's close glyph in the hint when it has one", async () => {
    const glyph = { specs: [], height: 18, ground: "ink", openness: 1 } as const;
    const el = await page(panels({ hint: { lead: "◂ previous card · next ▸ ·", close: "to close", glyph } }));
    expect((el.shadowRoot!.querySelector(".hint mc-glyph-hint") as unknown as { glyph: unknown }).glyph).toBe(glyph);
  });

  it("draws only the sheet in sheet mode, and reserves a strip for the guide when asked", async () => {
    const sheet = {
      card,
      stacked: true,
      expanded: false,
      header: sections,
      sections,
      actions: { stack: false, note: null, buttons: [] },
      side: null,
      expandLabel: "Full rules text",
      closeLabel: "Close",
      closeGlyph: null,
      hidden: false,
    };
    const el = await page({ ...panels(), mode: "sheet", rules: null, sheet, stripHeight: 64 });
    expect(el.getAttribute("mode")).toBe("sheet");
    expect(el.shadowRoot!.querySelector("mc-inspect-card")).toBeNull();
    expect(el.stripArea).not.toBeNull();
    expect(el.style.getPropertyValue("--strip")).toBe("64px");
  });

  it("says dismiss for a tap on the scrim", async () => {
    const el = await page(panels());
    const seen: InspectEventDetail[] = [];
    el.addEventListener("mc-inspect-page", (e) => seen.push(e.detail));
    const at = { bubbles: true, composed: true, clientX: 5, clientY: 5, pointerId: 1, button: 0, pointerType: "touch" };
    const scrim = el.shadowRoot!.querySelector(".scrim")!;
    scrim.dispatchEvent(new PointerEvent("pointerdown", at));
    scrim.dispatchEvent(new PointerEvent("pointerup", at));
    expect(seen).toEqual([{ type: "dismiss" }]);
  });
});
