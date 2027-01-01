import { describe, expect, it } from "vitest";
import type { SeatModel } from "../../../components/seats/seats.types.js";
import { teamHeroesOf, teamModelOf, teamStatusOf, teamSummaryOf } from "../seats-team-model.js";

const seat = (index: number, over: Partial<SeatModel> = {}): SeatModel => ({
  index,
  deckId: null,
  frame: "empty",
  label: `SEAT ${index + 1}`,
  name: null,
  meta: null,
  empty: "Empty",
  picture: null,
  clearLabel: null,
  ...over,
});

const hero = (index: number, name: string, over: Partial<SeatModel> = {}): SeatModel =>
  seat(index, {
    deckId: `deck-${index}`,
    frame: "filled",
    name,
    picture: { src: `${name}.jpg` },
    cardId: `card-${index}`,
    clearLabel: "Clear",
    ...over,
  });

describe("team bubble model", () => {
  it("says no heroes and which seat is picking on a blank table", () => {
    const seats = [seat(0, { frame: "activeEmpty" }), seat(1), seat(2), seat(3)];
    expect(teamSummaryOf(seats)).toBe("No heroes yet · Seat 1 is picking");
  });

  it("lists the seated heroes and the next seat to pick", () => {
    const seats = [hero(0, "Spider-Man"), hero(1, "Iron Man"), seat(2, { frame: "activeEmpty" }), seat(3)];
    expect(teamSummaryOf(seats)).toBe("Spider-Man + Iron Man · Seat 3 is picking");
  });

  it("says editing when the active seat already has a hero, and nothing when none is active", () => {
    expect(teamSummaryOf([hero(0, "Hulk", { frame: "activeFilled" }), seat(1), seat(2), seat(3)])).toBe(
      "Hulk · Editing seat 1",
    );
    expect(teamSummaryOf([hero(0, "Hulk"), seat(1)])).toBe("Hulk");
  });

  it("gives an avatar per seat: the hero art and card for a filled seat, a numbered empty slot otherwise", () => {
    const team = teamModelOf([hero(0, "Hulk"), seat(1, { frame: "activeEmpty" }), seat(2), seat(3)], false);
    expect(team.open).toBe(false);
    expect(team.action).toBe("Edit seats ▾");
    expect(team.avatars.map((a) => [a.number, a.frame, a.cardId, a.picture !== null, a.label])).toEqual([
      ["1", "filled", "card-0", true, "Seat 1: Hulk"],
      ["2", "activeEmpty", null, false, "Seat 2: empty"],
      ["3", "empty", null, false, "Seat 3: empty"],
      ["4", "empty", null, false, "Seat 4: empty"],
    ]);
  });

  it("names the asked seat's deck shut or picking, and not editing a seat, unasked or with none to name (#1827)", () => {
    const seats = [hero(0, "Hulk", { deck: "Smash" }), hero(1, "Iron Man"), seat(2, { frame: "activeEmpty" })];
    expect(teamModelOf(seats, false, 0).deck).toBe("Hulk · Smash");
    expect(teamModelOf(seats, true, 0).deck).toBe("Hulk · Smash");
    expect(teamModelOf([hero(0, "Hulk", { deck: "Smash", frame: "activeFilled" })], true, 0).deck).toBeNull();
    expect(teamModelOf(seats, false).deck).toBeNull();
    expect(teamModelOf(seats, false, 1).deck).toBeNull();
  });

  it("keeps the status and the heroes apart, so a long list never costs the status", () => {
    const long = ["Ms. Marvel (Kamala Khan)", "Capitan Marvel (Carol Danvers)", "Spider-Man (Miles Morales)"];
    const seats = [...long.map((name, index) => hero(index, name)), seat(3, { frame: "activeEmpty" })];
    expect(teamStatusOf(seats)).toBe("Seat 4 is picking");
    expect(teamHeroesOf(seats)).toBe(long.join(" + "));
    const team = teamModelOf(seats, false);
    expect(team.status).toBe("Seat 4 is picking");
    expect(team.heroes).toBe(long.join(" + "));
    expect(teamStatusOf([seat(0), seat(1)])).toBeNull();
  });

  it("words the action as Done while open", () => {
    expect(teamModelOf([seat(0)], true).action).toBe("Done ▴");
  });
});
