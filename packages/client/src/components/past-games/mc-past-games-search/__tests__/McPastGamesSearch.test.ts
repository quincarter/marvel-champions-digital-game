// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import "@mc/ui";
import type { McSearchBar } from "@mc/ui";
import "../mc-past-games-search.js";
import type { McPastGamesSearch } from "../McPastGamesSearch.js";
import type { PastGamesSearchModel } from "../mc-past-games-search.types.js";

afterEach(() => document.body.replaceChildren());

const model: PastGamesSearchModel = {
  value: "rhi",
  placeholder: "Search games",
  clearLabel: "Clear",
  exportLabel: "Export for MC Tracker (CSV)",
  exportDisabled: false,
  removeLabel: "Remove games…",
  removeDisabled: false,
};

async function mount(m: PastGamesSearchModel = model): Promise<McPastGamesSearch> {
  const el = document.createElement("mc-past-games-search");
  el.model = m;
  document.body.append(el);
  await el.updateComplete;
  const bar = el.shadowRoot!.querySelector<McSearchBar>("mc-search-bar")!;
  await bar.updateComplete;
  return el;
}

describe("mc-past-games-search", () => {
  it("composes the shared search bar: the export button in its start slot, the field holding the accepted text", async () => {
    const el = await mount();
    const bar = el.shadowRoot!.querySelector<McSearchBar>("mc-search-bar")!;
    expect(bar.escapeClears).toBe(true);
    expect(bar.wrap).toBe(true);
    const button = el.shadowRoot!.querySelector<HTMLElement>("mc-button")!;
    expect(button.dataset.stop).toBe("export-tracker");
    expect(button.parentElement!.getAttribute("slot")).toBe("start");
    const field = bar.shadowRoot!.querySelector<HTMLElement & { value: string; placeholder: string }>(
      "mc-search-field",
    )!;
    expect(field.dataset.stop).toBe("search");
    expect(field.value).toBe("rhi");
    expect(field.placeholder).toBe("Search games");
    expect(el.field).toBe(field);
  });

  it("passes the field's own search events through, and follows a new accepted value", async () => {
    const el = await mount();
    const heard = vi.fn();
    el.addEventListener("mc-search", (event) => heard((event as CustomEvent).detail));
    el.field!.dispatchEvent(new CustomEvent("mc-search", { detail: { text: "ghost" }, bubbles: true, composed: true }));
    expect(heard).toHaveBeenCalledWith({ text: "ghost" });
    el.model = { ...model, value: "" };
    await el.updateComplete;
    await el.shadowRoot!.querySelector<McSearchBar>("mc-search-bar")!.updateComplete;
    expect(el.field!.value).toBe("");
  });

  it("has a Remove games button beside the export, which opens the removal sheet and dims with nothing to remove", async () => {
    const el = await mount();
    const heard = vi.fn();
    el.addEventListener("mc-past-games", (event) => heard((event as CustomEvent).detail));
    const remove = el.shadowRoot!.querySelector<HTMLElement & { disabled: boolean; label: string }>(
      '[data-stop="remove-open"]',
    )!;
    expect(remove.label).toBe("Remove games…");
    remove.dispatchEvent(new CustomEvent("mc-press", { bubbles: true, composed: true }));
    expect(heard).toHaveBeenCalledWith({ type: "remove-open" });
    el.model = { ...model, removeDisabled: true };
    await el.updateComplete;
    expect(remove.disabled).toBe(true);
  });

  it("raises the export and dims it while there is nothing to export", async () => {
    const el = await mount();
    const heard = vi.fn();
    el.addEventListener("mc-past-games", (event) => heard((event as CustomEvent).detail));
    el.shadowRoot!.querySelector("mc-button")!.dispatchEvent(
      new CustomEvent("mc-press", { bubbles: true, composed: true }),
    );
    expect(heard).toHaveBeenCalledWith({ type: "export-tracker" });
    el.model = { ...model, exportDisabled: true };
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector<HTMLElement & { disabled: boolean }>("mc-button")!.disabled).toBe(true);
  });
});
