// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import type { AccountEventDetail } from "../../shared/account-events.types.js";
import type { AccountMovePickModel } from "../../shared/account-move.types.js";
import "../mc-account-move-pick.js";

afterEach(() => document.body.replaceChildren());

const model: AccountMovePickModel = {
  heading: "Choose",
  note: "Copied",
  loading: null,
  groups: [{ id: "platform", label: "Played on", chips: [{ value: "web", label: "Web", count: 2, selected: false }] }],
  dates: {
    label: "Started",
    fromLabel: "From",
    toLabel: "To",
    from: "",
    to: "",
    presets: [{ days: 30, label: "Older", selected: false }],
  },
  sections: [
    {
      heading: "Games",
      rows: [
        { key: "game:a", name: "A", meta: "", checked: false, locked: false },
        { key: "game:b", name: "B", meta: "", checked: true, locked: true },
      ],
      empty: "Nothing",
    },
    { heading: "Decks", rows: [], empty: "Nothing" },
  ],
  count: "Nothing chosen",
  selectAll: "All",
  selectNone: "None",
  next: { action: "next", label: "Continue", disabled: true },
  cancel: "Cancel",
  status: null,
};

async function draw(m: AccountMovePickModel) {
  const el = document.createElement("mc-account-move-pick");
  el.model = m;
  const seen: AccountEventDetail[] = [];
  el.addEventListener("mc-account", (event) => seen.push(event.detail));
  document.body.append(el);
  await el.updateComplete;
  return { root: el.shadowRoot!, seen };
}

describe("mc-account-move-pick", () => {
  it("sends the filters, ticks and buttons", async () => {
    const { root, seen } = await draw(model);
    const fire = (selector: string, name: string, detail?: object) =>
      root.querySelector(selector)!.dispatchEvent(new CustomEvent(name, { detail, bubbles: true }));
    fire('[data-stop="move-filter:platform:web"]', "mc-activate");
    fire('[data-stop="move-older:30"]', "mc-activate");
    const from = root.querySelector<HTMLInputElement>('[data-stop="move-from"]')!;
    from.value = "2026-01-02";
    from.dispatchEvent(new Event("change"));
    fire('[data-key="game:a"]', "mc-pressed", { action: "game:a" });
    fire('[data-stop="move:select-all"]', "mc-press");
    fire('[data-stop="move:next"]', "mc-press");
    fire('[data-stop="move:back"]', "mc-press");
    expect(seen).toEqual([
      { type: "move-filter", group: "platform", value: "web" },
      { type: "move-older", days: 30 },
      { type: "move-day", edge: "from", day: "2026-01-02" },
      { type: "move-toggle", key: "game:a" },
      { type: "move", action: "select-all" },
      { type: "move", action: "back" },
    ]);
    expect(root.textContent).toContain("Nothing chosen");
  });

  it("draws only the loading line and Cancel while reading", async () => {
    const { root } = await draw({ ...model, loading: "Reading…" });
    expect(root.querySelector("mc-check-row")).toBeNull();
    expect(root.textContent).toContain("Reading…");
  });
});
