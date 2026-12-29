// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-setup-difficulty";
import type { SetupOptionRow } from "../../../../view/setup-options";
import type { SetupEventDetail } from "../../shared/setup-events.types";
import type { DifficultyInput } from "../mc-setup-difficulty.types";

afterEach(() => document.body.replaceChildren());

/** Presses a control a query found by its attribute (typed as a plain `Element`). */
const press = (el: Element | null | undefined): void => (el as unknown as { press(): void }).press();

const input = (over: Partial<DifficultyInput> = {}): DifficultyInput => ({
  cards: [
    { id: "standard", name: "Standard", description: "Standard encounter set only." },
    { id: "expert", name: "Expert", description: "Expert set added." },
  ],
  selected: "standard",
  setChoices: [],
  optionRows: [],
  towerDefense: { offered: false, on: false, perHero: 1 },
  ...over,
});

const setRow: SetupOptionRow = {
  id: "standardSet",
  name: "Standard set",
  meta: "",
  span: 1,
  active: false,
  help: "",
  control: {
    kind: "groups",
    groups: [
      {
        label: null,
        chips: [
          { action: "standardSet:i", label: "I", selected: true, enabled: true },
          { action: "standardSet:ii", label: "II", selected: false, enabled: true },
        ],
      },
    ],
  },
};

async function section(i: DifficultyInput, mode: "wide" | "phone" = "wide") {
  const el = document.createElement("mc-setup-difficulty");
  el.input = i;
  el.mode = mode;
  document.body.append(el);
  await el.updateComplete;
  return el;
}

const heard = (el: HTMLElement): SetupEventDetail[] => {
  const seen: SetupEventDetail[] = [];
  el.addEventListener("mc-setup", (e) => seen.push(e.detail));
  return seen;
};

describe("mc-setup-difficulty", () => {
  it("draws a card per difficulty, the chosen one marked, each a focus stop that raises difficulty", async () => {
    const el = await section(input({ selected: "expert" }));
    const cards = [...el.shadowRoot!.querySelectorAll("mc-press-card")];
    expect(cards.map((c) => c.getAttribute("data-stop"))).toEqual(["difficulty:standard", "difficulty:expert"]);
    expect(cards.map((c) => c.hasAttribute("selected"))).toEqual([false, true]);
    const seen = heard(el);
    cards[1]!.press();
    expect(seen).toEqual([{ type: "difficulty", id: "expert" }]);
  });

  it("keeps a difficulty card and an option row element, so a press in flight stays on its item, through a reorder", async () => {
    const el = await section(input({ setChoices: [setRow] }));
    const [standard, expert] = [...el.shadowRoot!.querySelectorAll("mc-press-card")];
    const [one, two] = [...el.shadowRoot!.querySelectorAll(".setrow .chips mc-chip")];
    el.input = input({
      cards: [
        { id: "expert", name: "Expert", description: "Expert set added." },
        { id: "standard", name: "Standard", description: "Standard encounter set only." },
      ],
      setChoices: [
        {
          ...setRow,
          control: {
            kind: "groups",
            groups: [
              {
                label: null,
                chips: [
                  { action: "standardSet:ii", label: "II", selected: false, enabled: true },
                  { action: "standardSet:i", label: "I", selected: true, enabled: true },
                ],
              },
            ],
          },
        },
      ],
    });
    await el.updateComplete;
    const cards = [...el.shadowRoot!.querySelectorAll("mc-press-card")];
    expect(cards).toEqual([expert, standard]);
    expect([...el.shadowRoot!.querySelectorAll(".setrow .chips mc-chip")]).toEqual([two, one]);
  });

  it("draws the phone's segment strip as chips instead of cards", async () => {
    const el = await section(input(), "phone");
    expect(el.shadowRoot!.querySelectorAll("mc-press-card").length).toBe(0);
    const chips = [...el.shadowRoot!.querySelectorAll(".strip mc-chip")];
    expect(chips.map((c) => c.getAttribute("data-stop"))).toEqual(["difficulty:standard", "difficulty:expert"]);
    const seen = heard(el);
    press(chips[0]!);
    expect(seen).toEqual([{ type: "difficulty", id: "standard" }]);
  });

  it("folds the set choices into a card whose chips raise option actions and whose Cards link opens the sheet", async () => {
    const el = await section(input({ setChoices: [setRow] }));
    const seen = heard(el);
    const chips = [...el.shadowRoot!.querySelectorAll(".sets mc-chip")];
    const link = chips.find((c) => c.hasAttribute("link"))!;
    press(link);
    press(chips.find((c) => c.getAttribute("data-stop") === "option:standardSet:ii")!);
    expect(seen).toEqual([{ type: "sets-sheet" }, { type: "option", action: "standardSet:ii" }]);
  });

  it("draws an unavailable set choice off, with its reason and no Cards link", async () => {
    const off = { ...setRow, unavailable: "Breakout uses no Standard or Expert set." };
    if (off.control.kind !== "groups") throw new Error("not a chip row");
    const groups = off.control.groups.map((g) => ({ ...g, chips: g.chips.map((c) => ({ ...c, enabled: false })) }));
    const el = await section(input({ setChoices: [{ ...off, control: { kind: "groups", groups } }] }));
    const seen = heard(el);
    const chips = [...el.shadowRoot!.querySelectorAll(".sets mc-chip")];
    expect(chips.some((c) => c.hasAttribute("link"))).toBe(false);
    for (const chip of chips) press(chip);
    expect(seen).toEqual([]);
    expect(el.shadowRoot!.querySelector(".sets")!.textContent).toContain("Breakout uses no Standard or Expert set.");
  });

  it("puts the Cards link on the first set choice in use (Kingpin: no Standard set, an Expert set to pick)", async () => {
    const off = { ...setRow, unavailable: "Kingpin uses no Standard set." };
    const el = await section(input({ setChoices: [off, { ...setRow, id: "expertSet", name: "Expert set" }] }));
    const rows = [...el.shadowRoot!.querySelectorAll(".setrow")];
    expect(rows.map((row) => row.querySelector("mc-chip[link]") !== null)).toEqual([false, true]);
  });

  it("offers Tower Defense's toggle as a card on wide and a check row on a phone, only when offered", async () => {
    const td = { offered: true, on: true, perHero: 2 };
    const wide = await section(input({ towerDefense: td }));
    const card = wide.shadowRoot!.querySelector('[data-stop="towerDefenseSetupDamage"]')!;
    expect(card.localName).toBe("mc-press-card");
    const seen = heard(wide);
    (card as HTMLElement & { press(): void }).press();
    expect(seen).toEqual([{ type: "tower-defense" }]);
    const phone = await section(input({ towerDefense: td }), "phone");
    expect(phone.shadowRoot!.querySelector('[data-stop="towerDefenseSetupDamage"]')!.localName).toBe("mc-check-row");
    const none = await section(input());
    expect(none.shadowRoot!.querySelector('[data-stop="towerDefenseSetupDamage"]')).toBeNull();
  });

  it("draws nothing without an input", async () => {
    const el = document.createElement("mc-setup-difficulty");
    document.body.append(el);
    await el.updateComplete;
    expect(el.shadowRoot!.children.length).toBe(0);
  });
});
