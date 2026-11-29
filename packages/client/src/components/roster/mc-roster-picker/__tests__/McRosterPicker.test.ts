// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { find, findAll, mount, press, row, wordsOf } from "../../test-support.js";
import type { RosterEvent, RosterPickerModel } from "../../roster.types.js";
import type { McRosterPicker } from "../McRosterPicker.js";
import "../mc-roster-picker.js";

afterEach(() => document.body.replaceChildren());

const model: RosterPickerModel = {
  seat: 2,
  title: "Seat #2",
  closeLabel: "Close",
  remove: "Remove from this seat",
  search: { value: "", placeholder: "Search heroes", clearLabel: "Clear" },
  note: null,
  decks: null,
  entries: [
    { kind: "heading", text: "Available heroes" },
    row,
    { ...row, stop: "pick-deck:deck-2", deckId: "deck-2", name: "Captain Marvel" },
  ],
};

const events = (el: HTMLElement): RosterEvent[] => {
  const seen: RosterEvent[] = [];
  el.addEventListener("mc-roster", (event) => seen.push((event as CustomEvent<RosterEvent>).detail));
  return seen;
};

describe("mc-roster-picker", () => {
  it("is the whole route: close, remove, the field, then the rows", async () => {
    const el = await mount("mc-roster-picker", { model });
    const keys = findAll(el, "[data-stop]").map((node) => node.getAttribute("data-stop"));
    expect(keys.sort()).toEqual(["pick-close", "pick-deck:deck-1", "pick-deck:deck-2", "pick-remove", "pick-search"]);
    expect(wordsOf(el)).toContain("SEAT #2");
  });

  it("closes on the close button and removes the hero from the seat", async () => {
    const el = await mount("mc-roster-picker", { model });
    const seen = events(el);
    press(find(el, "[data-stop='pick-close']")!);
    press(find(el, "[data-stop='pick-remove']")!);
    expect(seen).toEqual([{ type: "close-picker" }, { type: "remove-seat" }]);
  });

  it("seats the deck of the row pressed, and inspects the hero of a held one", async () => {
    const el = await mount("mc-roster-picker", { model });
    const seen = events(el);
    const rows = findAll<HTMLElement & { press(): void; inspect(): void }>(el, "mc-roster-pick-row");
    rows[1]!.press();
    rows[0]!.inspect();
    expect(seen).toEqual([
      { type: "pick", deckId: "deck-2" },
      { type: "inspect", cardId: "01001a" },
    ]);
  });

  it("relays the search text as one typed event, and leaves out the remove button for an empty seat", async () => {
    const el = await mount("mc-roster-picker", { model: { ...model, remove: null } });
    const seen = events(el);
    find(el, "mc-search-field")!.dispatchEvent(
      new CustomEvent("mc-search", { detail: { value: "spider" }, bubbles: true, composed: true }),
    );
    expect(seen).toEqual([{ type: "search", value: "spider" }]);
    expect(find(el, "[data-stop='pick-remove']")).toBeNull();
  });

  it("keeps a deck's stop through a reorder and a filter, so the route's focus never lands on another deck", async () => {
    const other = { ...row, stop: "pick-deck:deck-2", deckId: "deck-2", name: "Captain Marvel" };
    const el = await mount<McRosterPicker>("mc-roster-picker", { model: { ...model, entries: [row, other] } });
    const stopOf = (deckId: string): string | null =>
      findAll<HTMLElement & { model: { deckId: string } }>(el, "mc-roster-pick-row")
        .find((node) => node.model.deckId === deckId)
        ?.getAttribute("data-stop") ?? null;
    expect(stopOf("deck-2")).toBe("pick-deck:deck-2");
    el.model = { ...model, entries: [other, row] };
    await el.updateComplete;
    expect(stopOf("deck-2")).toBe("pick-deck:deck-2");
    expect(stopOf("deck-1")).toBe("pick-deck:deck-1");
    el.model = { ...model, entries: [other] };
    await el.updateComplete;
    expect(stopOf("deck-2")).toBe("pick-deck:deck-2");
    expect(stopOf("deck-1")).toBeNull();
  });

  it("says the saved decks are being read, or could not be, and offers Try again only for the failure", async () => {
    const reading = await mount("mc-roster-picker", {
      model: { ...model, decks: { status: "loading", message: "Reading your saved decks…", retryLabel: "Try again" } },
    });
    expect(wordsOf(reading)).toContain("Reading your saved decks…");
    expect(find(reading, "[data-stop='pick-retry']")).toBeNull();
    const failed = await mount("mc-roster-picker", {
      model: {
        ...model,
        decks: { status: "failed", message: "Could not read your saved decks.", retryLabel: "Try again" },
      },
    });
    const seen = events(failed);
    expect(find(failed, "[role='alert']")).not.toBeNull();
    press(find(failed, "[data-stop='pick-retry']")!);
    expect(seen).toEqual([{ type: "retry-decks" }]);
  });

  it("closes on a tap on the scrim", async () => {
    const el = await mount("mc-roster-picker", { model });
    const seen = events(el);
    find(el, ".scrim")!.click();
    expect(seen).toEqual([{ type: "close-picker" }]);
  });
});
