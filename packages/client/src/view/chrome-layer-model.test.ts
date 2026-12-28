import { afterEach, describe, expect, it } from "vitest";
import { setChromeButton, setChromeHost, setQuietBar } from "../ui/chrome-state.js";
import { chromeLayerInput } from "./chrome-layer-model.js";
import { themeHitRect } from "./theme-button.js";

const rect = { x: 701, y: 6, width: 38, height: 30 };

afterEach(() => {
  for (const key of ["theme", "language", "music", "report"] as const) setChromeButton(key, { rect: null, lit: false });
});

describe("the chrome layer input", () => {
  it("draws nothing while every chrome scene hides its button", () => {
    expect(chromeLayerInput()).toEqual({
      theme: null,
      language: null,
      music: null,
      report: null,
      toasts: [],
      quiet: false,
    });
  });

  it("goes quiet with the bar of the scene its buttons stand in", () => {
    setQuietBar("Board", true);
    setChromeHost("Board");
    expect(chromeLayerInput().quiet).toBe(true);
    setChromeHost("Title");
    expect(chromeLayerInput().quiet).toBe(false);
    setQuietBar("Board", false);
  });

  it("gives the theme tab its drawn box and its touch-target press area", () => {
    const tab = { x: 700, y: 0, width: 34, height: 20 };
    setChromeButton("theme", { rect: tab, lit: false });
    const theme = chromeLayerInput().theme;
    expect(theme?.slot).toEqual(tab);
    expect(theme?.press).toEqual(themeHitRect(tab));
    expect(theme?.press.height).toBeGreaterThanOrEqual(32);
    expect(theme?.icon).toBe("moon");
  });

  it("carries a lit pop-up button and the language code", () => {
    setChromeButton("language", { rect, lit: true });
    setChromeButton("music", { rect, lit: false });
    const input = chromeLayerInput();
    expect(input.language).toMatchObject({ lit: true, label: "EN" });
    expect(input.music?.lit).toBe(false);
    expect(input.report).toBeNull();
  });
});
