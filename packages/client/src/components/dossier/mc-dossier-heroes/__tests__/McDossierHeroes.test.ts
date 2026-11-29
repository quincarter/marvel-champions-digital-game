// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { findAll, hero, mount, seatSwitch, stopsOf, wordsOf } from "../../test-support.js";
import "../mc-dossier-heroes.js";

afterEach(() => document.body.replaceChildren());

const model = {
  seats: [seatSwitch, { ...seatSwitch, number: 3, stop: "seat:3", selected: false, name: "Gamora", label: "Seat #3" }],
  hero,
};

describe("mc-dossier-heroes", () => {
  it("lists the seats as stops, marks the chosen one pressed, and draws the hero beside them", async () => {
    const el = await mount("mc-dossier-heroes", { model });
    expect(stopsOf(el)).toEqual(["seat:2", "seat:3"]);
    const seats = findAll(el, "mc-dossier-seat");
    expect(seats[0]!.getAttribute("aria-pressed")).toBe("true");
    expect(seats[1]!.getAttribute("aria-pressed")).toBe("false");
    expect(wordsOf(el)).toContain("HAWKEYE");
    expect(wordsOf(el)).toContain("Campaign cards");
  });

  it("stacks as bare seat buttons over one scrolling panel", async () => {
    const el = await mount("mc-dossier-heroes", { model, stacked: true });
    expect(el.hasAttribute("stacked")).toBe(true);
    expect(findAll(el, "mc-dossier-seat").every((seat) => seat.hasAttribute("compact"))).toBe(true);
    expect(wordsOf(el)).toContain("SEAT #3");
  });

  it("shows only the seats when the chosen seat has no hero", async () => {
    const el = await mount("mc-dossier-heroes", { model: { ...model, hero: null } });
    expect(findAll(el, "mc-dossier-hero")).toHaveLength(0);
    expect(stopsOf(el)).toHaveLength(2);
  });
});
