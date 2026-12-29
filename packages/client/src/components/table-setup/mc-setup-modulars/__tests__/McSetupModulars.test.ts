// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-setup-modulars";
import type { ModularSetOption } from "../../../../view/modular-sets";
import type { SetupEventDetail } from "../../shared/setup-events.types";
import type { ModularsInput } from "../mc-setup-modulars.types";

afterEach(() => document.body.replaceChildren());

/** Presses a control a query found by its attribute (typed as a plain `Element`). */
const press = (el: Element | null | undefined): void => (el as unknown as { press(): void }).press();

const option = (id: string, over: Partial<ModularSetOption> = {}): ModularSetOption => ({
  kind: "set",
  id,
  name: id.toUpperCase(),
  selected: false,
  recommended: false,
  cardCount: 6,
  descriptor: null,
  groupId: "core",
  groupLabel: null,
  disabledReason: null,
  ...over,
});

const input = (over: Partial<ModularsInput> = {}): ModularsInput => ({
  cw: null,
  villainName: "Rhino",
  required: [{ id: "rhino", name: "Rhino", cardCount: 19, descriptor: null }],
  options: [
    option("bomb_scare", { selected: true, groupId: "recommended", groupLabel: "Recommended" }),
    option("legions", { groupId: "core", groupLabel: "Core Set" }),
    option("under_attack", { groupId: "core", disabledReason: "Barred" }),
  ],
  hood: [],
  randomSets: true,
  right: "1 required · 1 chosen",
  openGroups: new Map(),
  combos: null,
  notice: null,
  pictures: new Map(),
  ...over,
});

async function make(i: ModularsInput, mode: "wide" | "phone" = "wide") {
  const el = document.createElement("mc-setup-modulars");
  el.input = i;
  el.mode = mode;
  document.body.append(el);
  await el.updateComplete;
  const seen: SetupEventDetail[] = [];
  el.addEventListener("mc-setup", (e) => seen.push(e.detail));
  return { el, seen };
}

const tiles = (el: HTMLElement) => [...el.shadowRoot!.querySelectorAll("mc-set-tile")].map((tile) => tile.tile!);

