// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import type { ControlGlyph } from "@mc/ui";
import "../mc-replay-menu";
import type { ReplayMenuModel } from "../mc-replay-menu.types";

afterEach(() => document.body.replaceChildren());

const glyph = { specs: [], height: 20, ground: "paper", openness: 1, width: 30 } as unknown as ControlGlyph;

const model: ReplayMenuModel = {
  heading: "Replay",
  groups: [
    [
      { key: "share", label: "Share link", kind: "secondary" },
      { key: "prevMoment", label: "Previous round or phase", kind: "secondary", disabled: "" },
    ],
    [],
    [{ key: "settings", label: "Settings", kind: "secondary" }],
  ],
  close: { key: "close", label: "Close", kind: "primary" },
  glyphs: { prevMoment: glyph, close: glyph },
};

async function menu() {
  const el = document.createElement("mc-replay-menu");
  el.model = model;
  document.body.append(el);
  await el.updateComplete;
  const buttons = [...el.shadowRoot!.querySelectorAll("mc-popup-button")];
  await Promise.all(buttons.map((button) => button.updateComplete));
  return { el, buttons };
}

describe("mc-replay-menu", () => {
  it("is a stop per button and Close, with nothing drawn for an empty group", async () => {
    const { el, buttons } = await menu();
    const stops = buttons.map((at) => at.shadowRoot!.querySelector<HTMLElement>("[data-stop]")!.dataset.stop);
    expect(stops).toEqual(["share", "prevMoment", "settings", "close"]);
    expect(el.shadowRoot!.querySelectorAll(".group")).toHaveLength(2);
  });

  it("says which button was pressed, and nothing for a dimmed one", async () => {
    const { el, buttons } = await menu();
    const seen: string[] = [];
    el.addEventListener("mc-activate", (event) => seen.push((event as CustomEvent<{ key: string }>).detail.key));
    for (const button of buttons.filter((at) => at.button!.key !== "settings"))
      button.shadowRoot!.querySelector("mc-button")!.shadowRoot!.querySelector("button")!.click();
    expect(seen).toEqual(["share", "close"]);
  });

  it("hangs each button's own glyph on it, and none on the others", async () => {
    const { buttons } = await menu();
    const hung = buttons.filter((button) => button.shadowRoot!.querySelector("mc-glyph-hint"));
    expect(hung.map((button) => button.button!.key)).toEqual(["prevMoment", "close"]);
  });
});
