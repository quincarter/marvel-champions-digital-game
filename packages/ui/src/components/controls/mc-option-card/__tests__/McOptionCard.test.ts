import { afterEach, describe, expect, it } from "vitest";
import "../mc-option-card";
import type { McOptionChip, McOptionRow } from "../mc-option-card.types";

afterEach(() => document.body.replaceChildren());

const chip = (action: string, selected = false, enabled = true): McOptionChip => ({
  action,
  label: action.toUpperCase(),
  selected,
  enabled,
});

async function card(row: McOptionRow, compact = false) {
  const el = document.createElement("mc-option-card");
  el.row = row;
  el.compact = compact;
  document.body.append(el);
  await el.updateComplete;
  return el;
}

describe("mc-option-card", () => {
  it("draws nothing without a row", async () => {
    const el = document.createElement("mc-option-card");
    document.body.append(el);
    await el.updateComplete;
    expect(el.shadowRoot!.children.length).toBe(0);
  });

  it("is one pressable card for a toggle, with its action's stop", async () => {
    const el = await card({ name: "Gene Pool", meta: "On", active: true, control: { kind: "toggle", action: "gene" } });
    const press = el.shadowRoot!.querySelector("mc-press-card")!;
    expect(press.getAttribute("data-stop")).toBe("option:gene");
    expect(press.hasAttribute("selected")).toBe(true);
    expect(press.textContent).toContain("Gene Pool");
  });

  it("composes the one stepper for a stepper control: its buttons slotted, the value as words, the disabled end with no stop", async () => {
    const el = await card({
      name: "Heroic",
      meta: "",
      active: false,
      control: { kind: "stepper", down: chip("down", false, false), up: chip("up"), valueLabel: "OFF" },
    });
    const stepper = el.shadowRoot!.querySelector("mc-stepper")!;
    await stepper.updateComplete;
    const chips = [...stepper.querySelectorAll("mc-chip")];
    expect(chips.map((c) => c.slot)).toEqual(["prev", "next"]);
    expect(chips.map((c) => c.getAttribute("data-stop") !== "")).toEqual([false, true]);
    expect(chips[0]!.hasAttribute("disabled")).toBe(true);
    expect(stepper.plain).toBe(true);
    expect(stepper.shadowRoot!.querySelector(".value")!.textContent).toBe("OFF");
  });

  it("gives a symbol-only stepper button the caller's translated accessible name", async () => {
    const el = await card({
      name: "Heroic",
      meta: "",
      active: false,
      control: {
        kind: "stepper",
        down: { ...chip("down"), ariaLabel: "Menos" },
        up: { ...chip("up"), ariaLabel: "Más" },
        valueLabel: "1",
      },
    });
    const chips = [...el.shadowRoot!.querySelectorAll("mc-stepper mc-chip")];
    expect(chips.map((c) => c.getAttribute("aria-label"))).toEqual(["Menos", "Más"]);
  });

  it("keeps a chip's own control when the choices change under a press (keyed by action)", async () => {
    const control = (...actions: string[]): McOptionRow => ({
      name: "Set",
      meta: "",
      active: false,
      control: { kind: "groups", groups: [{ label: null, chips: actions.map((a) => chip(a)) }] },
    });
    const el = await card(control("a", "b", "c"));
    const find = (action: string) => [...el.shadowRoot!.querySelectorAll("mc-chip")].find((c) => c.action === action);
    const armed = find("a")!;
    el.row = control("c", "a");
    await el.updateComplete;
    expect(find("a")).toBe(armed);
    expect(armed.action).toBe("a");
    const seen: unknown[] = [];
    el.addEventListener("mc-pressed", (e) => seen.push(e.detail));
    armed.click();
    expect(seen).toEqual([{ action: "a", hold: false }]);
  });

  it("keeps a group's chips when groups reorder, keyed by id", async () => {
    const groups = (...ids: string[]): McOptionRow => ({
      name: "Horsemen",
      meta: "",
      active: false,
      control: { kind: "groups", groups: ids.map((id) => ({ id, label: id, chips: [chip(`${id}-x`)] })) },
    });
    const el = await card(groups("war", "famine"));
    const war = el.shadowRoot!.querySelector("mc-chip")!;
    el.row = groups("famine", "war");
    await el.updateComplete;
    expect(war.action).toBe("war-x");
    expect(el.shadowRoot!.querySelectorAll("mc-chip")[1]).toBe(war);
  });

  it("draws labeled groups of chips, two to a row when compact", async () => {
    const row: McOptionRow = {
      name: "Horsemen",
      meta: "",
      active: true,
      control: {
        kind: "groups",
        groups: [
          { label: "War", chips: [chip("w-a", true), chip("w-b")] },
          { label: "Famine", chips: [chip("f-a"), chip("f-b")] },
          { label: "Death", chips: [chip("d-a"), chip("d-b")] },
        ],
      },
    };
    const wide = await card(row);
    expect(wide.shadowRoot!.querySelectorAll(".group").length).toBe(3);
    expect(wide.shadowRoot!.querySelector(".groups")!.getAttribute("style")).toContain("--per-row:3");
    const narrow = await card(row, true);
    expect(narrow.shadowRoot!.querySelector(".groups")!.getAttribute("style")).toContain("--per-row:2");
  });

  it("raises the chip's action string when a chip is pressed", async () => {
    const el = await card({
      name: "Set",
      meta: "",
      active: false,
      control: { kind: "groups", groups: [{ label: null, chips: [chip("one"), chip("two", true)] }] },
    });
    const seen: unknown[] = [];
    el.addEventListener("mc-pressed", (e) => seen.push(e.detail));
    el.shadowRoot!.querySelectorAll("mc-chip")[0]!.press();
    expect(seen).toEqual([{ action: "one", hold: false }]);
  });
});
