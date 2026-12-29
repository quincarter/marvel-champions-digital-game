import { describe, expect, it } from "vitest";
import { characterCardSpot, LEAST_SHOWN } from "./character-card.js";
import { innerEdgeAt } from "./side-panel-layout.js";
import { CARD_ASPECT, type Rect, type TableSide } from "./layout.js";

const hero: TableSide = {
  rect: { x: 0, y: 40, width: 324, height: 860 },
  info: { x: 9, y: 600, width: 252, height: 230 },
  lean: { edge: "right", by: 54 },
};
const villain: TableSide = {
  rect: { x: 1116, y: 40, width: 324, height: 860 },
  info: { x: 1179, y: 500, width: 252, height: 230 },
  lean: { edge: "left", by: 54 },
};
const inside = (at: Rect, box: Rect): boolean =>
  at.x >= box.x && at.y >= box.y && at.x + at.width <= box.x + box.width && at.y + at.height <= box.y + box.height;

describe("a shown card", () => {
  it.each([
    ["hero", hero],
    ["villain", villain],
  ])("stands on the %s's side, over their words and under the tag", (_name, side) => {
    const spot = characterCardSpot(side, { mode: "shown", under: "edge", peek: 28 }, { stackTop: 650, tagFoot: 70 });
    expect(spot.mode).toBe("shown");
    expect(inside(spot.rest, side.rect)).toBe(true);
    expect(spot.rest.y + spot.rest.height).toBeLessThan(650);
    expect(spot.rest.height).toBeGreaterThanOrEqual(LEAST_SHOWN);
    expect(spot.rest.width / spot.rest.height).toBeCloseTo(CARD_ASPECT, 2);
  });

  it("moves up for the small cards over the words, and shrinks only where the face has no more to give", () => {
    const card = { mode: "shown", under: "edge", peek: 28 } as const;
    const { rest } = characterCardSpot(hero, card, { stackTop: 650, tagFoot: 70 });
    const keeps = rest.height;
    expect(characterCardSpot(hero, card, { stackTop: 580, tagFoot: 70, keeps }).rest).toEqual({
      ...rest,
      y: rest.y - 70,
    });
    const low = characterCardSpot(hero, card, { stackTop: 420, tagFoot: 70, keeps }).rest;
    expect(low.height).toBeLessThan(keeps);
    expect(low.y).toBeGreaterThanOrEqual(hero.rect.y + hero.rect.height * 0.15);
  });

  it("is tucked where the words leave no card's height", () => {
    const spot = characterCardSpot(hero, { mode: "shown", under: "edge", peek: 28 }, { stackTop: 350, tagFoot: 70 });
    expect(spot.mode).toBe("unseen");
    expect(spot.edge).toBeNull();
    // Wholly under the side at its head and its foot, so that a card put here goes out of sight.
    const reach = Math.min(...[spot.rest.y, spot.rest.y + spot.rest.height].map((y) => innerEdgeAt(hero, y)));
    expect(spot.rest.x + spot.rest.width).toBeLessThanOrEqual(reach);
    const face = characterCardSpot(hero, { mode: "shown", under: "foot", peek: 0 }, { stackTop: 120, tagFoot: 60 });
    expect(face.edge).toBeNull();
    expect(face.out.y).toBeGreaterThanOrEqual(hero.rect.y + hero.rect.height);
  });
});

describe("a tucked card", () => {
  it.each([
    ["hero", hero, 1],
    ["villain", villain, -1],
  ])("shows an edge past the %s's side and slides out wholly clear of it", (_name, side, away) => {
    const spot = characterCardSpot(side, { mode: "tucked", under: "edge", peek: 28 }, { stackTop: 650, tagFoot: 70 });
    const { rest, out } = spot;
    const middle = innerEdgeAt(side, rest.y + rest.height / 2);
    const lead = away === 1 ? rest.x + rest.width : rest.x;
    expect((lead - middle) * away).toBeCloseTo(28, 0);
    for (const y of [out.y, out.y + out.height])
      expect(((away === 1 ? out.x : out.x + out.width) - innerEdgeAt(side, y)) * away).toBeGreaterThan(0);
  });

  it("under a face's foot shows its own foot below it and slides out downward", () => {
    const face: TableSide = { ...hero, rect: { x: 0, y: 36, width: 215, height: 180 } };
    const spot = characterCardSpot(face, { mode: "tucked", under: "foot", peek: 26 }, { stackTop: 120, tagFoot: 60 });
    expect(spot.rest.y + spot.rest.height).toBe(216 + 26);
    expect(spot.out.y).toBeGreaterThanOrEqual(216);
    expect(spot.edge).toMatchObject({ y: 216, height: 26 });
  });

  it("starts higher on the face rather than being tucked where the words begin early", () => {
    const spot = characterCardSpot(hero, { mode: "shown", under: "edge", peek: 28 }, { stackTop: 420, tagFoot: 70 });
    expect(spot.mode).toBe("shown");
    expect(spot.rest.y).toBeGreaterThan(70);
  });
});
