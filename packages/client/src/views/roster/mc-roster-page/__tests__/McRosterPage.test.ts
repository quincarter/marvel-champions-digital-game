// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import { findAll, mount, row, wordsOf } from "../../../../components/roster/test-support.js";
import type { RosterEvent, RosterSeatModel } from "../../../../components/roster/roster.types.js";
import type { McRosterPage } from "../mc-roster-page.js";
import type { RosterPageModel } from "../mc-roster-page.types.js";
import "../mc-roster-page.js";

afterEach(() => document.body.replaceChildren());

const seat = (number: number, empty = false): RosterSeatModel => ({
  number,
  stop: `seat-${number}`,
  empty,
  emptyLabel: `+ Seat #${number}`,
  cardId: empty ? "" : "01001a",
  picture: null,
  name: empty ? "" : "Spider-Man",
  deckName: null,
  aspects: "Justice · starter deck",
  illegal: null,
  teamUp: null,
});

const model = (phone: boolean, picker = false): RosterPageModel => ({
  phone,
  topBar: { backLabel: "◂ Cover", backName: "Cover", title: "Sign the roster", right: "Expert", backGlyph: null },
  art: null,
  banner: "Whoever signs here is on the cast",
  pairs: [],
  seats: [seat(1), seat(2), seat(3, true), seat(4, true)],
  note: {
    locked: { word: "Locked", detail: "Hero identity, whole campaign." },
    free: { word: "Free", detail: "Aspects and deck, between issues." },
    cast: null,
  },
  sign: { label: "Sign & open issue #1", enabled: true, reason: null, glyph: null },
  error: null,
  picker: picker
    ? {
        seat: 2,
        title: "Seat #2",
        closeLabel: "Close",
        remove: "Remove from this seat",
        search: { value: "", placeholder: "Search", clearLabel: "Clear" },
        note: null,
        decks: null,
        entries: [row],
      }
    : null,
});

const stops = (el: Element): string[] =>
  findAll(el, "[data-stop]")
    .map((node) => node.getAttribute("data-stop") ?? "")
    .sort();

describe("mc-roster-page", () => {
  it("draws the banner, four seats, the note and the sign button, each a stop", async () => {
    const el = await mount("mc-roster-page", { model: model(false) });
    expect(wordsOf(el)).toContain("WHOEVER SIGNS HERE IS ON THE CAST");
    expect(stops(el)).toEqual(["back", "cta", "seat-1", "seat-2", "seat-3", "seat-4"]);
    expect(findAll(el, "mc-roster-picker")).toHaveLength(0);
  });

  it("draws the deck picker over the page while one is open", async () => {
    const el = await mount<McRosterPage>("mc-roster-page", { model: model(true, true) });
    expect(el.hasAttribute("phone")).toBe(true);
    expect(el.picker).not.toBeNull();
    expect(stops(el)).toContain("pick-close");
    expect(stops(el)).toContain("pick-deck:deck-1");
  });

  it("isolates the page behind the open picker: inert, the focus inside the dialog, and back on the seat that opened it", async () => {
    const el = await mount<McRosterPage>("mc-roster-page", { model: model(false) });
    const inertParts = (): string[] =>
      ["mc-top-bar", ".body", ".bar"].filter((selector) =>
        el.shadowRoot!.querySelector(selector)?.hasAttribute("inert"),
      );
    expect(inertParts()).toEqual([]);
    el.model = model(false, true);
    await el.updateComplete;
    await el.picker!.updateComplete;
    await Promise.resolve();
    expect(inertParts()).toEqual(["mc-top-bar", ".body", ".bar"]);
    const dialog = el.picker!.shadowRoot!.querySelector("[role='dialog']");
    expect(dialog?.getAttribute("aria-modal")).toBe("true");
    expect(el.picker!.shadowRoot!.activeElement ?? document.activeElement).toBeTruthy();
    el.model = model(false);
    await el.updateComplete;
    expect(inertParts()).toEqual([]);
    expect(el.picker).toBeNull();
  });

  it("does not move the focus into a dialog that was closed and reopened while it was waiting to render", async () => {
    const el = await mount<McRosterPage>("mc-roster-page", { model: model(false) });
    el.model = model(false, true);
    await el.updateComplete;
    const first = el.picker!;
    // Closed and reopened before the first dialog's focus callback ran.
    el.model = model(false);
    await el.updateComplete;
    el.model = model(false, true);
    await el.updateComplete;
    const second = el.picker!;
    let focusedFirst = 0;
    first.focusFirst = () => void focusedFirst++;
    await Promise.resolve();
    await second.updateComplete;
    await Promise.resolve();
    expect(focusedFirst).toBe(0);
  });

  it("raises one typed event for a seat, for Back and for the sign button", async () => {
    const el = await mount("mc-roster-page", { model: model(false) });
    const seen: RosterEvent[] = [];
    el.addEventListener("mc-roster", (event) => seen.push((event as CustomEvent<RosterEvent>).detail));
    findAll(el, "[data-stop='seat-2']")[0]!.click();
    findAll(el, "[data-stop='back']")[0]!.click();
    findAll(el, "[data-stop='cta']")[0]!.click();
    expect(seen).toEqual([{ type: "seat", number: 2 }, { type: "back" }, { type: "cta" }]);
  });

  it("presses nothing from a sign button that cannot be pressed", async () => {
    const base = model(false);
    const el = await mount("mc-roster-page", {
      model: { ...base, sign: { ...base.sign, enabled: false, reason: "Seat at least one hero." } },
    });
    const seen: RosterEvent[] = [];
    el.addEventListener("mc-roster", (event) => seen.push((event as CustomEvent<RosterEvent>).detail));
    findAll(el, "[data-stop='cta']")[0]!.click();
    expect(seen).toEqual([]);
  });
});
