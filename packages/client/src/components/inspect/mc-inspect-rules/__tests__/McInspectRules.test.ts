// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-inspect-rules";
import type { InspectEventDetail } from "../../shared/inspect-events.types";
import type { InspectRulesInput, InspectSectionsInput } from "../../shared/inspect.types";

afterEach(() => document.body.replaceChildren());

const sections: InspectSectionsInput = {
  ground: "ink",
  notices: [],
  rightNow: { heading: "right now", text: "Playable." },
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

const input = (over: Partial<InspectRulesInput> = {}): InspectRulesInput => ({
  compact: false,
  title: "Rules & state",
  closeLabel: "Esc",
  closeGlyph: null,
  side: { label: "Show other side", glyph: null },
  sections,
  actions: { stack: false, note: null, buttons: [{ id: "play", label: "Play it", kind: "primary", big: true }] },
  ...over,
});

async function panel(i: InspectRulesInput) {
  const el = document.createElement("mc-inspect-rules");
  el.input = i;
  document.body.append(el);
  await el.updateComplete;
  return el;
}

describe("mc-inspect-rules", () => {
  it("draws the title, the close and side buttons, the sections and the actions", async () => {
    const el = await panel(input());
    const root = el.shadowRoot!;
    expect(root.querySelector(".title")!.textContent).toBe("Rules & state");
    expect([...root.querySelectorAll("[data-stop]")].map((n) => n.getAttribute("data-stop"))).toEqual([
      "close",
      "side",
    ]);
    expect(root.querySelector("mc-inspect-sections")).not.toBeNull();
    expect(root.querySelector("mc-inspect-actions")).not.toBeNull();
    expect(el.scroller).not.toBeNull();
  });

  it("says close and side when its buttons are pressed", async () => {
    const el = await panel(input());
    const seen: InspectEventDetail[] = [];
    el.addEventListener("mc-inspect-page", (e) => seen.push(e.detail));
    for (const stop of ["close", "side"])
      el.shadowRoot!.querySelector(`[data-stop="${stop}"]`)!.dispatchEvent(
        new CustomEvent("mc-press", { bubbles: true, composed: true }),
      );
    expect(seen).toEqual([{ type: "close" }, { type: "side" }]);
  });

  it("is only the action strip when compact", async () => {
    const el = await panel(input({ compact: true }));
    expect(el.hasAttribute("compact")).toBe(true);
    expect(el.shadowRoot!.querySelector(".title")).toBeNull();
    expect(el.shadowRoot!.querySelector("mc-inspect-sections")).toBeNull();
    expect(el.shadowRoot!.querySelector("mc-inspect-actions")).not.toBeNull();
  });

  it("puts Back to the card left behind in the title's place, ahead of Close, and says back", async () => {
    const el = await panel(input({ back: { label: "Back to Cloak", glyph: null } }));
    const root = el.shadowRoot!;
    expect(root.querySelector(".title")).toBeNull();
    const stops = [...root.querySelectorAll("[data-stop]")].map((n) => n.getAttribute("data-stop"));
    expect(stops).toEqual(["back", "close", "side"]);
    const seen: InspectEventDetail[] = [];
    el.addEventListener("mc-inspect-page", (e) => seen.push(e.detail));
    const back = root.querySelector('[data-stop="back"]')!;
    expect((back as HTMLElement & { label: string }).label).toBe("Back to Cloak");
    back.dispatchEvent(new CustomEvent("mc-press", { bubbles: true, composed: true }));
    expect(seen).toEqual([{ type: "back" }]);
  });

  it("keeps Back on a compact panel", async () => {
    const el = await panel(input({ compact: true, back: { label: "Back to Cloak", glyph: null } }));
    expect(el.shadowRoot!.querySelector('[data-stop="back"]')).not.toBeNull();
  });
});
