import { describe, expect, it } from "vitest";
import {
  CHIP_WORDS_MIN_WIDTH,
  THUMB_MIN_WIDTH,
  badgeObstacle,
  cardThumbLayout,
  chipThumbSize,
  overlaps,
  pictureHidesWords,
  turnedRect,
  type ThumbRoom,
} from "./attachment-thumbs.js";
import type { AttachmentChip } from "./board-model.js";
import { cardStatColumn, type Rect } from "./layout.js";

const room = (face: Rect, count: number, marked = true): ThumbRoom => {
  const column = cardStatColumn(face, 2, true);
  return {
    face,
    top: face.y + 30,
    bottom: column.hp!.y - 3,
    obstacles: column.badges.map((slot) => badgeObstacle(slot, marked)),
    count,
  };
};

const within = (box: Rect, outer: ThumbRoom): boolean =>
  box.x >= outer.face.x &&
  box.x + box.width <= outer.face.x + outer.face.width &&
  box.y >= outer.top &&
  box.y + box.height <= outer.bottom;

describe("cardThumbLayout", () => {
  it.each([
    [{ x: 0, y: 0, width: 140, height: 195 }, 2],
    [{ x: 0, y: 0, width: 104, height: 145 }, 2],
    [{ x: 0, y: 0, width: 84, height: 117 }, 3],
    [{ x: 10, y: 20, width: 200, height: 280 }, 6],
  ])("keeps every box inside its room, off the badges and off each other (%o, %i)", (face, count) => {
    const space = room(face, count);
    const layout = cardThumbLayout(space);
    expect(layout).not.toBeNull();
    const boxes = [...layout!.thumbs, ...(layout!.more ? [layout!.more] : [])];
    for (const [index, box] of boxes.entries()) {
      expect(within(box, space)).toBe(true);
      expect(box.width).toBeGreaterThanOrEqual(THUMB_MIN_WIDTH);
      for (const obstacle of space.obstacles) expect(overlaps(box, obstacle)).toBe(false);
      for (const other of boxes.slice(index + 1)) expect(overlaps(box, other)).toBe(false);
    }
    expect(layout!.more !== null).toBe(layout!.thumbs.length < count);
  });

  it("shows every attachment when there is room", () => {
    expect(cardThumbLayout(room({ x: 0, y: 0, width: 160, height: 224 }, 2))!.more).toBeNull();
  });

  it("counts the rest in a +N box", () => {
    const layout = cardThumbLayout(room({ x: 0, y: 0, width: 110, height: 154 }, 8))!;
    expect(layout.thumbs.length).toBeGreaterThan(0);
    expect(layout.thumbs.length).toBeLessThan(8);
    expect(layout.more).not.toBeNull();
  });

  it("gives up on a card too small for a readable picture, so the words stay", () => {
    expect(cardThumbLayout(room({ x: 0, y: 0, width: 50, height: 70 }, 1))).toBeNull();
    expect(cardThumbLayout(room({ x: 0, y: 0, width: 160, height: 224 }, 0))).toBeNull();
  });
});

describe("badgeObstacle", () => {
  it("reaches further right for a consequential damage plate", () => {
    const slot = { cx: 20, cy: 60, size: 40 };
    expect(badgeObstacle(slot, true).width).toBeGreaterThan(badgeObstacle(slot, false).width);
  });
});

describe("chipThumbSize", () => {
  it("leaves the chip's words their width", () => {
    const size = chipThumbSize(200, 52)!;
    expect(200 - size.width - 8).toBeGreaterThanOrEqual(CHIP_WORDS_MIN_WIDTH);
    expect(chipThumbSize(90, 52)).toBeNull();
  });
});

describe("turnedRect", () => {
  it("keeps a turned card's rect inside its panel", () => {
    const panel = { x: 0, y: 0, width: 100, height: 140 };
    const turned = turnedRect(panel, panel);
    expect(turned.x).toBeCloseTo(0);
    expect(turned.width).toBeCloseTo(100);
    expect(turned.height).toBeCloseTo((100 * 100) / 140);
    expect(turned.y + turned.height / 2).toBeCloseTo(70);
  });
});

describe("which attachments keep their words (issue #1655)", () => {
  const chip = (over: Partial<AttachmentChip> = {}): AttachmentChip =>
    ({
      name: "Vibranium Armor",
      exhausted: false,
      counters: [],
      damage: 0,
      damageThreshold: null,
      faceup: true,
      ownedBy: null,
      tuckedCount: 0,
      ...over,
    }) as AttachmentChip;
  const cost = { phrase: "spend 2 physical", free: false, heroOnly: true };

  it("lets a picture stand in for a plain attachment, its damage, or a cost with icons", () => {
    expect(pictureHidesWords(chip())).toBe(false);
    expect(pictureHidesWords(chip({ damage: 2, damageThreshold: 5 }))).toBe(false);
    expect(pictureHidesWords(chip({ removalCost: { ...cost, icons: "ppg" } }))).toBe(false);
  });

  it("keeps the words for a removal with no icons, or with damage taking the tag", () => {
    expect(pictureHidesWords(chip({ removalCost: { ...cost, phrase: null, free: true } }))).toBe(true);
    expect(pictureHidesWords(chip({ removalCost: { ...cost, conditional: true } }))).toBe(true);
    expect(pictureHidesWords(chip({ removalCost: { ...cost, icons: "ppg" }, damage: 1 }))).toBe(true);
  });

  it("keeps the words for a counter goal with none placed yet, and for an owner", () => {
    expect(pictureHidesWords(chip({ counterGoals: { charm: 5 } }))).toBe(true);
    expect(pictureHidesWords(chip({ ownedBy: "Labor (Hercules)" }))).toBe(true);
  });
});