describe("mc-setup-modulars", () => {
  it("lists the required set, then each group's label with its count over its tiles, barred sets faded", async () => {
    const { el } = await make(input());
    expect(el.shadowRoot!.querySelector(".required")!.textContent).toContain("Rhino");
    expect([...el.shadowRoot!.querySelectorAll(".group-label")].map((l) => l.textContent)).toEqual([
      "Recommended · 1",
      "Core Set · 2",
    ]);
    const shown = tiles(el);
    expect(shown.map((tile) => tile.id)).toEqual(["bomb_scare", "legions", "under_attack"]);
    expect(shown.map((tile) => tile.barred)).toEqual([false, false, true]);
    expect(shown[0]!.selected).toBe(true);
    expect(shown[2]!.dim).toBe(true);
  });

  it("raises modular-random from the header's Random chip, which is a focus stop", async () => {
    const { el, seen } = await make(input());
    const chip = el.shadowRoot!.querySelector("mc-chip")!;
    expect(chip.getAttribute("data-stop")).toBe("modular:random-draw");
    chip.press();
    expect(seen).toEqual([{ type: "modular-random" }]);
    const none = await make(input({ randomSets: false }));
    expect(none.el.shadowRoot!.querySelector('mc-chip[data-stop="modular:random-draw"]')).toBeNull();
  });

  it("offers Random (thematic) beside Random only with its setting on (#1559), as a focus stop", async () => {
    const off = await make(input());
    expect(off.el.shadowRoot!.querySelector('mc-chip[data-stop="modular:random-thematic"]')).toBeNull();
    const { el, seen } = await make(input({ thematicRandom: true }));
    const chip = el.shadowRoot!.querySelector('mc-chip[data-stop="modular:random-thematic"]')!;
    expect(chip).not.toBeNull();
    // Both draws leave the heading's row for one of their own, so a 375 px phone keeps the heading whole.
    const row = el.shadowRoot!.querySelector(".randoms")!;
    expect([...row.querySelectorAll("mc-chip")].map((c) => c.getAttribute("data-stop"))).toEqual([
      "modular:random-draw",
      "modular:random-thematic",
    ]);
    expect(el.shadowRoot!.querySelector("mc-section-heading mc-chip")).toBeNull();
    expect(off.el.shadowRoot!.querySelector("mc-section-heading mc-chip")).not.toBeNull();
    expect(off.el.shadowRoot!.querySelector(".randoms")).toBeNull();
    press(chip);
    expect(seen).toEqual([{ type: "modular-random-thematic" }]);
    const noRandom = await make(input({ randomSets: false, thematicRandom: true }));
    expect(noRandom.el.shadowRoot!.querySelector('mc-chip[data-stop="modular:random-thematic"]')).toBeNull();
  });

  it("the villain's own set has a CARDS chip that raises villain-cards (#1387), wide and on a phone", async () => {
    for (const mode of ["wide", "phone"] as const) {
      const { el, seen } = await make(
        input({ required: [...input().required, { id: "two", name: "Two", cardCount: 3, descriptor: null }] }),
        mode,
      );
      const chips = el.shadowRoot!.querySelectorAll('mc-chip[data-stop="modular:villain-cards"]');
      expect(chips, mode).toHaveLength(1);
      press(chips[0]);
      expect(seen, mode).toEqual([{ type: "villain-cards" }]);
    }
  });

  it("with no required row or a Civil War summary, the CARDS chip sits on a line of its own", async () => {
    for (const mode of ["wide", "phone"] as const)
      for (const extra of [
        { required: [] },
        { cw: { build: "B", rows: [], editLabel: "Edit", setCount: 0 } as never },
      ]) {
        const { el, seen } = await make(input(extra), mode);
        const chips = el.shadowRoot!.querySelectorAll('.required-cards mc-chip[data-stop="modular:villain-cards"]');
        expect(chips, mode).toHaveLength(1);
        press(chips[0]);
        expect(seen, mode).toEqual([{ type: "villain-cards" }]);
      }
  });

  it("with a set for each villain (The Wrecking Crew), the one CARDS chip follows them all instead of marking the first", async () => {
    const required = ["Wrecker", "Bulldozer"].map((name) => ({ id: name, name, cardCount: 17, descriptor: null }));
    for (const mode of ["wide", "phone"] as const) {
      const { el } = await make(input({ required, eachVillainHasASet: true }), mode);
      const chips = el.shadowRoot!.querySelectorAll('mc-chip[data-stop="modular:villain-cards"]');
      expect(chips, mode).toHaveLength(1);
      expect(chips[0]!.getAttribute("label"), mode).toContain("All villains' cards");
      expect(el.shadowRoot!.querySelector(".required mc-chip"), mode).toBeNull();
      const rows = el.shadowRoot!.querySelectorAll(mode === "wide" ? ".required" : "mc-check-row[locked]");
      expect(rows, mode).toHaveLength(2);
      const last = rows[1]!;
      expect(last.compareDocumentPosition(chips[0]!) & Node.DOCUMENT_POSITION_FOLLOWING, mode).toBeTruthy();
    }
  });

  it("offers Save and Load for saved combinations under the header, each a focus stop, and says what the last one did", async () => {
    const { el, seen } = await make(input({ combos: { canSave: true, saved: 2 }, notice: "Loaded “Hydra night”." }));
    const chips = [...el.shadowRoot!.querySelectorAll<HTMLElementTagNameMap["mc-chip"]>(".combos mc-chip")];
    expect(chips.map((chip) => chip.getAttribute("data-stop"))).toEqual(["modular:combo-save", "modular:combo-load"]);
    expect(chips[1]!.getAttribute("label")).toContain("2");
    chips[0]!.press();
    chips[1]!.press();
    expect(seen).toEqual([{ type: "modular-save" }, { type: "modular-load" }]);
    expect(el.shadowRoot!.querySelector(".notice")!.textContent).toBe("Loaded “Hydra night”.");
    const none = await make(input({ combos: { canSave: false, saved: 0 } }));
    const off = [...none.el.shadowRoot!.querySelectorAll(".combos mc-chip")];
    expect(off.map((chip) => chip.hasAttribute("disabled"))).toEqual([true, true]);
    expect(none.el.shadowRoot!.querySelector(".notice")).toBeNull();
    const hidden = await make(input());
    expect(hidden.el.shadowRoot!.querySelector(".combos")).toBeNull();
  });

  it("maps the neutral tile's toggle and cards to its own modular-toggle and modular-cards, and no tile event escapes", async () => {
    const { el, seen } = await make(
      input({ pictures: new Map([["bomb_scare", { source: { src: "b.jpg" }, cardId: "01100" }]]) }),
    );
    const escaped: unknown[] = [];
    el.addEventListener("mc-set-tile", (e) => escaped.push(e.detail));
    const tile = el.shadowRoot!.querySelector("mc-set-tile")!;
    tile.shadowRoot!.querySelector("mc-press-card")!.press();
    tile.shadowRoot!.querySelector("mc-press-card")!.inspect();
    expect(seen).toEqual([
      { type: "modular-toggle", id: "bomb_scare" },
      { type: "modular-cards", id: "bomb_scare" },
    ]);
    expect(escaped).toEqual([]);
  });

  it("gives the phone a locked row for the required set and a Show / Hide row per group, keeping a chosen group open", async () => {
    const { el, seen } = await make(input(), "phone");
    expect(el.shadowRoot!.querySelector("mc-check-row[locked]")).not.toBeNull();
    const groups = [...el.shadowRoot!.querySelectorAll("mc-press-card")];
    expect(groups.map((g) => g.getAttribute("data-stop"))).toEqual(["modulargroup:recommended", "modulargroup:core"]);
    // Recommended holds a chosen set and starts open; Core starts folded.
    expect(tiles(el).map((tile) => tile.id)).toEqual(["bomb_scare"]);
    groups[1]!.press();
    expect(seen).toEqual([{ type: "group-toggle", id: "core", open: true }]);
  });

  it("shows a group's sets when the player opened it", async () => {
    const { el } = await make(input({ openGroups: new Map([["core", true]]) }), "phone");
    expect(tiles(el).map((tile) => tile.id)).toEqual(["bomb_scare", "legions", "under_attack"]);
  });

  it("offers The Hood's set-aside sets as toggles", async () => {
    const hood = [
      { id: "a", name: "Set A", included: true, cardCount: 5, descriptor: null },
      { id: "b", name: "Set B", included: false, cardCount: 4, descriptor: null },
    ];
    const { el, seen } = await make(input({ hood }));
    const cards = [...el.shadowRoot!.querySelectorAll(".hood mc-press-card")];
    expect(cards.map((c) => c.getAttribute("data-stop"))).toEqual(["hoodSet:a", "hoodSet:b"]);
    expect(cards.map((c) => c.hasAttribute("selected"))).toEqual([true, false]);
    press(cards[1]!);
    expect(seen).toEqual([{ type: "hood-toggle", id: "b" }]);
  });

  it("shows a Civil War build's summary and an Edit control in place of the picker", async () => {
    const cw = {
      build: "Ready-made",
      rows: [{ id: "x", label: "Heroes", value: "Two" }],
      editLabel: "Edit scenario",
      setCount: 2,
    };
    const { el, seen } = await make(input({ cw: cw as never }));
    expect(el.shadowRoot!.querySelectorAll("mc-set-tile").length).toBe(0);
    expect(el.shadowRoot!.querySelector(".info")!.textContent).toContain("Two");
    press(el.shadowRoot!.querySelector('[data-stop="modular:civil-war-edit"]')!);
    expect(seen).toEqual([{ type: "edit-scenario" }]);
  });
});
