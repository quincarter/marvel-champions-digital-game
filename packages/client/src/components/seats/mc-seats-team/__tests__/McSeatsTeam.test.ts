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
  status: "Seat 2 is picking",
  heroes: "Spider-Man",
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
    const avatars = [...element.shadowRoot!.querySelectorAll<HTMLElement>("mc-seats-avatar")];
    await Promise.all(
      avatars.map((avatar) => (avatar as unknown as { updateComplete: Promise<boolean> }).updateComplete),
    );
    expect(avatars.map((avatar) => avatar.dataset.frame)).toEqual(["filled", "activeEmpty", "empty", "empty"]);
    expect(avatars.map((avatar) => avatar.getAttribute("aria-label"))).toEqual([
      "Seat 1: Spider-Man",
      "Seat 2: empty",
      "Seat 3: empty",
      "Seat 4: empty",
    ]);
  });

  it("puts the status first on its own line and the heroes under it, and reports whether it is open", async () => {
    const shut = await mount(team());
    const lines = [...shut.shadowRoot!.querySelectorAll(".summary > span")].map((line) => [
      line.className,
      line.textContent!.trim(),
    ]);
    expect(lines).toEqual([
      ["status", "Seat 2 is picking"],
      ["heroes", "Spider-Man"],
    ]);
    expect(shut.shadowRoot!.querySelector(".action")!.textContent).toBe("Edit seats ▾");
    expect(shut.shadowRoot!.querySelector(".bubble")!.getAttribute("aria-expanded")).toBe("false");
    expect(shut.shadowRoot!.querySelector(".bubble")!.getAttribute("aria-label")).toBe(
      "Spider-Man · Seat 2 is picking. Edit seats ▾",
    );
    document.body.replaceChildren();
    const open = await mount(team({ open: true, action: "Done ▴" }));
    expect(open.shadowRoot!.querySelector(".bubble")!.getAttribute("aria-expanded")).toBe("true");
  });

  it("keeps the whole hero list for the accessible name while the heroes line truncates in CSS only", async () => {
    const names =
      "Ms. Marvel (Kamala Khan) + Capitan Marvel (Carol Danvers) + Spider-Man (Miles Morales) + Spider-Woman";
    const element = await mount(
      team({ heroes: names, summary: names + " · Seat 4 is picking", status: "Seat 4 is picking" }),
    );
    expect(element.shadowRoot!.querySelector(".heroes")!.textContent).toBe(names);
    expect(element.shadowRoot!.querySelector(".status")!.textContent!.trim()).toBe("Seat 4 is picking");
  });

  it("names a deck under the heroes and in the accessible name (#1827)", async () => {
    const element = await mount(team({ deck: "Spider-Man · Web Warriors" }));
    const line = element.shadowRoot!.querySelector(".heroes")!.nextElementSibling!;
    expect([line.className, line.textContent]).toEqual(["deck", "Spider-Man · Web Warriors"]);
    expect(element.shadowRoot!.querySelector(".bubble")!.getAttribute("aria-label")).toBe(
      "Spider-Man · Seat 2 is picking. Spider-Man · Web Warriors. Edit seats ▾",
    );
  });

  it("raises a team toggle when pressed", async () => {
    const element = await mount(team());
    const seen: SeatsEvent[] = [];
    element.addEventListener("mc-seats", (event) => seen.push((event as CustomEvent<SeatsEvent>).detail));
    element.shadowRoot!.querySelector<HTMLElement>('[data-stop="team-toggle"]')!.click();
    expect(seen).toEqual([{ type: "toggle", what: "team" }]);
  });
});
