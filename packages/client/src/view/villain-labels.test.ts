import { describe, expect, it } from "vitest";
import { rectsOverlap, type Rect } from "./layout.js";
import type { CharacterPanel } from "./board-model.js";
import { tilePlates } from "./tile-plates.js";
import { labelledCard, panelWithout, steadyLabelRoom, steadyLabelsOf, villainLabelsOf } from "./villain-labels.js";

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

const KINGPIN = {
  ...{
    cardType: "villain",
    subtitle: "",
    hp: { current: 9, max: 9 },
    boostCount: 0,
    effects: [],
    attachments: [],
    statuses: [],
  },
  ...{ keywords: [], grantedKeywords: [], inactiveKeywords: [], tuckedCount: 0 },
} as unknown as CharacterPanel;

it.each([
  ["no other label", {}],
  ['"Can\'t be hurt"', { unhurtable: true }],
  ['"Can\'t be hurt" and an effect', { unhurtable: true, effects: ["+1 ATK"] }],
] as const)("never moves him as a boost card comes and goes beside %s", (_name, more) => {
  const at = (width: number, boostCount: number) => {
    const panel = { ...KINGPIN, ...more, boostCount };
    const words = villainLabelsOf(panel).map((label) => label.words);
    const room = { ...CARD, width, height: Math.round(width * 1.4) };
    return labelledCard(room, "above", words, { shape: "card", steady: steadyLabelsOf(panel) });
  };
  for (let width = 110; width <= 260; width += 5) {
    expect(at(width, 1).card, `${width} px`).toEqual(at(width, 0).card);
    // Whatever row is free is the one away from his card.
    const last = at(width, 0)
      .spots.filter((spot) => spot !== null)
      .at(-1);
    if (last) expect(last.y + last.height + 3).toBe(at(width, 0).card.y);
  }
});

it("says a switched-off keyword once, and never as one in force", () => {
  const panel = { ...KINGPIN, keywords: ["steady"], inactiveKeywords: ["steady"] };
  const facts = { usable: false, refused: [], status: () => "", marks: [], width: 200 };
  const said = (off: readonly string[]): readonly string[] =>
    tilePlates(panelWithout(panel, new Set(off)), facts).map(({ words }) => words);
  expect(villainLabelsOf(panel).map(({ key }) => key)).toEqual(["inactive"]);
  expect(said([])).toEqual([villainLabelsOf(panel)[0]!.words]);
  expect(said(["inactive"])).toEqual([]);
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
