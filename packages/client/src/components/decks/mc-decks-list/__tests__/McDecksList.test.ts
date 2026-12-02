// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import "@mc/ui";
import "../mc-decks-list.js";
import type { McDecksList } from "../McDecksList.js";
import type { DecksEvent, DecksListModel, McDeckRowModel } from "../../decks.types.js";

afterEach(() => {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

const row = (deckId: string): McDeckRowModel => ({
  deckId,
  name: deckId,
  source: "",
  stamps: [],
  verdict: "",
  legal: true,
  picture: null,
  seatLabel: "",
  disabled: null,
  listing: { heading: deckId, src: null },
});

const list = (over: Partial<DecksListModel> = {}): DecksListModel => ({
  heading: "Your decks",
  newDeckLabel: "+ New deck",
  status: null,
  search: { text: "", placeholder: "search decks…", clearLabel: "Clear" },
  filtersLabel: "Filters",
  filtersOpen: false,
  chips: [],
  rows: [row("a"), row("b")],
  empty: null,
  rowHeight: 84,
  reveal: null,
  topKey: 0,
  io: {
    heading: "Import / Export",
    description: "",
    open: null,
    pasteText: "",
    marvelcdbText: "",
    busy: false,
    pasteLabel: "Paste",
    cdbLabel: "CDB link",
    exportLabel: "Export",
    exportDisabled: null,
    pastePlaceholder: "",
    linkPlaceholder: "",
    importListLabel: "Import",
    importCdbLabel: "Import",
    importingLabel: "Importing…",
  },
  ...over,
});

async function mount(model: DecksListModel): Promise<McDecksList> {
  const element = document.createElement("mc-decks-list") as McDecksList;
  element.model = model;
  document.body.append(element);
  await element.updateComplete;
  return element;
}

describe("mc-decks-list", () => {
  it("draws a row per deck in the one scroller, with its status banner marked and the New deck button", async () => {
    const element = await mount(list({ status: { text: "Imported.", tone: "success" } }));
    const root = element.shadowRoot!;
    expect(root.querySelectorAll("mc-deck-row")).toHaveLength(2);
    expect(element.scroller).not.toBeNull();
    expect(root.querySelector(".status")!.textContent).toContain("✓");
    expect(root.querySelector('[data-stop="new-deck"]')).not.toBeNull();
  });

  it("raises a tap and an inspect of a row with its deck id, and says when no deck matches", async () => {
    const element = await mount(list());
    const seen: DecksEvent[] = [];
    element.addEventListener("mc-decks", (event) => seen.push((event as CustomEvent<DecksEvent>).detail));
    const first = element.shadowRoot!.querySelector("mc-deck-row")!;
    first.dispatchEvent(new CustomEvent("mc-deck-pick", { detail: { deckId: "a" }, bubbles: true, composed: true }));
    first.dispatchEvent(new CustomEvent("mc-deck-inspect", { detail: { deckId: "a" }, bubbles: true, composed: true }));
    expect(seen).toEqual([
      { type: "deck", deckId: "a", via: "press" },
      { type: "deck", deckId: "a", via: "inspect" },
    ]);
    element.model = list({ rows: [], empty: "No deck matches." });
    await element.updateComplete;
    expect(element.shadowRoot!.querySelector(".empty")!.textContent).toBe("No deck matches.");
  });
});

describe("mc-decks-list scrolling", () => {
  /** Frames a test runs by hand, so a reveal can be queued and a reset can land before it fires. */
  const frames = () => {
    const queued = new Map<number, () => void>();
    let next = 1;
    vi.stubGlobal("requestAnimationFrame", (fn: () => void) => {
      queued.set(next, fn);
      return next++;
    });
    vi.stubGlobal("cancelAnimationFrame", (id: number) => queued.delete(id));
    return () => [...queued.values()].splice(0).forEach((fn) => fn());
  };
  const rectOf = (top: number, bottom: number) => () => ({ top, bottom, height: bottom - top }) as DOMRect;

  it("moves only its own scroller to bring a revealed deck into view, once its frame comes", async () => {
    const run = frames();
    const element = await mount(list());
    const scroller = element.scroller!;
    scroller.getBoundingClientRect = rectOf(0, 100);
    const rows = [...element.shadowRoot!.querySelectorAll<HTMLElement>("mc-deck-row")];
    rows[1]!.getBoundingClientRect = rectOf(150, 230);
    const scrollInto = vi.fn();
    rows[1]!.scrollIntoView = scrollInto;
    element.model = list({ reveal: { deckId: "b", key: 1 } });
    await element.updateComplete;
    expect(scroller.scrollTop).toBe(0);
    run();
    expect(scroller.scrollTop).toBe(130);
    expect(scrollInto).not.toHaveBeenCalled();
  });

  it("drops a reveal queued for an earlier render when a newer model resets the list before the frame", async () => {
    const run = frames();
    const element = await mount(list());
    const scroller = element.scroller!;
    scroller.getBoundingClientRect = rectOf(0, 100);
    element.shadowRoot!.querySelectorAll<HTMLElement>("mc-deck-row")[1]!.getBoundingClientRect = rectOf(150, 230);
    element.model = list({ reveal: { deckId: "b", key: 1 } });
    await element.updateComplete;
    element.model = list({ reveal: { deckId: "b", key: 1 }, topKey: 1 });
    await element.updateComplete;
    run();
    expect(scroller.scrollTop).toBe(0);
  });

  it("drops a reveal still waiting when the list is detached", async () => {
    const run = frames();
    const element = await mount(list());
    const scroller = element.scroller!;
    scroller.getBoundingClientRect = rectOf(0, 100);
    element.shadowRoot!.querySelectorAll<HTMLElement>("mc-deck-row")[1]!.getBoundingClientRect = rectOf(150, 230);
    element.model = list({ reveal: { deckId: "b", key: 1 } });
    await element.updateComplete;
    element.remove();
    run();
    expect(scroller.scrollTop).toBe(0);
  });
});

describe("mc-decks-list on a short screen (#1120)", () => {
  const rectOf = (top: number, bottom: number) => () => ({ top, bottom, height: bottom - top }) as DOMRect;
  const io = (open: "paste" | "marvelcdb" | null) => ({ ...list().io, open });

  it("scrolls itself to show an Import / Export field that just opened, once, and not while it stays open", async () => {
    const element = await mount(list());
    element.getBoundingClientRect = rectOf(0, 250);
    const box = element.shadowRoot!.querySelector<HTMLElement>(".io")!;
    box.getBoundingClientRect = rectOf(180, 400);
    element.model = list({ io: io("marvelcdb") });
    await element.updateComplete;
    await (box as HTMLElement & { updateComplete: Promise<unknown> }).updateComplete;
    expect(element.scrollTop).toBe(150);
    element.scrollTop = 0;
    element.model = list({ io: { ...io("marvelcdb"), marvelcdbText: "https://marvelcdb.com/decklist/view/1" } });
    await element.updateComplete;
    await (box as HTMLElement & { updateComplete: Promise<unknown> }).updateComplete;
    expect(element.scrollTop).toBe(0);
  });

  it("leaves the section where it is when the opened field already fits", async () => {
    const element = await mount(list());
    element.getBoundingClientRect = rectOf(0, 500);
    const box = element.shadowRoot!.querySelector<HTMLElement>(".io")!;
    box.getBoundingClientRect = rectOf(180, 400);
    element.model = list({ io: io("paste") });
    await element.updateComplete;
    await (box as HTMLElement & { updateComplete: Promise<unknown> }).updateComplete;
    await Promise.resolve();
    expect(element.scrollTop).toBe(0);
  });
});
