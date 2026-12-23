// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-setup-summary";
import type { SetupEventDetail } from "../../shared/setup-events.types";
import type { SummaryInput } from "../mc-setup-summary.types";

afterEach(() => document.body.replaceChildren());

/** Presses a control a query found by its attribute (typed as a plain `Element`). */
const press = (el: Element | null | undefined): void => (el as unknown as { press(): void }).press();

const input = (over: Partial<SummaryInput> = {}): SummaryInput => ({
  rows: [
    { label: "Villain", value: "Rhino" },
    { label: "Heroes", value: "2" },
  ],
  seedText: "123",
  villain: { name: "Rhino", picture: { src: "rhino.jpg" }, cardId: "01094" },
  ...over,
});

async function make(i: SummaryInput | null, mode: "wide" | "phone" = "wide") {
  const el = document.createElement("mc-setup-summary");
  el.input = i;
  el.mode = mode;
  document.body.append(el);
  await el.updateComplete;
  const seen: SetupEventDetail[] = [];
  el.addEventListener("mc-setup", (e) => seen.push(e.detail));
  return { el, seen };
}

describe("mc-setup-summary", () => {
  it("lists the engine's summary rows, the seed field with Reroll, the villain and no watch toggle (the deal bar's) when wide", async () => {
    const { el, seen } = await make(input());
    const root = el.shadowRoot!;
    expect([...root.querySelectorAll(".row")].map((r) => r.textContent!.replace(/\s+/g, " ").trim())).toEqual([
      "VillainRhino",
      "Heroes2",
    ]);
    const field = root.querySelector("mc-text-field")!;
    expect(field.getAttribute("data-stop")).toBe("seed");
    expect(field.value).toBe("123");
    expect(root.querySelector(".villain")!.textContent).toContain("Rhino");
    press(root.querySelector('[data-stop="reroll"]')!);
    expect(root.querySelector('[data-stop="watch"]')).toBeNull();
    expect(seen).toEqual([{ type: "reroll" }]);
  });

  it("draws every row, however many a scenario adds", async () => {
    const rows = Array.from({ length: 9 }, (_, i) => ({ label: `Row ${i}`, value: "1" }));
    const { el } = await make(input({ rows }));
    expect(el.shadowRoot!.querySelectorAll(".row")).toHaveLength(9);
  });

  it("raises the seed's text and its caret as mc-setup events, and nothing else reaches above", async () => {
    const { el, seen } = await make(input());
    const outside: string[] = [];
    document.body.addEventListener("mc-input", () => outside.push("input"));
    const field = el.shadowRoot!.querySelector("mc-text-field")!;
    field.dispatchEvent(new CustomEvent("mc-input", { detail: { value: "9" }, bubbles: true, composed: true }));
    field.dispatchEvent(
      new CustomEvent("mc-field-focus", { detail: { focused: true }, bubbles: true, composed: true }),
    );
    expect(seen).toEqual([
      { type: "seed-input", value: "9" },
      { type: "seed-focus", focused: true },
    ]);
    expect(outside).toEqual([]);
  });

  it("is a seed card on a phone, with no watch row (the deal bar has it), summary rows or villain", async () => {
    const { el } = await make(input(), "phone");
    const root = el.shadowRoot!;
    expect(root.querySelector(".seedcard mc-text-field")).not.toBeNull();
    expect(root.querySelector(".rows")).toBeNull();
    expect(root.querySelector(".villain")).toBeNull();
    expect(root.querySelector("mc-check-row")).toBeNull();
  });

  it("leaves the villain out when there is none (a Civil War build), and raises the card hover for a mouse", async () => {
    const none = await make(input({ villain: null }));
    expect(none.el.shadowRoot!.querySelector(".villain")).toBeNull();
    const { el } = await make(input());
    const hovered: string[] = [];
    el.addEventListener("mc-card-hover", (e) => hovered.push(e.detail.cardId));
    el.shadowRoot!.querySelector(".villain .pic")!.dispatchEvent(
      new PointerEvent("pointerenter", { pointerType: "mouse" }),
    );
    expect(hovered).toEqual(["01094"]);
  });
});
