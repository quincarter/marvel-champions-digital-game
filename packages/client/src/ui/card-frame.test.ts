import { afterEach, describe, expect, it, vi } from "vitest";
import type Phaser from "phaser";
import { cardFrameRadius, fillCardShape, paintCardPanel, strokeCardShape, strokeShape } from "./card-frame.js";
import { cardCornerRadiusOf, setCardCorners } from "../art/card-corners.js";

afterEach(() => setCardCorners("square"));

/** The Graphics calls a frame draws with, recorded. */
function graphics() {
  const g = {
    fillRect: vi.fn(() => g),
    fillRoundedRect: vi.fn(() => g),
    strokeRect: vi.fn(() => g),
    strokeRoundedRect: vi.fn(() => g),
    fillStyle: vi.fn(() => g),
    lineStyle: vi.fn(() => g),
  };
  return g;
}

const card = { x: 10, y: 20, width: 100, height: 140 };

describe("card frames", () => {
  it("draws square while cards are square", () => {
    setCardCorners("square");
    const g = graphics();
    fillCardShape(g as unknown as Phaser.GameObjects.Graphics, card, 1);
    strokeCardShape(g as unknown as Phaser.GameObjects.Graphics, card);
    expect(cardFrameRadius(card)).toBe(0);
    expect(g.fillRect).toHaveBeenCalledWith(9, 19, 102, 142);
    expect(g.strokeRect).toHaveBeenCalledWith(10, 20, 100, 140);
    expect(g.fillRoundedRect).not.toHaveBeenCalled();
  });

  it("follows the scan's rounded corners, an edge grown outside it by as much again", () => {
    setCardCorners("rounded");
    const g = graphics();
    const r = cardCornerRadiusOf(100, 140);
    fillCardShape(g as unknown as Phaser.GameObjects.Graphics, card, 1);
    strokeCardShape(g as unknown as Phaser.GameObjects.Graphics, card, 0.5);
    expect(g.fillRoundedRect).toHaveBeenCalledWith(9, 19, 102, 142, r + 1);
    expect(g.strokeRoundedRect).toHaveBeenCalledWith(9.5, 19.5, 101, 141, r + 0.5);
    expect(g.fillRect).not.toHaveBeenCalled();
  });

  it("paints a card tile's frame in the card's shape, and a non-card ring stays square", () => {
    const g = graphics();
    const asGraphics = g as unknown as Phaser.GameObjects.Graphics;
    setCardCorners("rounded");
    const r = cardCornerRadiusOf(100, 140);
    paintCardPanel(asGraphics, card, "rest");
    expect(g.fillRoundedRect).toHaveBeenCalledWith(10, 20, 100, 140, r);
    expect(g.strokeRoundedRect).toHaveBeenCalledWith(10, 20, 100, 140, r);
    strokeShape(asGraphics, card, false, 4);
    expect(g.strokeRect).toHaveBeenCalledWith(6, 16, 108, 148);
    strokeShape(asGraphics, card, true, 4);
    expect(g.strokeRoundedRect).toHaveBeenLastCalledWith(6, 16, 108, 148, r + 4);

    setCardCorners("square");
    paintCardPanel(asGraphics, card, "rest");
    expect(g.fillRect).toHaveBeenCalledWith(10, 20, 100, 140);
  });
});
