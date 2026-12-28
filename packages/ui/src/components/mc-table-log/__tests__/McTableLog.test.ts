import { afterEach, describe, expect, it, vi } from "vitest";
import "../mc-table-log.js";
import { stop, tap } from "../../../shared/test-tap.js";
import type { TableLogAct, TableLogGroup, TableLogRow, TableLogWords } from "../mc-table-log.types.js";

type Log = HTMLElementTagNameMap["mc-table-log"];

const words: TableLogWords = {
  heading: "Game log",
  close: "Close",
  empty: "Nothing yet.",
  emptyFilter: "Nothing of this kind.",
  newer: "{count} newer",
  latest: "latest",
  undo: "Go back to here",
  filters: { all: "All", damage: "Damage", threat: "Threat", cards: "Cards" },
  filtersLabel: "Show",
  statusNames: { stunned: "Stunned" },
};

const row = (id: string, extra: Partial<TableLogRow> = {}): TableLogRow => ({
  id,
  text: `Row ${id}`,
  lead: 0,
  tags: [],
  voice: "player",
  picture: null,
  amount: null,
  sum: null,
  kinds: [],
  undo: null,
  ...extra,
});

const amount = (text: string) => ({ kind: "damage" as const, text, label: `${text} damage` });
const group = (id: string, ...rows: TableLogRow[]): TableLogGroup => ({ id, heading: `Heading ${id}`, rows });
const picture = (cardId: string) => ({ card: { cardId }, source: { src: null } });

/** A row with every kind of control: picture, a name in the words, a name in the sum, undo. */
const full = (id: string): TableLogRow =>
  row(id, {
    text: "Rhino hit you.",
    lead: 14,
    cards: [{ start: 0, end: 5, cardId: "rhino" }],
    picture: picture("rhino"),
    amount: amount("-4"),
    sum: {
      rows: [{ label: "Charge", value: "+3", card: { cardId: "charge" } }],
      total: { label: "Damage to you", value: "4" },
    },
    kinds: ["damage"],
    undo: `key-${id}`,
  });

async function mounted(groups: readonly TableLogGroup[], extra: Partial<Log> = {}): Promise<Log> {
  const log = document.createElement("mc-table-log");
  Object.assign(log, { words, groups, ...extra });
  document.body.append(log);
  await log.updateComplete;
  return log;
}

const all = (log: Log, selector: string): HTMLElement[] => [...log.shadowRoot!.querySelectorAll<HTMLElement>(selector)];
const one = (log: Log, selector: string): HTMLElement => all(log, selector)[0]!;
const ids = (log: Log): string[] => all(log, ".row").map((each) => each.dataset.id!);

function acts(log: Log): TableLogAct[] {
  const out: TableLogAct[] = [];
  log.addEventListener("mc-table-log", (event) => out.push(event.detail));
  return out;
}

async function choose(log: Log, name: string): Promise<void> {
  tap(stop(log, `filter:${name}`));
  await log.updateComplete;
}

/** A scroll viewport over rows 100px apart: happy-dom does no layout. */
function scrolled(log: Log, top: number): { top: number; height: number; view: number } {
  const state = { top, height: 1000, view: 250 };
  const scroller = log.scroller!;
  Object.defineProperty(scroller, "scrollHeight", { configurable: true, get: () => state.height });
  Object.defineProperty(scroller, "clientHeight", { configurable: true, get: () => state.view });
  Object.defineProperty(scroller, "scrollTop", {
    configurable: true,
    get: () => state.top,
    set: (value: number) => {
      state.top = value;
    },
  });
  // The log takes this box as its own before the list is scrolled in it.
  log.scrollToLatest();
  state.top = top;
  return state;
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  document.body.replaceChildren();
});

