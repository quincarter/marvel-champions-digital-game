import { afterEach, describe, expect, it, vi } from "vitest";
import type Phaser from "phaser";
import {
  cardFrameRadius,
  fillCardFoot,
  fillCardShape,
  paintCardPanel,
  strokeCardShape,
  strokeShape,
} from "./card-frame.js";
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
    // The frame's corner is the inset scan's, grown by the inset.
    const frame = cardCornerRadiusOf(94, 134) + 3;
    paintCardPanel(asGraphics, card, "rest");
    expect(g.fillRoundedRect).toHaveBeenCalledWith(10, 20, 100, 140, frame);
    expect(g.strokeRoundedRect).toHaveBeenCalledWith(10, 20, 100, 140, frame);
    strokeShape(asGraphics, card, false, 4);
    expect(g.strokeRect).toHaveBeenCalledWith(6, 16, 108, 148);
    strokeShape(asGraphics, card, true, 4);
    expect(g.strokeRoundedRect).toHaveBeenLastCalledWith(6, 16, 108, 148, r + 4);

    setCardCorners("square");
    paintCardPanel(asGraphics, card, "rest");
    expect(g.fillRect).toHaveBeenCalledWith(10, 20, 100, 140);
  });

  it("rounds only a foot band's bottom corners, and only while cards are rounded", () => {
    const g = graphics();
    const asGraphics = g as unknown as Phaser.GameObjects.Graphics;
    const band = { x: 10, y: 140, width: 100, height: 20 };
    setCardCorners("rounded");
    const r = cardCornerRadiusOf(100, 140);
    fillCardFoot(asGraphics, band, card);
    expect(g.fillRoundedRect).toHaveBeenCalledWith(10, 140, 100, 20, { tl: 0, tr: 0, bl: r, br: r });
    setCardCorners("square");
    fillCardFoot(asGraphics, band, card);
    expect(g.fillRect).toHaveBeenCalledWith(10, 140, 100, 20);
  });
});
