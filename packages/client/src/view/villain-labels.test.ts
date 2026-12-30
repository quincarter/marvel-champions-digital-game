import { describe, expect, it } from "vitest";
import { rectsOverlap, type Rect } from "./layout.js";
import { labelledCard, steadyLabelRoom } from "./villain-labels.js";

const CARD: Rect = { x: 100, y: 40, width: 160, height: 224 };
const TILE: Rect = { x: 280, y: 60, width: 94, height: 130 };
const LABELS = ["Can't be hurt", "Active", "Boost ×1"];
const inside = (a: Rect, b: Rect): boolean =>
  a.x >= b.x && a.y >= b.y && a.x + a.width <= b.x + b.width && a.y + a.height <= b.y + b.height;

describe.each(["above", "below"] as const)("the villain's labels %s his card", (place) => {
  it.each([
    ["card", CARD],
    ["tile", TILE],
  ] as const)("stand clear of his %s and of each other, all inside his room", (shape, room) => {
    const { card, spots } = labelledCard(room, place, LABELS, { shape });
    const placed = spots.filter((spot) => spot !== null);
    expect(placed.length).toBeGreaterThan(1);
    placed.forEach((spot, index) => {
      expect(inside(spot, room)).toBe(true);
      expect(place === "above" ? spot.y + spot.height <= card.y : spot.y >= card.y + card.height).toBe(true);
      placed.slice(index + 1).forEach((other) => expect(rectsOverlap(spot, other)).toBe(false));
    });
    expect(inside(card, room)).toBe(true);
  });
});

it("keeps a whole card's proportions, against the side his attachments peek out at", () => {
  const { card } = labelledCard(CARD, "below", LABELS, { shape: "card", towards: "right" });
  expect(card.width / card.height).toBeCloseTo(CARD.width / CARD.height, 1);
  expect(card.x + card.width).toBe(CARD.x + CARD.width);
});

it("takes no more than two rows, and gives no spot to a label past them", () => {
  const many = Array.from({ length: 6 }, (_, at) => `Lasting effect number ${at}`);
  const { card, spots } = labelledCard(CARD, "above", many, { shape: "card" });
  expect(spots.map((spot) => spot !== null)).toEqual([true, true, false, false, false, false]);
  expect(card.height).toBeGreaterThan(CARD.height * 0.8);
});

it("keeps his card the same size with a label and with none, so a boost card never moves him", () => {
  const { card } = labelledCard(CARD, "above", [], { shape: "card" });
  expect(card).toEqual(labelledCard(CARD, "above", ["Boost ×1"], { shape: "card" }).card);
});

it.each([
  ["a whole card at the least it is read at", "card", { x: 0, y: 0, width: 100, height: 140 }],
  ["a phone's tile while the villain acts", "tile", { x: 0, y: 0, width: 56, height: 79 }],
] as const)("takes nothing from %s: its labels stay on it", (_name, shape, room) => {
  expect(labelledCard(room, "above", ["Can't be hurt"], { shape })).toEqual({ card: room, spots: [null] });
});

it("leaves the second row on his card where only one leaves it large enough", () => {
  const { card, spots } = labelledCard({ x: 0, y: 0, width: 56, height: 90 }, "below", LABELS, { shape: "tile" });
  expect(card.height).toBe(73);
  expect(spots.map((spot) => spot !== null)).toEqual([true, false, false]);
});

it("starts the labels at his card's own left edge", () => {
  const { card, spots } = labelledCard(CARD, "below", ["Can't be hurt"], { shape: "card" });
  expect(spots[0]!.x).toBe(card.x);
});

it("asks a side for the same room with no label, one, or a boost card's beside it", () => {
  const asked = (heights: readonly number[]): number =>
    heights.reduce((sum, height) => sum + height, 0) + steadyLabelRoom(heights, 22);
  expect([[], [22], [22, 22]].map(asked)).toEqual([44, 44, 44]);
  expect(asked([22, 22, 22])).toBe(66);
});