describe("mc-table-log", () => {
  it("draws the headings, rows, bold lead, amount and sum", async () => {
    const log = await mounted([group("a", full("1")), group("b", row("2", { lead: 3 }))]);
    expect(one(log, "h2").textContent).toBe("Game log");
    expect(all(log, ".heading").map((each) => each.textContent)).toEqual(["Heading a", "Heading b"]);
    expect(ids(log)).toEqual(["1", "2"]);
    expect(all(log, ".lead").map((each) => each.textContent)).toEqual(["Rhino hit you.", "Row"]);
    expect(all(log, ".text")[0]!.textContent).toBe("Rhino hit you.");
    expect(all(log, ".text")[1]!.textContent).toBe("Row 2");
    expect(one(log, ".amount").textContent).toBe("-4");
    expect(one(log, ".amount").getAttribute("aria-label")).toBe("-4 damage");
    expect(one(log, ".amount").dataset.kind).toBe("damage");
    expect(all(log, ".sum-row").map((each) => each.textContent!.replace(/\s+/g, " ").trim())).toEqual([
      "Charge+3",
      "Damage to you4",
    ]);
  });

  it("keeps a filter's rows, hides headings it empties, and marks the pressed filter", async () => {
    const log = await mounted([
      group("a", row("1", { kinds: ["threat"] }), row("2", { kinds: ["damage", "cards"] })),
      group("b", row("3", { kinds: ["threat"] })),
    ]);
    await choose(log, "damage");
    expect(ids(log)).toEqual(["2"]);
    expect(all(log, ".heading").map((each) => each.textContent)).toEqual(["Heading a"]);
    expect(all(log, ".filter").map((each) => each.getAttribute("aria-pressed"))).toEqual([
      "false",
      "true",
      "false",
      "false",
    ]);
    expect(one(log, ".filters").getAttribute("aria-label")).toBe("Show");
    await choose(log, "all");
    expect(ids(log)).toEqual(["1", "2", "3"]);
  });

  it("says an empty log and an empty filter apart", async () => {
    const log = await mounted([group("a")]);
    expect(one(log, ".empty").textContent).toBe("Nothing yet.");
    log.groups = [group("a", row("1"))];
    await log.updateComplete;
    await choose(log, "cards");
    expect(one(log, ".empty").textContent).toBe("Nothing of this kind.");
    expect(all(log, ".heading")).toEqual([]);
  });

  it("sends undo, close and action, from a tap, a synthesized click and Enter", async () => {
    const log = await mounted([group("a", full("1"))], { actionLabel: "Villain phase" });
    const sent = acts(log);
    tap(stop(log, "undo:key-1"));
    stop(log, "close").click();
    stop(log, "undo:key-1").dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    one(log, ".action").dispatchEvent(new CustomEvent("mc-press"));
    expect(sent).toEqual([
      { type: "undo", key: "key-1" },
      { type: "close" },
      { type: "undo", key: "key-1" },
      { type: "action" },
    ]);
    expect(stop(log, "undo:key-1").getAttribute("aria-label")).toBe("Go back to here");
  });

  it("sends nothing for the lift that ends a swipe over undo", async () => {
    const log = await mounted([group("a", full("1"))]);
    const sent = acts(log);
    const undo = stop(log, "undo:key-1");
    const at = (type: string, y: number) =>
      new PointerEvent(type, { bubbles: true, composed: true, clientX: 5, clientY: y, pointerId: 1, button: 0 });
    // A finger that lands elsewhere and lifts here, then one that drags from here.
    undo.dispatchEvent(at("pointerup", 5));
    undo.dispatchEvent(at("pointerdown", 80));
    undo.dispatchEvent(at("pointerup", 5));
    // The list scrolled under a finger that did not move.
    const state = scrolled(log, 0);
    undo.dispatchEvent(at("pointerdown", 5));
    state.top = 40;
    undo.dispatchEvent(at("pointerup", 5));
    expect(sent).toEqual([]);
  });

  it("opens the card of the picture, a name in the words and a name in the sum, and hovers them", async () => {
    const log = await mounted([group("a", full("1"))]);
    const seen: string[] = [];
    for (const type of ["mc-card-inspect", "mc-card-hover", "mc-card-hover-end"] as const) {
      document.body.addEventListener(type, (event) => seen.push(`${type} ${event.detail.cardId}`));
    }
    const [name, charge] = all(log, ".card");
    tap(one(log, "button.pic"));
    tap(name!);
    tap(charge!);
    charge!.dispatchEvent(new PointerEvent("pointerenter", { pointerType: "mouse" }));
    charge!.dispatchEvent(new PointerEvent("pointerleave", { pointerType: "mouse" }));
    expect(seen).toEqual([
      "mc-card-inspect rhino",
      "mc-card-inspect rhino",
      "mc-card-inspect charge",
      "mc-card-hover charge",
      "mc-card-hover-end charge",
    ]);
  });

  it("walks a row sideways, up to the filters and back", async () => {
    const log = await mounted([group("a", row("0", { undo: "z" }), full("1"))], { cue: true });
    const at = () => log.cuedCard?.dataset.stop ?? log.cuedCard?.dataset.control;
    expect(at()).toBe("undo:key-1");
    expect(log.moveCue(1)).toBe(false);
    log.moveCue(-1);
    expect(log.cuedCard?.dataset.card).toBe("charge");
    log.moveCue(-1);
    expect(log.cuedCard?.dataset.card).toBe("rhino");
    expect(at()).toBe("name");
    log.moveCue(-1);
    expect(at()).toBe("picture");
    log.moveCue(-1);
    expect(at()).toBe("filter:all");
    expect(log.moveCue(-1)).toBe(false);
    expect(log.moveCueRow(-1)).toBe(false);
    for (let step = 0; step < 3; step += 1) log.moveCue(1);
    expect(at()).toBe("filter:cards");
    expect(log.moveCue(1)).toBe(true);
    expect(at()).toBe("picture");
  });

  it("walks rows up and down, leaving at either end, and presses what it marks", async () => {
    const log = await mounted([group("a", row("1", { undo: "a" }), row("2"), row("3", { undo: "b" }))], { cue: true });
    const sent = acts(log);
    const at = () => log.cuedCard?.dataset.stop;
    expect(at()).toBe("undo:b");
    expect(log.moveCueRow(1)).toBe(false);
    expect(log.moveCueRow(-1)).toBe(true);
    // Row 2 has no control: the step goes over it.
    expect(at()).toBe("undo:a");
    log.moveCueRow(-1);
    expect(at()).toBe("filter:all");
    log.moveCueRow(1);
    expect(at()).toBe("undo:a");
    expect(log.inspectCued()).toBe(true);
    expect(sent).toEqual([{ type: "undo", key: "a" }]);
    log.cue = false;
    await log.updateComplete;
    expect(log.cuedCard).toBeNull();
    expect(log.inspectCued()).toBe(false);
  });

  it("scrolls a stepped row into view and re-marks when a scroll takes the mark out, but keeps a filter", async () => {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const scroller = this.closest(".scroller");
      if (this.matches(".scroller")) return new DOMRect(0, 0, 300, 250);
      if (!scroller) return new DOMRect(0, -100, 40, 40);
      const rows = [...scroller.querySelectorAll(".row")];
      const index = rows.indexOf(this.closest(".row")!);
      return new DOMRect(0, index * 100 - scroller.scrollTop, 300, 100);
    });
    const rows = Array.from({ length: 10 }, (_, index) => row(`${index}`, { undo: `${index}` }));
    const log = await mounted([group("a", ...rows)]);
    const state = scrolled(log, 750);
    log.cue = true;
    await log.updateComplete;
    expect(log.cuedCard?.dataset.stop).toBe("undo:9");
    for (let step = 0; step < 3; step += 1) log.moveCueRow(-1);
    expect(log.cuedCard?.dataset.stop).toBe("undo:6");
    expect(state.top).toBe(600);
    state.top = 0;
    log.scroller!.dispatchEvent(new Event("scroll"));
    expect(log.cuedCard?.dataset.stop).toBe("undo:1");
    log.moveCueRow(-1);
    log.moveCueRow(-1);
    log.scroller!.dispatchEvent(new Event("scroll"));
    expect(log.cuedCard?.dataset.stop).toBe("filter:all");
  });

  it("follows the newest row, shows what is below once scrolled up, and goes back", async () => {
    const log = await mounted([group("a", row("1"), row("2"))]);
    const state = scrolled(log, 750);
    log.groups = [group("a", row("1"), row("2"), row("3"))];
    state.height = 1100;
    await log.updateComplete;
    expect(state.top).toBe(1100);
    state.top = 0;
    log.scroller!.dispatchEvent(new Event("scroll"));
    await log.updateComplete;
    expect(log.following).toBe(false);
    expect(one(log, ".newer")).toBeDefined();
    log.groups = [group("a", row("1"), row("2"), row("3"), row("4"))];
    await log.updateComplete;
    expect(state.top).toBe(0);
    tap(one(log, ".newer"));
    await log.updateComplete;
    expect(log.following).toBe(true);
    expect(all(log, ".newer")).toEqual([]);
  });

  it("stays on the newest row when the list's box changes, as when a phone is turned", async () => {
    const log = await mounted([group("a", row("1"), row("2"), row("3"))]);
    const state = scrolled(log, 750);
    // Taller, and scrolled by the browser before the new size is reported.
    state.view = 400;
    state.top = 300;
    log.scroller!.dispatchEvent(new Event("scroll"));
    expect(log.following).toBe(true);
    expect(state.top).toBe(1000);
    // The same box: that scroll is the player's.
    state.top = 300;
    log.scroller!.dispatchEvent(new Event("scroll"));
    expect(log.following).toBe(false);
  });

  it("stays on the newest row when rows turn out taller than the browser first took them for", async () => {
    const log = await mounted([group("a", row("1"), row("2"), row("3"))]);
    const state = scrolled(log, 750);
    log.scrollToLatest();
    state.height = 1060;
    log.scroller!.dispatchEvent(new Event("scroll"));
    expect(log.following).toBe(true);
    expect(state.top).toBe(1060);
  });

  /** Items 100px apart. */
  const laidOut = () =>
    vi.spyOn(HTMLElement.prototype, "offsetTop", "get").mockImplementation(function (this: HTMLElement) {
      const items = [...(this.closest(".list")?.querySelectorAll(".heading, .row") ?? [])];
      return Math.max(items.indexOf(this), 0) * 100;
    });
  const make = (from: number, to: number) => [
    group("a", ...Array.from({ length: to - from }, (_, index) => row(`${from + index}`))),
  ];

  it("keeps the reader's place when old rows are trimmed", async () => {
    laidOut();
    const log = await mounted(make(0, 10));
    // Row 3 is the fifth item (after the heading): 60px of the list's top above it.
    const state = scrolled(log, 340);
    log.scroller!.dispatchEvent(new Event("scroll"));
    log.groups = make(2, 12);
    await log.updateComplete;
    expect(state.top).toBe(140);
  });

  it("goes to the next row left when the row being read was trimmed, and to the newest when all from it on were undone", async () => {
    laidOut();
    const log = await mounted(make(0, 10));
    const state = scrolled(log, 340);
    log.scroller!.dispatchEvent(new Event("scroll"));
    log.groups = make(5, 12);
    await log.updateComplete;
    expect(state.top).toBe(100);
    log.scroller!.dispatchEvent(new Event("scroll"));
    // Row 5 is the first in view: pressing its undo takes it and everything after it away.
    log.groups = [group("old", row("4"))];
    state.height = 200;
    await log.updateComplete;
    expect(state.top).toBe(200);
    expect(log.following).toBe(true);
  });

  it("counts the rows below the view on its chip", async () => {
    laidOut();
    const log = await mounted(make(0, 10));
    // The heading and rows 0 to 3 are in view or begun.
    scrolled(log, 240);
    log.scroller!.dispatchEvent(new Event("scroll"));
    await log.updateComplete;
    expect(one(log, ".newer").textContent!.trim()).toBe("6 newer");
  });

  it("lands on the newest row when the filter changes", async () => {
    const log = await mounted([group("a", row("1", { kinds: ["damage"] }), row("2", { kinds: ["damage"] }))]);
    const state = scrolled(log, 0);
    log.scroller!.dispatchEvent(new Event("scroll"));
    await choose(log, "damage");
    expect(state.top).toBe(1000);
    expect(log.following).toBe(true);
  });

  const entering = (log: Log): string[] => all(log, ".row.enter").map((each) => each.dataset.id!);
  const delays = (log: Log): string[] =>
    all(log, ".row.enter").map((each) => each.style.getPropertyValue("--table-log-delay"));

  it("slides in only appended rows, staggered to a limit, and takes the class off again", async () => {
    vi.useFakeTimers();
    const rows = Array.from({ length: 9 }, (_, index) => row(`${index}`));
    const log = await mounted([group("a", rows[0]!)]);
    expect(entering(log)).toEqual([]);
    log.groups = [group("a", ...rows)];
    await log.updateComplete;
    expect(entering(log)).toEqual(["1", "2", "3", "4", "5", "6", "7", "8"]);
    expect(delays(log)).toEqual(["0ms", "40ms", "80ms", "120ms", "160ms", "200ms", "200ms", "200ms"]);
    vi.advanceTimersByTime(1000);
    expect(entering(log)).toEqual([]);
  });

  it("does not move for a filter, another language, a taken-back move, or with still", async () => {
    const one_ = row("1", { kinds: ["damage"], amount: amount("-1") });
    const two = row("2", { kinds: ["damage"] });
    const log = await mounted([group("a", one_, two)]);
    await choose(log, "damage");
    await choose(log, "all");
    expect(entering(log)).toEqual([]);
    log.words = { ...words, heading: "Registro" };
    log.groups = [group("a", one_, two, row("3"))];
    await log.updateComplete;
    expect(entering(log)).toEqual([]);
    // The newest rows are gone: a move was taken back.
    log.groups = [group("a", one_)];
    await log.updateComplete;
    expect(entering(log)).toEqual([]);
    log.still = true;
    log.groups = [group("a", one_, row("9"))];
    await log.updateComplete;
    expect(entering(log)).toEqual([]);
  });

  it("slides in an attack's result, which takes the place of the rows that led to it", async () => {
    const log = await mounted([group("a", row("1"), row("start"), row("boost"))]);
    log.groups = [group("a", row("1"), full("result"))];
    await log.updateComplete;
    expect(entering(log)).toEqual(["result"]);
  });

  it("still slides when the client hands equal words anew, and pops a changed number without sliding", async () => {
    const log = await mounted([group("a", row("1", { amount: amount("-1") }))]);
    log.words = { ...words };
    log.groups = [group("a", row("1", { amount: amount("-2") }), row("2"))];
    await log.updateComplete;
    expect(entering(log)).toEqual(["2"]);
    expect(one(log, '.row[data-id="1"] .amount').classList.contains("pop")).toBe(true);
  });
});
