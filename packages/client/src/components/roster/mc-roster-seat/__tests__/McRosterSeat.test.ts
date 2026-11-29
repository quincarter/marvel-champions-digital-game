// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { find, mount, wordsOf } from "../../test-support.js";
import type { RosterSeatModel } from "../../roster.types.js";
import "../mc-roster-seat.js";

afterEach(() => document.body.replaceChildren());

const filled: RosterSeatModel = {
  number: 2,
  stop: "seat-2",
  empty: false,
  emptyLabel: "+ Seat #2",
  cardId: "01001a",
  picture: null,
  name: "Captain Marvel",
  deckName: "My Aggro deck",
  aspects: "Aggression + Leadership",
  illegal: null,
  teamUp: null,
};

describe("mc-roster-seat", () => {
  it("shows the hero, the deck's own name and the aspects, with the number at the corner", async () => {
    const el = await mount("mc-roster-seat", { model: filled });
    const words = wordsOf(el);
    expect(words).toContain("#2");
    expect(words).toContain("CAPTAIN MARVEL");
    expect(words).toContain("My Aggro deck");
    expect(words).toContain("AGGRESSION + LEADERSHIP");
    expect(find(el, "mc-card-art")?.getAttribute("card-id")).toBe("01001a");
  });

  it("is a seat press that opens the picker, and a hold that inspects the hero", async () => {
    const el = await mount<HTMLElement & { press(): void; inspect(): void }>("mc-roster-seat", { model: filled });
    expect(el.getAttribute("data-stop")).toBe("seat-2");
    const seen: unknown[] = [];
    el.addEventListener("mc-pressed", (event) => seen.push((event as CustomEvent<{ action: unknown }>).detail.action));
    el.press();
    el.inspect();
    expect(seen).toEqual([
      { type: "seat", number: 2 },
      { type: "inspect", cardId: "01001a" },
    ]);
  });

  it("says ILLEGAL and the Team-Up tag in words", async () => {
    const el = await mount("mc-roster-seat", { model: { ...filled, illegal: "Illegal", teamUp: "Team-Up" } });
    expect(wordsOf(el)).toContain("ILLEGAL");
    expect(wordsOf(el)).toContain("TEAM-UP");
  });

  it("draws an empty seat as its label, with no inspect", async () => {
    const el = await mount<HTMLElement & { inspect(): void }>("mc-roster-seat", {
      model: { ...filled, empty: true, cardId: "", name: "" },
    });
    expect(wordsOf(el)).toBe("+ SEAT #2");
    const seen: unknown[] = [];
    el.addEventListener("mc-pressed", (event) => seen.push(event));
    el.inspect();
    expect(seen).toEqual([]);
  });
});
