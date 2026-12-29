// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { collectStops } from "../../../../dom/element-stops.js";
import { defaultSettings, layoutOptionsOf, type Settings } from "../../../../settings.js";
import { characterCardsOf, LAYOUT_ID } from "../../face-off-card.js";
import type { McFaceOffOptions } from "../McFaceOffOptions.js";
import "../mc-face-off-options.js";

const app = vi.hoisted(() => ({ settings: null as unknown as Settings }));
vi.mock("../../../../session.js", () => ({ appSession: () => app }));

beforeEach(() => {
  app.settings = defaultSettings();
});
afterEach(() => document.body.replaceChildren());

async function mount(language: "en" | "es" = "en"): Promise<McFaceOffOptions> {
  const el = document.createElement("mc-face-off-options");
  el.stopPrefix = "option:";
  el.language = language;
  document.body.append(el);
  await settle(el);
  return el;
}
async function settle(el: McFaceOffOptions): Promise<void> {
  await el.updateComplete;
  await el.shadowRoot!.querySelector("mc-segments")!.updateComplete;
}
const cells = (el: McFaceOffOptions) => [
  ...el.shadowRoot!.querySelector("mc-segments")!.shadowRoot!.querySelectorAll("mc-segment-cell"),
];
const chosen = (el: McFaceOffOptions) => cells(el).flatMap((cell) => (cell.selected ? [cell.label] : []));

describe("mc-face-off-options", () => {
  it("starts on Shown, and a press saves the choice and marks it, unheard by the screen around", async () => {
    const el = await mount();
    const outside = vi.fn();
    el.addEventListener("mc-pressed", outside);
    expect(chosen(el)).toEqual(["Shown"]);
    const stop = collectStops(el, { includeHidden: true }).find((one) => one.key === "option:cards-tucked");
    stop!.element.click();
    await settle(el);
    expect(characterCardsOf(layoutOptionsOf(app.settings, LAYOUT_ID))).toBe("tucked");
    expect(chosen(el)).toEqual(["Tucked"]);
    expect(outside).not.toHaveBeenCalled();
  });

  it("speaks Spanish", async () => {
    expect(cells(await mount("es")).map((cell) => cell.label)).toEqual(["A la vista", "Asomando", "Ocultas"]);
  });
});
