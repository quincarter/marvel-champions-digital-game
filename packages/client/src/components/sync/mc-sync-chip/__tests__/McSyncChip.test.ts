// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "@mc/ui";
import "../mc-sync-chip.js";
import { SYNC_SPIN_MIN_MS } from "../McSyncChip.js";
import type { SyncChipInput } from "../mc-sync-chip.types.js";

beforeEach(() => vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] }));
afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
});

const READY: SyncChipInput = {
  status: "Sincronizado hace 2 min",
  attention: false,
  label: "Sincronizar ahora",
  busy: false,
  cooldown: false,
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
  return seen;
}

describe("mc-sync-chip", () => {
  it("says the status and Sync now beside a refresh mark, and is the sync-now stop", async () => {
    const el = await chip();
    const root = el.shadowRoot!;
    expect(root.querySelector(".status")!.textContent).toBe("Sincronizado hace 2 min");
    expect(root.querySelector(".label")!.textContent).toBe("Sincronizar ahora");
    expect(root.querySelector("svg.mark")).not.toBeNull();
    expect(el.getAttribute("data-stop")).toBe("sync-now");
    expect(el.getAttribute("role")).toBe("button");
  });

  it("raises one mc-pressed with its action when the route clicks it", async () => {
    const el = await chip(READY, { type: "sync" });
    const seen = pressesOf(el);
    el.click();
    expect(seen).toEqual([{ type: "sync" }]);
  });

  it("turns its mark on a press, at least once, and while a sync runs", async () => {
    const el = await chip();
    expect(el.hasAttribute("spinning")).toBe(false);
    el.click();
    await el.updateComplete;
    expect(el.hasAttribute("spinning")).toBe(true);
    vi.advanceTimersByTime(SYNC_SPIN_MIN_MS + 10);
    await el.updateComplete;
    expect(el.hasAttribute("spinning")).toBe(false);
    el.input = { ...READY, busy: true };
    await el.updateComplete;
    expect(el.hasAttribute("spinning")).toBe(true);
  });

  it("presses nothing while a sync runs or during the cooldown, and is drawn unavailable", async () => {
    for (const input of [
      { ...READY, busy: true },
      { ...READY, cooldown: true },
    ]) {
      const el = await chip(input);
      const seen = pressesOf(el);
      expect(el.hasAttribute("disabled")).toBe(true);
      expect(el.getAttribute("aria-disabled")).toBe("true");
      el.click();
      expect(seen).toEqual([]);
      el.remove();
    }
  });

  it("does not turn its mark for a press during the cooldown", async () => {
    const el = await chip({ ...READY, cooldown: true });
    el.click();
    await el.updateComplete;
    expect(el.hasAttribute("spinning")).toBe(false);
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
    expect(el.shadowRoot!.querySelector(".button")).toBeNull();
  });
});
