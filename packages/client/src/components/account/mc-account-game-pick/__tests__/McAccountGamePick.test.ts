// @vitest-environment happy-dom
import "@mc/ui";
import { afterEach, describe, expect, it } from "vitest";
import type { AccountEventDetail } from "../../shared/account-events.types.js";
import type { AccountGamePickModel } from "../../shared/account-models.types.js";
import "../mc-account-game-pick.js";

afterEach(() => document.body.replaceChildren());

const model = (over: Partial<AccountGamePickModel> = {}): AccountGamePickModel => ({
  heading: "Choose games",
  note: "Only games",
  busy: false,
  rows: [
    { id: "new", name: "Rhino", meta: "Won", checked: true, here: false },
    { id: "old", name: "Klaw", meta: "Already here", checked: false, here: true },
  ],
  all: "Select all",
  none: "Select none",
  add: { label: "Add 1 game", disabled: false },
  cancel: "Cancel",
  status: null,
  ...over,
});

async function mount(m: AccountGamePickModel) {
  const el = document.createElement("mc-account-game-pick");
  el.model = m;
  const seen: AccountEventDetail[] = [];
  el.addEventListener("mc-account", (event) => seen.push(event.detail));
  document.body.append(el);
  await el.updateComplete;
  const row = (id: string) => el.shadowRoot!.querySelector(`mc-check-row[data-id="${id}"]`) as HTMLElement;
  const press = (stop: string) =>
    el.shadowRoot!.querySelector(`[data-stop="${stop}"]`)!.dispatchEvent(new CustomEvent("mc-press"));
  return { el, seen, row, press };
}

describe("mc-account-game-pick", () => {
  it("ticks a game on a tap, and never one already here", async () => {
    const t = await mount(model());
    expect(t.row("new").getAttribute("data-stop")).toBe("pick:new");
    expect(t.row("old").getAttribute("data-stop")).toBe("");
    t.row("new").click();
    t.row("old").click();
    expect(t.seen).toEqual([{ type: "pick-toggle", id: "new" }]);
  });

  it("does not tick on a bare pointerup, as a swipe ends", async () => {
    const t = await mount(model());
    t.row("new").dispatchEvent(new PointerEvent("pointerup", { bubbles: true, composed: true }));
    expect(t.seen).toEqual([]);
  });

  it("keeps the stops in reading order and keeps the buttons off the scrolling list", async () => {
    const t = await mount(model());
    const stops = [...t.el.shadowRoot!.querySelectorAll("[data-stop]")].map((node) => node.getAttribute("data-stop"));
    expect(stops.filter(Boolean)).toEqual(["pick-all", "pick-none", "pick:new", "pick-add", "pick-cancel"]);
    expect(t.el.scroller!.querySelector("mc-button")).toBeNull();
  });

  it("says the buttons, and nothing from a disabled Add", async () => {
    const t = await mount(model({ add: { label: "Add 0 games", disabled: true } }));
    for (const stop of ["pick-add", "pick-all", "pick-none", "pick-cancel"]) t.press(stop);
    expect(t.seen).toEqual([
      { type: "pick-all", all: true },
      { type: "pick-all", all: false },
      { type: "pick-cancel" },
    ]);
  });
});
