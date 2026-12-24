import { describe, expect, it } from "vitest";
import {
  CHIP_WORDS_MIN_WIDTH,
  THUMB_MIN_WIDTH,
  badgeObstacles,
  cardThumbLayout,
  chipThumbSize,
  overlaps,
  pictureHidesWords,
  turnedRect,
  type ThumbRoom,
} from "./attachment-thumbs.js";
import type { AttachmentChip } from "./board-model.js";
import { CARD_ASPECT, cardStatColumn, type Rect } from "./layout.js";
import {
  STAT_BADGE_FREE_RING,
  STAT_BADGE_STROKE,
  chipReach,
  estimatedBadgeText,
  statBadgeGeometry,
} from "../ui/stat-badge-geometry.js";

const STATS = ["THW", "ATK"] as const;

const room = (face: Rect, count: number, star = false, bonus = 0): ThumbRoom => {
  const column = cardStatColumn(face, 2, true);
  return {
    face,
    top: face.y + 30,
    bottom: column.hp!.y - 3,
    obstacles: badgeObstacles(
      column.badges,
      STATS.map((stat) => ({ stat, bonus, star, consequential: true })),
    ),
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

describe("a picture beside an ally's consequential damage plates", () => {
  const cases = [false, true].flatMap((star) => [0, 1, -1].map((bonus) => [star, bonus] as const));
  it.each(cases)("covers none of them on any card size (star %s, bonus %s)", (star, bonus) => {
    let pictured = 0;
    for (let width = 64; width <= 240; width += 4) {
      const face: Rect = { x: 0, y: 0, width, height: Math.round(width / CARD_ASPECT) };
      for (const count of [1, 2, 3]) {
        const layout = cardThumbLayout(room(face, count, star, bonus));
        if (!layout) continue;
        pictured += 1;
        for (const { cx, cy, size } of cardStatColumn(face, 2, true).badges) {
          const parts = { size, star, consequential: true, ...estimatedBadgeText(size, "THW", bonus) };
          const stackChip = chipReach(statBadgeGeometry(parts).chip);
          const plate = statBadgeGeometry({ ...parts, stackChip }).consequential!;
          const edge = STAT_BADGE_STROKE.consequential / 2;
          const drawn: Rect = {
            x: cx + plate.x - edge,
            y: cy + plate.y - edge,
            width: plate.width + 2 * edge,
            height: plate.height + 2 * edge,
          };
          for (const box of layout.thumbs) expect(overlaps(box, drawn), `${width}px, ${count}`).toBe(false);
        }
      }
    }
    expect(pictured).toBeGreaterThan(0);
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

  it("turns clockwise, as the card does: what was at the bottom right lands at the bottom left", () => {
    const turned = turnedRect({ x: 70, y: 110, width: 20, height: 20 }, { x: 0, y: 0, width: 100, height: 140 });
    expect(turned.x + turned.width).toBeLessThan(50);
    expect(turned.y).toBeGreaterThan(70);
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
      tuckedNote: null,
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

  it("keeps the words for room to tuck cards under it, none there yet", () => {
    expect(pictureHidesWords(chip({ tuckedNote: "0 of 3 tucked" }))).toBe(true);
  });

  it("keeps the words for a counter goal with none placed yet, and for an owner", () => {
    expect(pictureHidesWords(chip({ counterGoals: { charm: 5 } }))).toBe(true);
    expect(pictureHidesWords(chip({ ownedBy: "Labor (Hercules)" }))).toBe(true);
  });
});

it("a free stat's green ring counts as part of its burst", () => {
  const [slot] = cardStatColumn({ x: 0, y: 0, width: 160, height: 224 }, 1, true).badges;
  const face = { stat: "ATK", bonus: 0, star: false, consequential: false };
  const [plain] = badgeObstacles([slot!], [face]);
  const [free] = badgeObstacles([slot!], [{ ...face, free: true }]);
  expect(plain!.y - free!.y).toBe(STAT_BADGE_FREE_RING / 2);
});
