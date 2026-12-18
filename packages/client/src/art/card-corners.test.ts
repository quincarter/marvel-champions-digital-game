// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import {
  CARD_CORNER_SHARE,
  cardCornerRadiusOf,
  cardCorners,
  onCardCornersChange,
  roundCardCorners,
  setCardCorners,
  type CornerContext,
} from "./card-corners.js";

afterEach(() => setCardCorners("square"));

/** A 2D context that only records what is drawn, and the composite in force when the shape is filled. */
function recordingContext() {
  const calls: string[] = [];
  const context: CornerContext & { calls: string[] } = {
    calls,
    globalCompositeOperation: "source-over",
    fillStyle: "#fff",
    beginPath: () => calls.push("beginPath"),
    moveTo: (x, y) => calls.push(`moveTo ${x},${y}`),
    lineTo: (x, y) => calls.push(`lineTo ${x},${y}`),
    arcTo: (x1, y1, x2, y2, r) => calls.push(`arcTo ${x1},${y1} ${x2},${y2} r${r}`),
    closePath: () => calls.push("closePath"),
    fill: () => calls.push(`fill ${context.globalCompositeOperation}`),
    save: () => calls.push("save"),
    restore: () => {
      calls.push("restore");
      context.globalCompositeOperation = "source-over";
    },
  };
  return context;
}

describe("card corners", () => {
  it("rounds by a printed card's 3 mm on its short side, either way up", () => {
    expect(cardCornerRadiusOf(600, 840)).toBeCloseTo(600 * CARD_CORNER_SHARE);
    expect(cardCornerRadiusOf(840, 600)).toBeCloseTo(600 * CARD_CORNER_SHARE);
    expect(cardCornerRadiusOf(0, 840)).toBe(0);
  });

  it("keeps the picture only inside the rounded card, one arc at each corner, and puts the context back", () => {
    const context = recordingContext();
    roundCardCorners(context, 100, 140);
    const r = cardCornerRadiusOf(100, 140);
    expect(context.calls.filter((c) => c.startsWith("arcTo"))).toEqual([
      `arcTo 100,0 100,${r} r${r}`,
      `arcTo 100,140 ${100 - r},140 r${r}`,
      `arcTo 0,140 0,${140 - r} r${r}`,
      `arcTo 0,0 ${r},0 r${r}`,
    ]);
    expect(context.calls).toContain("fill destination-in");
    expect(context.calls.at(-1)).toBe("restore");
    expect(context.globalCompositeOperation).toBe("source-over");
  });

  it("marks the page's root for the HTML pages, and tells listeners only when the style changes", () => {
    const heard: string[] = [];
    const stop = onCardCornersChange(() => heard.push(cardCorners()));
    setCardCorners("square");
    expect(document.documentElement.dataset.cardCorners).toBe("square");
    expect(heard).toEqual([]);
    setCardCorners("rounded");
    setCardCorners("rounded");
    expect(document.documentElement.dataset.cardCorners).toBe("rounded");
    expect(heard).toEqual(["rounded"]);
    stop();
    setCardCorners("square");
    expect(heard).toEqual(["rounded"]);
  });
});
