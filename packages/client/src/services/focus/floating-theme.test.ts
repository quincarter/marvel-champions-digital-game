// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { setChromeButton } from "../../ui/chrome-state.js";
import { FLOATING_THEME_STOP, floatingThemeStop } from "./floating-theme.js";

const RECT = { x: 300, y: 0, width: 40, height: 30 };

function mountLayer(): HTMLElement {
  const layer = document.createElement("mc-chrome-layer");
  const tab = document.createElement("mc-theme-tab");
  layer.attachShadow({ mode: "open" }).append(tab);
  document.body.append(layer);
  return tab;
}

afterEach(() => {
  document.body.replaceChildren();
  for (const key of ["theme", "music"] as const) setChromeButton(key, { rect: null, lit: false });
});

describe("floatingThemeStop", () => {
  it("is the chrome layer's dark mode tab while it floats alone, pressed by a click", () => {
    const tab = mountLayer();
    const click = vi.spyOn(tab, "click");
    setChromeButton("theme", { rect: RECT, lit: false });
    const stop = floatingThemeStop(document);
    expect(stop?.id).toBe(FLOATING_THEME_STOP);
    expect(stop?.element).toBe(tab);
    stop?.activate?.();
    expect(click).toHaveBeenCalledTimes(1);
  });

  it("is null while the top row is shown (the theme button sits in it) or the button is hidden", () => {
    mountLayer();
    expect(floatingThemeStop(document)).toBeNull();
    setChromeButton("theme", { rect: RECT, lit: false });
    setChromeButton("music", { rect: { ...RECT, x: 400 }, lit: false });
    expect(floatingThemeStop(document)).toBeNull();
  });
});
