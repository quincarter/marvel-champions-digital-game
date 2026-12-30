import { expect, it } from "vitest";
import type { Rect } from "./layout.js";
import { schemeNoteUnder } from "./scheme-note.js";

const area: Rect = { x: 0, y: 0, width: 600, height: 300 };
const card: Rect = { x: 300, y: 0, width: 290, height: 200 };

it("puts what a scheme gains each round under its card, only where nothing lies there", () => {
  const at = schemeNoteUnder(card, area, [{ x: 0, y: 0, width: 290, height: 300 }], 18)!;
  expect(at.y).toBeGreaterThan(card.y + card.height);
  expect(at.y + at.height).toBeLessThanOrEqual(area.height);
  expect(schemeNoteUnder(card, area, [{ x: 300, y: 210, width: 290, height: 90 }], 18)).toBeNull();
  expect(schemeNoteUnder(card, { ...area, height: 215 }, [], 18)).toBeNull();
});
