// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";

vi.mock("../scenes/report-button.js", () => ({ openReportIssue: vi.fn() }));
vi.mock("../view/chrome-layer-model.js", () => ({
  chromeLayerInput: () => ({ theme: null, language: null, music: null, report: null, toasts: [] }),
}));

import type Phaser from "phaser";
import { setChromeCover } from "../ui/chrome-cover.js";
import { mountChromeLayer } from "./chrome-layer.js";

describe("the chrome layer under an enlarged card (#1487)", () => {
  it("cuts the card out of itself, follows a resize, and is whole again once the card goes", () => {
    const gameSize = { width: 360, height: 788 };
    const resized = new Set<() => void>();
    const game = {
      domContainer: document.body,
      scale: {
        gameSize,
        on: (_event: string, fn: () => void) => resized.add(fn),
        off: (_event: string, fn: () => void) => resized.delete(fn),
      },
      scene: { getScene: () => null },
    } as unknown as Phaser.Game;
    const unmount = mountChromeLayer(game);
    const layer = document.querySelector<HTMLElement>("mc-chrome-layer")!;
    expect(layer.style.clipPath).toBe("");

    const card = {};
    setChromeCover(card, { x: 40, y: 8, width: 270, height: 390 });
    expect(layer.style.clipPath).toContain("M40 8H310V398H40Z");
    expect(layer.style.clipPath).toContain("H360V788");

    Object.assign(gameSize, { width: 900, height: 788 });
    for (const fn of resized) fn();
    expect(layer.style.clipPath, "buttons past the old edge are not cut off").toContain("H900V788");

    setChromeCover(card, null);
    expect(layer.style.clipPath).toBe("");
    unmount();
    expect(resized.size).toBe(0);
  });
});
