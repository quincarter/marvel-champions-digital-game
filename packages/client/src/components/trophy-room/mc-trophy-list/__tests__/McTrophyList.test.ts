// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import "@mc/ui";
import "../mc-trophy-list.js";
import { ScrollMemory } from "../../../../dom/scroll-memory.js";
import { scrollRegionBy } from "../../../../dom/scroll-region.controller.js";
import type { McTrophyList } from "../McTrophyList.js";
import type { TrophyRow } from "../../../../view/trophy-room-model.js";
import { trophyKeyOf } from "../mc-trophy-list.types.js";

afterEach(() => document.body.replaceChildren());

const rows: readonly TrophyRow[] = [
  { kind: "section", id: "wins", title: "Battles won", count: "1 of 2 · 50%", expanded: true },
  {
    kind: "achievement",
    id: "wins-1",
    name: "First win",
    detail: "Win a game.",
    state: "earned",
    stateLabel: "EARNED",
    reward: "",
    progress: null,
    progressLabel: "",
  },
  { kind: "section", id: "mods", title: "Mods", count: "0 of 1 · 0%", expanded: true },
  { kind: "group", id: "silly", title: "Silly pack", count: "0 of 1" },
];

async function mount(): Promise<McTrophyList> {
  const el = document.createElement("mc-trophy-list");
  el.model = { rows, groupLabels: { silly: "From Silly pack" } };
  document.body.append(el);
  await el.updateComplete;
  return el;
}

describe("mc-trophy-list flowing (the page scrolls it)", () => {
  it("lets touch through: its scroller neither scrolls nor contains, and holds the place it had", async () => {
    const memory = new ScrollMemory();
    memory.keep("list", 120);
    const el = document.createElement("mc-trophy-list");
    el.model = { rows, groupLabels: {} };
    el.memory = memory;
    document.body.append(el);
    await el.updateComplete;
    el.flow = true;
    await el.updateComplete;
    expect(el.hasAttribute("flow")).toBe(true);
    const css = (el.constructor as unknown as { elementStyles: { cssText: string }[] }).elementStyles
      .map((sheet) => sheet.cssText)
      .join("");
    expect(css).toMatch(/:host\(\[flow\]\) \.scroller\s*\{[^}]*overflow:\s*visible[^}]*overscroll-behavior:\s*auto/);
    // Nothing recorded while it flows; the place is as it was when it stops.
    el.scroller!.scrollTop = 0;
    el.scroller!.dispatchEvent(new Event("scroll"));
    expect(memory.get("list")).toBe(120);
    el.flow = false;
    await el.updateComplete;
    expect(memory.get("list")).toBe(120);
  });
});

describe("mc-trophy-list", () => {
  it("draws a heading per family, a card per achievement and a label per pack, with a stop on the first two only", async () => {
    const el = await mount();
    const root = el.shadowRoot!;
    expect(root.querySelectorAll("mc-trophy-family")).toHaveLength(2);
    expect(root.querySelectorAll("mc-trophy-tile")).toHaveLength(1);
    expect(root.querySelectorAll("mc-trophy-group")).toHaveLength(1);
    const stops = [...root.querySelectorAll<HTMLElement>("[data-stop]")].map((node) => node.dataset.stop);
    expect(stops).toEqual(["sec:wins", "row:wins-1", "sec:mods"]);
    expect(root.querySelector<HTMLElement & { label: string }>("mc-trophy-group")!.label).toBe("From Silly pack");
    expect(el.scroller).not.toBeNull();
  });

  it("turns a tap on a heading or a card into the screen's own event, once", async () => {
    const el = await mount();
    const heard = vi.fn();
    const outer = vi.fn();
    document.body.addEventListener("mc-pressed", outer);
    el.addEventListener("mc-trophy-room", (event) => heard((event as CustomEvent).detail));
    el.shadowRoot!.querySelector<HTMLElement>("mc-trophy-family")!.click();
    el.shadowRoot!.querySelector<HTMLElement>("mc-trophy-tile")!.click();
    expect(heard).toHaveBeenNthCalledWith(1, { type: "family", id: "wins" });
    expect(heard).toHaveBeenNthCalledWith(2, { type: "achievement", id: "wins-1" });
    expect(outer).not.toHaveBeenCalled();
  });

  it("keys a row by what it shows", () => {
    expect(rows.map(trophyKeyOf)).toEqual(["sec:wins", "row:wins-1", "sec:mods", "grp:silly"]);
  });

  it("keeps its place in the scene's memory: a scroll through the shared helper, then leaving at once, returns to it", async () => {
    const memory = new ScrollMemory();
    const first = document.createElement("mc-trophy-list");
    first.model = { rows, groupLabels: {} };
    first.memory = memory;
    document.body.append(first);
    await first.updateComplete;
    scrollRegionBy(first.scroller!, { top: 66 });
    // Opening Stats: the page goes away before any scroll event; Phaser later mounts a new page with the same memory.
    first.remove();
    const second = document.createElement("mc-trophy-list");
    second.model = { rows, groupLabels: {} };
    second.memory = memory;
    document.body.append(second);
    await second.updateComplete;
    expect(second.scroller!.scrollTop).toBe(66);
  });

  it("keeps a search's results and the families each at their own place", async () => {
    const memory = new ScrollMemory();
    const el = document.createElement("mc-trophy-list");
    el.model = { rows, groupLabels: {} };
    el.memory = memory;
    document.body.append(el);
    await el.updateComplete;
    scrollRegionBy(el.scroller!, { top: 40 });
    // A search starts: the results draw from the top, and the families' place is not touched.
    el.model = { rows, groupLabels: {}, searching: true };
    await el.updateComplete;
    expect(el.scroller!.scrollTop).toBe(0);
    expect(memory.get("list")).toBe(40);
    scrollRegionBy(el.scroller!, { top: 90 });
    expect(memory.get("search")).toBe(90);
    expect(memory.get("list")).toBe(40);
    // The search is cleared: the families are where they were left, not at the results' offset.
    el.model = { rows, groupLabels: {} };
    await el.updateComplete;
    expect(el.scroller!.scrollTop).toBe(40);
    expect(memory.get("search")).toBe(90);
  });
});
