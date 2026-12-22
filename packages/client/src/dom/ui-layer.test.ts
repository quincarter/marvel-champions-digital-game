// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import type Phaser from "phaser";
import { surface } from "../tokens.js";
import { schemeColor } from "../view/color-scheme.js";
import { layerVariables, uiLayer } from "./ui-layer.js";

describe("uiLayer", () => {
  it("is the mc-screen size container for the components mounted in it", () => {
    const set = vi.spyOn(CSSStyleDeclaration.prototype, "setProperty");
    const domContainer = document.body.appendChild(document.createElement("div"));
    const layer = uiLayer({ domContainer } as unknown as Phaser.Game);
    expect(layer.parentElement).toBe(domContainer);
    expect(set).toHaveBeenCalledWith("container", "mc-screen / size");
    set.mockRestore();
    domContainer.remove();
  });
});

describe("layerVariables", () => {
  it("gives each token per channel, mapped through the color scheme", () => {
    const light = layerVariables("light", false);
    const dark = layerVariables("dark", false);
    expect(light["--mc-fill-paper"]).toBe(surface.paper.css);
    expect(dark["--mc-fill-paper"]).toBe(
      `#${schemeColor(surface.paper.hex, "fill", "dark").toString(16).padStart(6, "0")}`,
    );
    expect(dark["--mc-text-ink"]).toBe(
      `#${schemeColor(surface.ink.hex, "text", "dark").toString(16).padStart(6, "0")}`,
    );
  });

  it("draws small text larger on desktop, as Phaser's labels are", () => {
    expect(layerVariables("light", false)["--mc-small-11"]).toBe("11px");
    expect(layerVariables("light", true)["--mc-small-11"]).toBe("13px");
    expect(layerVariables("light", true)["--mc-small-9"]).toBe("11px");
  });
});

describe("layerVariables aspect chips", () => {
  it("gives each aspect its frame color and the word's ink, the same in both schemes", () => {
    for (const scheme of ["light", "dark"] as const) {
      const vars = layerVariables(scheme, false);
      expect(vars["--mc-fill-justice"]).toBe("#f4c20d");
      expect(vars["--mc-text-on-aggression"]).toBe("#ffffff");
      expect(vars["--mc-fill-pool"]).toBe("#f48fb1");
    }
  });
});
