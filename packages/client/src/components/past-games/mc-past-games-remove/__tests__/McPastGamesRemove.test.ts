// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import "@mc/ui";
import "../mc-past-games-remove.js";
import type { McPastGamesRemove } from "../McPastGamesRemove.js";
import type { PastGamesRemoveModel } from "../mc-past-games-remove.types.js";

afterEach(() => document.body.replaceChildren());

const one: PastGamesRemoveModel = {
  mode: "one",
  heading: "Remove this game from your history?",
  body: "It also leaves your stats and every synced device.",
  groups: [],
  dates: null,
  preview: "",
  cancelLabel: "Keep them",
  confirmLabel: "Remove game",
  confirmDisabled: false,
  busy: false,
  error: "",
};

const many: PastGamesRemoveModel = {
  ...one,
  mode: "many",
  heading: "Remove games from your history",
  groups: [
    {
      id: "platform",
      label: "Played on",
      chips: [
        { value: "windows", label: "Windows", count: 7, selected: true },
        { value: "android", label: "Android", count: 5, selected: false },
      ],
    },
  ],
  dates: {
    label: "Started between",
    fromLabel: "From",
    toLabel: "To",
    from: "2026-11-01",
    to: "",
    presets: [{ days: 30, label: "Older than 30 days", selected: false }],
  },
  preview: "12 games, 5 wins",
  confirmLabel: "Remove 12 games",
};

async function mount(model: PastGamesRemoveModel | null): Promise<McPastGamesRemove> {
  const el = document.createElement("mc-past-games-remove");
  el.model = model;
  document.body.append(el);
  await el.updateComplete;
  return el;
}

const stops = (el: McPastGamesRemove): string[] =>
  [...el.shadowRoot!.querySelectorAll<HTMLElement>("[data-stop]")].map((node) => node.dataset.stop!);

function heard(el: McPastGamesRemove): ReturnType<typeof vi.fn> {
  const spy = vi.fn();
  el.addEventListener("mc-past-games", (event) => spy((event as CustomEvent).detail));
  return spy;
}

describe("mc-past-games-remove", () => {
  it("draws nothing without a model", async () => {
    expect((await mount(null)).shadowRoot!.querySelector("mc-dialog")).toBeNull();
  });

  it("one game is a question with the warning, Cancel and Remove, and no filters or preview", async () => {
    const el = await mount(one);
    expect(el.shadowRoot!.querySelector(".sentence")!.textContent).toBe(one.body);
    expect(el.shadowRoot!.querySelector(".preview")).toBeNull();
    expect(stops(el)).toEqual(["remove:cancel", "remove:confirm"]);
  });

  it("several adds the filters, the dates and the live preview, each its own stop", async () => {
    const el = await mount(many);
    expect(el.shadowRoot!.querySelector(".preview")!.textContent).toBe("12 games, 5 wins");
    expect(stops(el)).toEqual([
      "remove:platform:windows",
      "remove:platform:android",
      "remove:from",
      "remove:to",
      "remove:older:30",
      "remove:cancel",
      "remove:confirm",
    ]);
    const chip = el.shadowRoot!.querySelector<HTMLElement & { selected: boolean; count: number }>(
      '[data-stop="remove:platform:windows"]',
    )!;
    expect([chip.selected, chip.count]).toEqual([true, 7]);
    expect(el.shadowRoot!.querySelector<HTMLInputElement>('[data-stop="remove:from"]')!.value).toBe("2026-11-01");
  });

  it("says what was chosen as events", async () => {
    const el = await mount(many);
    const spy = heard(el);
    const activate = (stop: string, key: string) =>
      el
        .shadowRoot!.querySelector(`[data-stop="${stop}"]`)!
        .dispatchEvent(new CustomEvent("mc-activate", { detail: { key }, bubbles: true, composed: true }));
    activate("remove:platform:android", "android");
    activate("remove:older:30", "");
    const to = el.shadowRoot!.querySelector<HTMLInputElement>('[data-stop="remove:to"]')!;
    to.value = "2026-12-01";
    to.dispatchEvent(new Event("change", { bubbles: true }));
    expect(spy.mock.calls.map(([detail]) => detail)).toEqual([
      { type: "remove-toggle", group: "platform", value: "android" },
      { type: "remove-older", days: 30 },
      { type: "remove-day", edge: "to", day: "2026-12-01" },
    ]);
  });

  it("Remove and Cancel are presses, and a scrim tap cancels", async () => {
    const el = await mount(one);
    const spy = heard(el);
    const press = (stop: string) =>
      el
        .shadowRoot!.querySelector(`[data-stop="${stop}"]`)!
        .dispatchEvent(new CustomEvent("mc-press", { bubbles: true, composed: true }));
    press("remove:confirm");
    press("remove:cancel");
    el.shadowRoot!.querySelector("mc-dialog")!.dispatchEvent(new CustomEvent("mc-dialog-dismiss"));
    expect(spy.mock.calls.map(([detail]) => detail.type)).toEqual(["remove-confirm", "remove-cancel", "remove-cancel"]);
  });

  it("Remove is dimmed with nothing to remove, and the failure's reason shows", async () => {
    const el = await mount({ ...many, confirmDisabled: true, error: "Could not remove: disk full" });
    expect(
      el.shadowRoot!.querySelector<HTMLElement & { disabled: boolean }>('[data-stop="remove:confirm"]')!.disabled,
    ).toBe(true);
    expect(el.shadowRoot!.querySelector(".error")!.textContent).toBe("Could not remove: disk full");
  });

  it("while it runs the dialog is locked and Cancel is dimmed", async () => {
    const el = await mount({ ...one, busy: true, confirmDisabled: true });
    expect(el.shadowRoot!.querySelector<HTMLElement & { locked: boolean }>("mc-dialog")!.locked).toBe(true);
    expect(
      el.shadowRoot!.querySelector<HTMLElement & { disabled: boolean }>('[data-stop="remove:cancel"]')!.disabled,
    ).toBe(true);
  });

  it("the platform chips are disabled while the delete runs", async () => {
    const el = await mount({ ...many, busy: true });
    const chips = [...el.shadowRoot!.querySelectorAll<HTMLElement>("mc-filter-chip[data-stop^='remove:platform']")];
    expect(chips.length).toBe(2);
    expect(chips.every((chip) => chip.hasAttribute("disabled"))).toBe(true);
  });
});
