// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-replacement-row.js";
import type { McReplacementRow } from "../McReplacementRow.js";
import type { ReplacementModel } from "../../name-conflict.types.js";

afterEach(() => document.body.replaceChildren());

const model = (over: Partial<ReplacementModel> = {}): ReplacementModel => ({
  cardId: "01010",
  name: "Backflip",
  selected: false,
  meta: "Event · Recommended",
  cost: "Cost 1",
  badge: "JUSTICE",
  src: "/backflip.png",
  start: null,
  ...over,
});

async function mount(m: ReplacementModel): Promise<McReplacementRow> {
  const el = document.createElement("mc-replacement-row");
  el.model = m;
  document.body.append(el);
  await el.updateComplete;
  return el;
}

const card = (el: McReplacementRow) =>
  el.shadowRoot!.querySelector<HTMLElement & { action: unknown; holdAction: unknown }>("mc-press-card")!;

describe("mc-replacement-row", () => {
  it("is one stop keyed by the card, that selects it and inspects on a hold", async () => {
    const el = await mount(model());
    expect(card(el).dataset.stop).toBe("pick:01010");
    expect(card(el).action).toEqual({ type: "select", cardId: "01010" });
    expect(card(el).holdAction).toEqual({ type: "inspect", cardId: "01010" });
  });

  it("confirms from the chosen row, which wears the heavy border", async () => {
    const el = await mount(model({ selected: true, name: "✓ Backflip" }));
    expect(card(el).action).toEqual({ type: "confirm" });
    expect(card(el).hasAttribute("selected")).toBe(true);
    expect(el.shadowRoot!.querySelector("mc-media-row")!.heading).toBe("✓ Backflip");
  });

  it("says Start Replace only when it has a hint", async () => {
    expect((await mount(model())).shadowRoot!.querySelector(".start")).toBeNull();
    const el = await mount(model({ selected: true, start: { label: "Replace", glyph: undefined } }));
    expect(el.shadowRoot!.querySelector(".word")!.textContent).toBe("Replace");
  });
});
