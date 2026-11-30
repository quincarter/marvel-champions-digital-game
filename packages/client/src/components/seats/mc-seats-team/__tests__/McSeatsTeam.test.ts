// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "../mc-seats-team.js";
import type { McSeatsTeam } from "../McSeatsTeam.js";
import type { SeatsEvent, SeatsTeamModel } from "../../seats.types.js";

afterEach(() => document.body.replaceChildren());

const team = (over: Partial<SeatsTeamModel> = {}): SeatsTeamModel => ({
  open: false,
  avatars: [
    {
      index: 0,
      frame: "filled",
      number: "1",
      picture: { src: "spidey.jpg" },
      cardId: "01001a",
      label: "Seat 1: Spider-Man",
    },
    { index: 1, frame: "activeEmpty", number: "2", picture: null, cardId: null, label: "Seat 2: empty" },
    { index: 2, frame: "empty", number: "3", picture: null, cardId: null, label: "Seat 3: empty" },
    { index: 3, frame: "empty", number: "4", picture: null, cardId: null, label: "Seat 4: empty" },
  ],
  summary: "Spider-Man · Seat 2 is picking",
  action: "Edit seats ▾",
  ...over,
});

async function mount(model: SeatsTeamModel): Promise<McSeatsTeam> {
  const element = document.createElement("mc-seats-team") as McSeatsTeam;
  element.model = model;
  document.body.append(element);
  await element.updateComplete;
  return element;
}

describe("mc-seats-team", () => {
  it("is one stop, with an avatar per seat, the picking seat marked by its frame", async () => {
    const element = await mount(team());
    const stops = [...element.shadowRoot!.querySelectorAll<HTMLElement>("[data-stop]")];
    expect(stops.map((stop) => stop.dataset.stop)).toEqual(["team-toggle"]);
    const avatars = [...element.shadowRoot!.querySelectorAll<HTMLElement>(".avatar")];
    expect(avatars.map((avatar) => avatar.dataset.frame)).toEqual(["filled", "activeEmpty", "empty", "empty"]);
    expect(avatars.map((avatar) => avatar.getAttribute("aria-label"))).toEqual([
      "Seat 1: Spider-Man",
      "Seat 2: empty",
      "Seat 3: empty",
      "Seat 4: empty",
    ]);
    expect(element.shadowRoot!.querySelectorAll("mc-picture-tile")).toHaveLength(1);
  });

  it("names the hero card on a filled avatar for the hover popover, and none on an empty slot", async () => {
    const element = await mount(team());
    const cards = [...element.shadowRoot!.querySelectorAll<HTMLElement>(".avatar")].map((a) => a.dataset.card ?? null);
    expect(cards).toEqual(["01001a", null, null, null]);
  });

  it("says the summary and the action, and reports whether it is open", async () => {
    const shut = await mount(team());
    const bubble = shut.shadowRoot!.querySelector<HTMLElement>(".bubble")!;
    expect(shut.shadowRoot!.querySelector(".summary")!.textContent).toBe("Spider-Man · Seat 2 is picking");
    expect(shut.shadowRoot!.querySelector(".action")!.textContent).toBe("Edit seats ▾");
    expect(bubble.getAttribute("aria-expanded")).toBe("false");
    document.body.replaceChildren();
    const open = await mount(team({ open: true, action: "Done ▴" }));
    expect(open.shadowRoot!.querySelector(".bubble")!.getAttribute("aria-expanded")).toBe("true");
  });

  it("raises a team toggle when pressed", async () => {
    const element = await mount(team());
    const seen: SeatsEvent[] = [];
    element.addEventListener("mc-seats", (event) => seen.push((event as CustomEvent<SeatsEvent>).detail));
    element.shadowRoot!.querySelector<HTMLElement>('[data-stop="team-toggle"]')!.click();
    expect(seen).toEqual([{ type: "toggle", what: "team" }]);
  });
});
