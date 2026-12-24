// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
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
  shown: 0,
  stepper: null,
  ...over,
});

const stepper = {
  position: "Card 2 of 5",
  swipeHint: "Swipe left or right for the other cards",
  previousLabel: "Previous card",
  nextLabel: "Next card",
  entered: 0,
  turn: 0,
  motion: false,
} as const;

/** A pointer pressed on `target` at the first point, moved through the middle ones and lifted at the last. */
function drag(target: Element, points: readonly (readonly [number, number])[], pointerType = "touch"): void {
  points.forEach(([clientX, clientY], index) => {
    const type = index === 0 ? "pointerdown" : index === points.length - 1 ? "pointerup" : "pointermove";
    const init = {
      bubbles: true,
      composed: true,
      clientX,
      clientY,
      pointerId: 7,
      button: 0,
      isPrimary: true,
      pointerType,
    };
    target.dispatchEvent(new PointerEvent(type, init));
  });
}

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
      stepper: null,
    };
    const el = await page({ ...panels(), mode: "sheet", rules: null, sheet, stripHeight: 64 });
    expect(el.getAttribute("mode")).toBe("sheet");
    expect(el.shadowRoot!.querySelector("mc-inspect-card")).toBeNull();
    expect(el.stripArea).not.toBeNull();
    expect(el.style.getPropertyValue("--strip")).toBe("64px");
  });

  it("shows each new card from its top, with or without a list to step through (#1679)", async () => {
    const el = await page(panels());
    const scrolled = vi.spyOn(el.scroller!, "scrollTo");
    el.input = panels({ stripHeight: 4 });
    await el.updateComplete;
    expect(scrolled, "a redraw of the same card keeps its place").not.toHaveBeenCalled();
    el.input = panels({ shown: 1 });
    await el.updateComplete;
    expect(scrolled).toHaveBeenCalledWith(0, 0);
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

  describe("a sideways swipe steps the list the sheet was opened from (#1498)", () => {
    const steps = async (over: Partial<InspectPageInput>) => {
      const el = await page(panels(over));
      const seen: InspectEventDetail[] = [];
      el.addEventListener("mc-inspect-page", (e) => seen.push(e.detail));
      return { el, seen, card: el.shadowRoot!.querySelector("mc-inspect-card")! };
    };

    it("a finger swiped left shows the next card, swiped right the previous one, and never dismisses", async () => {
      const { seen, card } = await steps({ stepper });
      drag(card, [
        [300, 200],
        [270, 204],
        [200, 210],
      ]);
      drag(card, [
        [100, 200],
        [130, 198],
        [220, 196],
      ]);
      expect(seen).toEqual([
        { type: "step", direction: 1 },
        { type: "step", direction: -1 },
      ]);
    });

    it("a swipe that starts and lifts on the scrim steps, and does not dismiss", async () => {
      const { el, seen } = await steps({ stepper });
      drag(el.shadowRoot!.querySelector(".scrim")!, [
        [300, 20],
        [260, 22],
        [180, 24],
      ]);
      expect(seen).toEqual([{ type: "step", direction: 1 }]);
    });

    it("a drag that starts vertical (scrolling the text) never steps, however far it goes sideways after", async () => {
      const { seen, card } = await steps({ stepper });
      // It locks vertical on its first move, then ends 150px left and only 50px up: judged whole, that would be a swipe.
      drag(card, [
        [200, 300],
        [202, 280],
        [50, 250],
      ]);
      expect(seen).toEqual([]);
    });

    it("a sideways nudge too short even for a flick springs back", async () => {
      const { seen, card } = await steps({ stepper });
      drag(card, [
        [200, 200],
        [186, 200],
        [176, 200],
      ]);
      expect(seen).toEqual([]);
    });

    it("the mouse drags nothing: it keeps the arrows and keys", async () => {
      const { seen, card } = await steps({ stepper });
      drag(
        card,
        [
          [300, 200],
          [270, 200],
          [180, 200],
        ],
        "mouse",
      );
      expect(seen).toEqual([]);
    });

    it("a card opened on its own, with no list, ignores the swipe", async () => {
      const { seen, card } = await steps({ stepper: null });
      drag(card, [
        [300, 200],
        [270, 200],
        [180, 200],
      ]);
      expect(seen).toEqual([]);
    });
  });
});
