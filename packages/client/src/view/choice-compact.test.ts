import { describe, expect, test } from "vitest";
import { askingText, cardWords, dockRoute, firstThatFits, tileGrid, usualDockHeight } from "./choice-compact.js";

describe("the compact docked sheet", () => {
  const usual = usualDockHeight({ stackedSeat: false, sourceHeight: 94, options: 2 });

  test("takes over the collapsed phone panel, and leaves a dock that already shows the choices alone", () => {
    // Dock heights measured in the game: the two that squeezed at 375x667 and 412x720, then two that did not.
    expect([236, 260].map((height) => height < usual)).toEqual([true, true]);
    expect([374, 416].map((height) => height < usual)).toEqual([false, false]);
  });

  test("lays options two to a row and scrolls rows that outrun the area", () => {
    const grid = tileGrid({ x: 0, y: 0, width: 400, height: 100 }, [48, 48, 48, 48, 48], 2);
    expect(grid.rowOf).toEqual([0, 0, 1, 1, 2]);
    expect(grid.scrolls).toBe(true);
    expect(grid.slots[1]!.x + grid.slots[1]!.width).toBeLessThanOrEqual(390);
    expect(tileGrid({ x: 0, y: 0, width: 400, height: 100 }, [48, 48], 2).scrolls).toBe(false);
  });
});

describe("the asking card's text in the compact sheet", () => {
  const counter = "When Revealed: Place 1 pursuit counter on Pursued by the Past.";
  const asks = "Then, if it has any counters on it, discard an upgrade or support you control.";
  const boost = "Boost: After this activation resolves, place 1 pursuit counter on Pursued by the Past.";
  const text = `${counter} ${asks}\n${boost}`;
  const linesOf = (words: string): number =>
    words.split("\n").reduce((lines, paragraph) => lines + Math.ceil(paragraph.length / 50), 0);

  test("is all there where it fits", () => {
    expect(askingText(text, 6, linesOf, "discard")).toBe(text);
  });

  test("gives up the other paragraph, then the sentences before the one that asks", () => {
    expect(askingText(text, 3, linesOf, "discard")).toBe(`${counter} ${asks}`);
    expect(askingText(text, 2, linesOf, "discard")).toBe(`… ${asks}`);
  });

  test("stays as printed when the action is not known or no sentence says it", () => {
    expect(askingText(text, 2, linesOf, null)).toBe(text);
    expect(askingText(text, 2, linesOf, "exhaust")).toBe(text);
  });

  test("passes over how many a deck may hold", () => {
    const asks = "Search your deck for a card and add it to your hand.";
    for (const limit of ["Max 2 per deck.", "Máximo 1 por mazo."])
      expect(askingText(`${limit} Uses (2 training counters).\n${asks}`, 2, linesOf, "deck")).toBe(asks);
  });
});

describe("how a docked decision is drawn", () => {
  const route = (strict: boolean, wordy: boolean, opened: boolean, short = true) =>
    dockRoute({ short, strict, wordy, opened });

  test("leaves a tall dock alone and draws tiles in a short one", () => {
    expect(route(false, false, false, false)).toBe("usual");
    expect(route(false, false, false)).toBe("compact");
  });

  test("opens what tiles cannot hold, and keeps a way back once collapsed", () => {
    expect([route(true, false, false), route(true, false, true)]).toEqual(["open", "reopen"]);
    expect([route(false, true, false), route(false, true, true)]).toEqual(["open", "compact"]);
  });

  test("counts a trigger window's words against the dock", () => {
    const base = { stackedSeat: false, sourceHeight: 94, options: 2 };
    expect(usualDockHeight({ ...base, contextHeight: 80 })).toBe(usualDockHeight(base) + 80);
  });
});

describe("a trigger window's words with five effects", () => {
  const effects = [1, 2, 3, 4, 5].map((n) => `If you confirm: effect ${n}`);
  const variants = [["Headline", ...effects, "Pick 1"].join("\n"), "Headline\nPick 1", "Headline"];
  const heightOf = (text: string): number => text.split("\n").length * 14;

  it("keeps all of them only where a whole tile is left", () => {
    expect(firstThatFits(variants, heightOf, 98)).toBe(0);
    expect(firstThatFits(variants, heightOf, 97)).toBe(1);
    expect(firstThatFits(variants, heightOf, 27)).toBe(2);
    expect(firstThatFits(variants, heightOf, 13)).toBeNull();
  });
});

describe("a card's text that does not fit its lines", () => {
  // One line per ten characters.
  const linesOf = (text: string): number => Math.ceil(text.length / 10);

  test("ends in an ellipsis at a whole word, within its lines", () => {
    const drawn = cardWords("Discard 1 card, then heal 1 damage from the ally.", 2, linesOf, null);
    expect(drawn).toBe("Discard 1 card, …");
    expect(linesOf(drawn)).toBeLessThanOrEqual(2);
  });

  test("is left whole, with no ellipsis, where it fits", () => {
    expect(cardWords("Draw 1 card.", 2, linesOf, null)).toBe("Draw 1 card.");
  });
});
