import { expect, it } from "vitest";
import { isShortHeight, rectsOverlap } from "./layout.js";
import { faceCardIn, faceTagRoom, heroPlaceWidth, isTallRow } from "./low-table.js";
import { tagSpot } from "./picture-tile.js";

it("is for low tables alone: no phone, tablet or desktop draws a hero's tile as a card", () => {
  const place = { x: 0, y: 0, width: 200, height: 280 };
  for (const [width, height] of [
    [375, 667],
    [860, 360],
    [768, 1024],
    [1024, 768],
    [1280, 720],
    [1720, 720],
    [1920, 1080],
  ] as const) {
    expect(isShortHeight({ width, height })).toBe(false);
  }
  expect(faceCardIn({}, place)).toBeNull();
  expect(faceCardIn({ lowTable: true }, place)?.width).toBe(200);
});

it("gives the hero a whole card's width, less for the allies, and a tile's where that is none", () => {
  expect(heroPlaceWidth(456, 197, 170)).toBe(141);
  expect(heroPlaceWidth(279, 197, 86)).toBe(111);
  expect(heroPlaceWidth(211, 197, 86)).toBe(86);
});

it("holds a tall row only in a place wide for its height", () => {
  expect(isTallRow({ width: 502, height: 142 })).toBe(true);
  expect(isTallRow({ width: 502, height: 60 })).toBe(false);
  expect(isTallRow({ width: 200, height: 160 })).toBe(false);
});

it("lays a damage note on a whole card off its numbers and its hit points", () => {
  const card = { width: 104, height: 145 };
  const room = faceTagRoom(card);
  const note = tagSpot(room, 78, 18)!;
  expect(note.y + note.height).toBeLessThanOrEqual(card.height * 0.82);
  for (const stat of room.stats) expect(rectsOverlap(note, stat)).toBe(false);
});

it("keeps a target's note off the villain's labels, and covers them only where it has no other place", () => {
  const labels = (card: { width: number; height: number }, y: readonly number[]) =>
    y.map((at) => ({ x: card.width * 0.42, y: at, width: card.width * 0.55, height: 14 }));
  const card = { width: 140, height: 196 };
  const two = labels(card, [151, 134]);
  expect(two.some((label) => rectsOverlap(tagSpot(faceTagRoom(card), 76, 24)!, label))).toBe(true);
  expect(two.some((label) => rectsOverlap(tagSpot(faceTagRoom(card, two), 76, 24)!, label))).toBe(false);
  const least = { width: 100, height: 140 };
  expect(tagSpot(faceTagRoom(least, labels(least, [103, 86])), 76, 24)).not.toBeNull();
});
