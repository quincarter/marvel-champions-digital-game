// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-sync-chip.js";
import type { SyncChipInput } from "../mc-sync-chip.types.js";

afterEach(() => document.body.replaceChildren());

const READY: SyncChipInput = {
  status: "Sincronizado hace 2 min",
  attention: false,
  label: "Sincronizar ahora",
  busy: false,
};

async function chip(input: SyncChipInput | null = READY, action?: unknown) {
  const el = document.createElement("mc-sync-chip");
  el.input = input;
  if (action !== undefined) el.action = action;
  document.body.append(el);
  await el.updateComplete;
  return el;
}

function pressesOf(el: HTMLElement) {
  const seen: unknown[] = [];
  el.addEventListener("mc-pressed", (event) => seen.push((event as CustomEvent<{ action: unknown }>).detail.action));
  let raw = 0;
  document.body.addEventListener("mc-press", () => raw++);
  return { seen, raw: () => raw };
}

describe("mc-sync-chip", () => {
  it("says the status and draws the button as the sync-now stop", async () => {
    const root = (await chip()).shadowRoot!;
    expect(root.querySelector(".status")!.textContent).toBe("Sincronizado hace 2 min");
    const button = root.querySelector("mc-button")!;
    expect(button.getAttribute("data-stop")).toBe("sync-now");
    expect(button.label).toBe("Sincronizar ahora");
  });

  it("raises one mc-pressed with its action when the route clicks the button, never the button's own mc-press", async () => {
    const el = await chip(READY, { type: "sync" });
    const presses = pressesOf(el);
    el.shadowRoot!.querySelector<HTMLElement>('[data-stop="sync-now"]')!.click();
    expect(presses.seen).toEqual([{ type: "sync" }]);
    expect(presses.raw()).toBe(0);
  });

  it("presses nothing while a sync runs, and draws the button unavailable", async () => {
    const el = await chip({ ...READY, busy: true });
    const presses = pressesOf(el);
    const button = el.shadowRoot!.querySelector("mc-button")!;
    expect(button.disabled).toBe(true);
    button.click();
    expect(presses.seen).toEqual([]);
  });

  it("reflects attention from the input", async () => {
    const el = await chip({ ...READY, status: "Sin conexión, cambios en espera", attention: true });
    expect(el.hasAttribute("attention")).toBe(true);
    el.input = READY;
    await el.updateComplete;
    expect(el.hasAttribute("attention")).toBe(false);
  });

  it("draws nothing without an input", async () => {
    const el = await chip(null);
    expect(el.shadowRoot!.querySelector("mc-button")).toBeNull();
  });
});
