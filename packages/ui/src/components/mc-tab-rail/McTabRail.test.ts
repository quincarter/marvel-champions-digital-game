import { afterEach, describe, expect, it } from "vitest";
import "./mc-tab-rail.js";
import type { McTabRail } from "./McTabRail.js";

afterEach(() => document.body.replaceChildren());

function tap(element: Element): void {
  const at = { bubbles: true, composed: true, clientX: 5, clientY: 5, pointerId: 1, button: 0 };
  element.dispatchEvent(new PointerEvent("pointerdown", at));
  element.dispatchEvent(new PointerEvent("pointerup", at));
}

async function mount(props: Partial<McTabRail>): Promise<McTabRail> {
  const rail = document.createElement("mc-tab-rail");
  Object.assign(rail, props);
  document.body.append(rail);
  await rail.updateComplete;
  return rail;
}

describe("mc-tab-rail", () => {
  it("draws a rail cell per tab, marks the chosen one, and badges a tab with news only when it is not chosen", async () => {
    const rail = await mount({
      tabs: [
        { id: "seats", label: "Seats", selected: true, badge: 4 },
        { id: "chat", label: "Chat", badge: 12 },
      ],
    });
    expect(rail.getAttribute("role")).toBe("tablist");
    const cells = rail.shadowRoot!.querySelectorAll("mc-button");
    expect(cells[0]!.getAttribute("aria-selected")).toBe("true");
    expect(cells[1]!.getAttribute("role")).toBe("tab");
    expect([...cells].map((c) => c.getAttribute("data-key"))).toEqual(["tab:seats", "tab:chat"]);
    expect(cells[0]!.hasAttribute("selected")).toBe(true);
    expect([...rail.shadowRoot!.querySelectorAll(".badge")].map((b) => b.textContent)).toEqual(["9+"]);
  });

  it("draws page tabs in the page look, with the same keys and presses", async () => {
    const rail = await mount({
      look: "page",
      selected: "a",
      tabs: [
        { id: "a", label: "A" },
        { id: "b", label: "B" },
      ],
    });
    const cells = [...rail.shadowRoot!.querySelectorAll("mc-button")];
    expect(cells.map((cell) => [cell.kind, cell.selected, cell.dataset.stop])).toEqual([
      ["tab", true, "tab:a"],
      ["tab", false, "tab:b"],
    ]);
    const seen: unknown[] = [];
    rail.addEventListener("mc-activate", (event) => seen.push((event as CustomEvent).detail));
    tap(cells[1]!);
    expect(seen).toEqual([{ key: "tab:b", id: "b" }]);
  });

  it("takes the chosen tab from the rail selected id as well", async () => {
    const rail = await mount({
      tabs: [
        { id: "a", label: "Alpha" },
        { id: "b", label: "Beta" },
        { id: "c", label: "Gamma", disabled: true },
      ],
      selected: "b",
    });
    const cells = [...rail.shadowRoot!.querySelectorAll("mc-button")];
    expect(cells.map((cell) => cell.hasAttribute("selected"))).toEqual([false, true, false]);
    expect(cells.map((cell) => cell.getAttribute("aria-selected"))).toEqual(["false", "true", "false"]);
    expect(cells[2]!.hasAttribute("disabled")).toBe(true);
  });

  it("reports a tap on a cell with the prefixed key and the tab id, and none on a disabled one", async () => {
    const rail = await mount({
      prefix: "panel:",
      tabs: [
        { id: "a", label: "A" },
        { id: "b", label: "B", disabled: "Not now" },
        { id: "c", label: "C", disabled: false },
      ],
    });
    const seen: unknown[] = [];
    rail.addEventListener("mc-activate", (event) => seen.push((event as CustomEvent).detail));
    const cells = rail.shadowRoot!.querySelectorAll("mc-button");
    expect(cells[2]!.hasAttribute("disabled")).toBe(false);
    tap(cells[1]!);
    tap(cells[0]!);
    expect(seen).toEqual([{ key: "panel:a", id: "a" }]);
    cells[1]!.dispatchEvent(new CustomEvent("mc-press"));
    expect(seen).toHaveLength(1);
  });

  it("checks a press against the tabs as they are now, not as last drawn", async () => {
    const rail = await mount({
      tabs: [
        { id: "a", label: "A" },
        { id: "b", label: "B" },
        { id: "c", label: "C" },
      ],
    });
    const seen: unknown[] = [];
    rail.addEventListener("mc-activate", (event) => seen.push((event as CustomEvent).detail));
    const cells = rail.shadowRoot!.querySelectorAll("mc-button");
    // Removed and disabled in the model, before the rail has drawn again.
    rail.tabs = [
      { id: "a", label: "A", disabled: "Not now" },
      { id: "c", label: "C" },
    ];
    cells[1]!.dispatchEvent(new CustomEvent("mc-press"));
    cells[0]!.dispatchEvent(new CustomEvent("mc-press"));
    expect(seen).toEqual([]);
    cells[2]!.dispatchEvent(new CustomEvent("mc-press"));
    expect(seen).toEqual([{ key: "tab:c", id: "c" }]);
  });

  it("sizes the labels when asked and leaves the button size alone otherwise", async () => {
    const rail = await mount({ tabs: [{ id: "a", label: "A" }], size: 11 });
    expect(rail.shadowRoot!.querySelector("mc-button")!.getAttribute("style")).toContain("--mc-button-size:11px");
    rail.size = 0;
    await rail.updateComplete;
    expect(rail.shadowRoot!.querySelector("mc-button")!.getAttribute("style") ?? "").not.toContain("--mc-button-size");
  });

  it("reveals the chosen cell along a scroller after its own render, never the previous selection", async () => {
    const scroller = document.createElement("div");
    document.body.append(scroller);
    const rail = document.createElement("mc-tab-rail");
    rail.tabs = [
      { id: "a", label: "A" },
      { id: "b", label: "B" },
    ];
    rail.selected = "a";
    scroller.append(rail);
    await rail.updateComplete;
    Object.defineProperty(scroller, "scrollWidth", { value: 400, configurable: true });
    Object.defineProperty(scroller, "clientWidth", { value: 100, configurable: true });
    scroller.getBoundingClientRect = () => ({ left: 0, right: 100 }) as DOMRect;
    for (const cell of rail.shadowRoot!.querySelectorAll<HTMLElement>("mc-button")) {
      cell.getBoundingClientRect = () => {
        const at = (cell.dataset.key === "tab:b" ? 300 : 0) - scroller.scrollLeft;
        return { left: at, right: at + 100 } as DOMRect;
      };
    }
    // The selection changes and the reveal is asked in the same tick: the rail has not rendered yet, so a read of
    // the cells now would find "a" (already in view); after its own render it finds "b".
    rail.selected = "b";
    expect(await rail.revealSelected(scroller)).toBe(true);
    expect(scroller.scrollLeft).toBe(300);
    // Already in view: nothing moves.
    expect(await rail.revealSelected(scroller)).toBe(false);
  });
});
