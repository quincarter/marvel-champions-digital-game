import { tagPlace, tagSpot } from "./picture-tile.js";
import { describe, expect, it } from "vitest";
import { rectsOverlap, type Rect, type TableSide } from "./layout.js";
import {
  SCAN_PICTURE_WINDOW,
  aimCrop,
  clearOfFoot,
  inShape,
  faceTargetY,
  paintingShowsSide,
  twoLineTag,
  scanRegionHeight,
  cardGrid,
  besideName,
  heroTagPlace,
  lowRingRoom,
  morePress,
  besidePile,
  chipRow,
  nameInRow,
  lowCeiling,
  flowPills,
  innerEdgeAt,
  pictureStrips,
  planSideStack,
  scanCrop,
  sidePolygon,
  sideMarkPlace,
  sideNoteRoom,
  sideRingShape,
  sideSizes,
  sideTagOf,
  visibleSideRect,
  type SideBlock,
  type SideStackInput,
  sideTagRoom,
} from "./side-panel-layout.js";

const hero: TableSide = {
  rect: { x: 0, y: 60, width: 300, height: 800 },
  info: { x: 10, y: 600, width: 230, height: 230 },
  lean: { edge: "right", by: 50 },
};
const villain: TableSide = {
  rect: { x: 1100, y: 60, width: 300, height: 800 },
  info: { x: 1160, y: 600, width: 230, height: 230 },
  lean: { edge: "left", by: 50 },
};

describe("the slanted shape", () => {
  it("brings the hero's edge in toward the foot and runs the villain's parallel to it", () => {
    expect([innerEdgeAt(hero, 60), innerEdgeAt(hero, 860)]).toEqual([300, 250]);
    expect([innerEdgeAt(villain, 60), innerEdgeAt(villain, 860)]).toEqual([1150, 1100]);
    expect(sidePolygon(hero)).toHaveLength(4);
  });

  it("keeps the numbers clear of the edge", () => {
    expect(hero.info.x + hero.info.width).toBeLessThanOrEqual(innerEdgeAt(hero, 860));
    expect(villain.info.x).toBeGreaterThanOrEqual(innerEdgeAt(villain, 600));
  });

  it("gives two sides that overlap at the top separate tap rects", () => {
    const left: TableSide = { ...hero, rect: { x: 0, y: 0, width: 402, height: 300 }, lean: { edge: "right", by: 40 } };
    const right: TableSide = {
      ...villain,
      rect: { x: 366, y: 0, width: 402, height: 300 },
      lean: { edge: "left", by: 40 },
    };
    expect(rectsOverlap(visibleSideRect(left), visibleSideRect(right))).toBe(false);
  });

  it("cuts a picture into strips that stay within 2px of the edge", () => {
    for (const side of [hero, villain]) {
      const strips = pictureStrips(side);
      expect(strips.reduce((sum, strip) => sum + strip.height, 0)).toBeCloseTo(800);
      for (const strip of strips) {
        const edge = side.lean.edge === "right" ? strip.x + strip.width : strip.x;
        expect(Math.abs(edge - innerEdgeAt(side, strip.y))).toBeLessThanOrEqual(2);
      }
    }
  });
});

it("never shows a scan outside its picture window", () => {
  const source = { width: 630, height: 880 };
  for (const region of [
    { x: 0, y: 0, width: 324, height: 700 },
    { x: 0, y: 0, width: 420, height: 200 },
  ]) {
    const { scale, cropX, cropY } = scanCrop(source, region, 90);
    const foot = cropY + region.height / scale;
    expect(foot).toBeLessThanOrEqual(source.height * (SCAN_PICTURE_WINDOW.y + SCAN_PICTURE_WINDOW.height) + 0.01);
    expect(cropY).toBeGreaterThanOrEqual(source.height * SCAN_PICTURE_WINDOW.y - 0.01);
    expect(cropX + region.width / scale).toBeLessThanOrEqual(source.width + 0.01);
  }
});

it("reaches a scan's picture down into the info block", () => {
  expect(scanRegionHeight(hero)).toBeGreaterThan(hero.info.y - hero.rect.y);
});

it("lifts the face of a tall painting above the numbers of a short, wide side", () => {
  const short: TableSide = {
    rect: { x: 0, y: 0, width: 420, height: 320 },
    info: { x: 10, y: 140, width: 360, height: 180 },
    lean: { edge: "right", by: 45 },
  };
  const source = { width: 1000, height: 1600 };
  const target = faceTargetY(short);
  const crop = aimCrop(source, short.rect, { x: 0.5, y: 0.22 }, target);
  expect((source.height * 0.22 - crop.cropY) * crop.scale).toBeCloseTo(target);
  expect(target).toBeLessThan(short.info.y - short.rect.y);
});

it("keeps every word of a corner tag but the villain's own", () => {
  expect(sideTagOf("Villain · Stage I · Crisis", "villain")).toBe("Stage I · Crisis");
  expect(sideTagOf("Neutral villain", "villain")).toBe("Neutral villain");
  expect(sideTagOf("Alter-ego · Justice", "hero")).toBe("Alter-ego · Justice");
});

it("breaks a long tag between its parts, losing none of them", () => {
  const lines = twoLineTag("Stage II · Victory 1/3 · Crisis").split("\n");
  expect(lines).toEqual(["Stage II", "Victory 1/3 · Crisis"]);
  expect(twoLineTag("Neutral villain")).toBe("Neutral villain");
});

it("stops a side at the top of whatever covers its foot", () => {
  const actionBar: Rect = { x: 1000, y: 780, width: 400, height: 80 };
  const basics: Rect = { x: 0, y: 790, width: 250, height: 70 };
  for (const [side, cover] of [
    [villain, actionBar],
    [hero, basics],
  ] as const) {
    const clear = clearOfFoot(visibleSideRect(side), [actionBar, basics]);
    expect(rectsOverlap(clear, cover)).toBe(false);
    expect(clear.y + clear.height).toBe(cover.y);
  }
  expect(clearOfFoot(hero.rect, [actionBar])).toEqual(hero.rect);
});

it("shows a villain's painting only for the face it depicts", () => {
  const goblin = [
    { side: "A", name: "Norman Osborn" },
    { side: "B", name: "Green Goblin" },
  ];
  expect(paintingShowsSide(goblin, "A", "A")).toBe(true);
  expect(paintingShowsSide(goblin, "A", "B")).toBe(false);
  const hela = [
    { side: "A", name: "Hela" },
    { side: "B", name: "Hela" },
  ];
  expect(paintingShowsSide(hela, undefined, "B")).toBe(true);
});

describe("the sizes", () => {
  it("fits three starbursts across a narrow side", () => {
    const { burst } = sideSizes({ x: 0, y: 500, width: 160, height: 200 }, 0, 3);
    expect(burst * 3 + 20).toBeLessThanOrEqual(160);
  });

  it("keeps what hangs off the last starburst inside the side", () => {
    const hangs = (burst: number): number => Math.round(burst * 0.4);
    const { burst } = sideSizes({ x: 0, y: 500, width: 129, height: 210 }, 0, 2, hangs);
    expect(burst * 2 + 10 + hangs(burst)).toBeLessThanOrEqual(129);
    expect(burst).toBeGreaterThan(40);
  });

  it("shrinks everything on a short side", () => {
    const info = { x: 0, y: 90, width: 340, height: 110 };
    const tight = sideSizes(info, 90, 2);
    const roomy = sideSizes(info, 0, 2);
    expect(tight.nameSize).toBeLessThan(roomy.nameSize);
    expect(tight.statHeight + tight.hpHeight).toBeLessThan(roomy.statHeight + roomy.hpHeight);
  });
});

it("wraps pills and keeps each row against its side", () => {
  const { places, height } = flowPills([80, 80, 80], 180, "right");
  expect(places.map((place) => place.row)).toEqual([0, 0, 1]);
  expect(places[1]!.x + places[1]!.width).toBe(180);
  expect(places[2]!.x + places[2]!.width).toBe(180);
  expect(height).toBe(45);
});

const info: Rect = { x: 10, y: 500, width: 250, height: 200 };
const stack = (blocks: readonly SideBlock[], extra: Partial<SideStackInput> = {}) =>
  planSideStack({
    info,
    ceiling: 100,
    statHeight: 60,
    hpHeight: 28,
    nameHeight: 40,
    pillsHeight: 20,
    blocks,
    ...extra,
  });
const block = (key: string, priority: number, count = 1): SideBlock => ({ key, priority, count, height: 40 });

describe("the stack", () => {
  it("stands bottom up: stats, health, name, pills, then notes in reading order", () => {
    const plan = stack([block("a", 2), block("b", 1)]);
    const order = [plan.blocks.get("a")!, plan.blocks.get("b")!, plan.pills!, plan.name, plan.hp!, plan.stat!];
    order.slice(1).forEach((rect, index) => expect(rect.y).toBeGreaterThan(order[index]!.y));
    expect(plan.stat!.y + plan.stat!.height).toBe(700);
    expect(plan.more).toBeNull();
  });

  it("folds what matters least into a count, and nothing passes the ceiling", () => {
    const blocks = [block("trait", 9), block("thumbs", 8, 4), block("ability", 0), block("threat", 3)];
    const plan = stack(blocks, { ceiling: 380 });
    expect([...plan.blocks.keys()].sort()).toEqual(["ability", "threat"]);
    expect(plan.folded).toEqual(["trait", "thumbs"]);
    expect(plan.more!.count).toBe(5);
    expect(plan.top).toBeGreaterThanOrEqual(380);
  });

  it("keeps no room for starbursts when the stats are drawn elsewhere", () => {
    const plan = stack([], { statHeight: 0 });
    expect(plan.stat).toBeNull();
    expect(plan.hp!.y + plan.hp!.height).toBe(700);
    expect(plan.more).toBeNull();
  });
});

it("gives every card in a row a slot, wrapping rather than leaving one out", () => {
  const area = { x: 0, y: 0, width: 500, height: 250 };
  for (const count of [1, 4, 12]) {
    const slots = cardGrid(area, count);
    expect(slots).toHaveLength(count);
    for (const slot of slots) {
      expect(slot.x + slot.width).toBeLessThanOrEqual(501);
      expect(slot.y + slot.height).toBeLessThanOrEqual(251);
    }
    slots.forEach((a, i) => slots.slice(i + 1).forEach((b) => expect(rectsOverlap(a, b)).toBe(false)));
  }
});

it("stands rows further apart than columns, for the chips over a tile", () => {
  const slots = cardGrid({ x: 0, y: 0, width: 260, height: 420 }, 6, 8, 260, 30);
  const [first, second] = slots;
  const below = slots.find((slot) => slot.y > first!.y)!;
  expect(second!.x - (first!.x + first!.width)).toBeLessThanOrEqual(9);
  expect(below.y - (first!.y + first!.height)).toBe(38);
  for (const slot of slots) expect(slot.y + slot.height).toBeLessThanOrEqual(420);
});

it("rings a whole side along its slant, inside the screen and clear of what stands at its foot", () => {
  const [topLeft, topRight, footRight, footLeft] = sideRingShape(hero);
  expect([topLeft, footLeft]).toEqual([
    { x: 3, y: 63 },
    { x: 3, y: 862 },
  ]);
  expect(topRight!.x - footRight!.x).toBe(hero.lean.by);
});

it("notes what an answer does over a side's picture, clear of a low side's corner tag", () => {
  const slantRight = [
    { x: 0, y: 0 },
    { x: 200, y: 0 },
    { x: 160, y: 500 },
    { x: 0, y: 500 },
  ];
  expect(sideMarkPlace({ x: 0, y: 0, width: 200, height: 500 }, slantRight, 300)).toMatchObject({
    labelX: 100,
    labelFoot: 292,
  });
  const low = { x: 400, y: 0, width: 400, height: 160 };
  expect(sideMarkPlace(low, slantRight, 60).labelX).toBeGreaterThan(600);
  const slantLeft = [
    { x: 40, y: 0 },
    { x: 200, y: 0 },
    { x: 200, y: 500 },
    { x: 0, y: 500 },
  ];
  expect(sideMarkPlace(low, slantLeft, 60).labelX).toBeLessThan(600);
});

it("takes a press on a side's own picture, on either side of the slant", () => {
  const rect = { x: 100, y: 0, width: 200, height: 400 };
  const hero = sidePolygon({ rect, info: rect, lean: { edge: "right", by: 40 } });
  expect(inShape(hero, 295, 5)).toBe(true);
  expect(inShape(hero, 295, 395)).toBe(false);
  expect(inShape(hero, 255, 395)).toBe(true);
  expect(inShape(hero, 95, 200)).toBe(false);
  const villain = sidePolygon({ rect, info: rect, lean: { edge: "left", by: 40 } });
  expect(inShape(villain, 105, 5)).toBe(false);
  expect(inShape(villain, 105, 395)).toBe(true);
});

it.each(["left", "right"] as const)(
  "keeps a low side's stats and its +N apart in one row, stats on the %s",
  (align) => {
    const row: Rect = { x: 8, y: 150, width: 160, height: 18 };
    const { chips, more } = chipRow(row, [34, 34, 34], align);
    const outer = align === "left" ? chips[0]!.x : chips[2]!.x + chips[2]!.width;
    expect(outer).toBe(align === "left" ? row.x : row.x + row.width);
    for (const chip of chips) expect(rectsOverlap(chip, more!)).toBe(false);
  },
);

it("names a card between the +N and a low villain's chips, over the +N's place when nothing folds", () => {
  const row: Rect = { x: 1180, y: 150, width: 250, height: 18 };
  const laid = chipRow(row, [48, 45], "right");
  const beside = nameInRow(row, laid, true)!;
  for (const at of [...laid.chips, laid.more!]) expect(rectsOverlap(beside, at)).toBe(false);
  const wide = nameInRow(row, laid, false)!;
  expect(wide.x).toBe(row.x);
  expect(wide.x + wide.width).toBe(beside.x + beside.width);
  // No name worth reading fits a narrower side: the card is counted there.
  const narrow = { ...row, width: 170 };
  expect(nameInRow(narrow, chipRow(narrow, [48, 45], "right"), true)).toBeNull();
});

it.each(["left", "right"] as const)(
  "keeps the stats inside a narrow side, with no +N beside them, on the %s",
  (align) => {
    const row: Rect = { x: 8, y: 150, width: 98, height: 18 };
    const { chips, more } = chipRow(row, [41, 47, 41], align);
    expect(more).toBeNull();
    expect(chips[0]!.x).toBeGreaterThanOrEqual(row.x);
    expect(chips[2]!.x + chips[2]!.width).toBeLessThanOrEqual(row.x + row.width);
    expect(rectsOverlap(chips[0]!, chips[1]!) || rectsOverlap(chips[1]!, chips[2]!)).toBe(false);
  },
);

it("puts Team-Up rings past the end of the name, unless a note stands over it", () => {
  const info: Rect = { x: 6, y: 40, width: 165, height: 88 };
  const name: Rect = { x: 6, y: 50, width: 93, height: 24 };
  const room = besideName(info, name, 26, 50, 37, 32)!;
  expect(rectsOverlap(room, name)).toBe(false);
  expect(room.x + room.width).toBeLessThanOrEqual(info.x + info.width);
  expect(besideName(info, name, 26, 28, 37, 32)).toBeNull();
  expect(besideName(info, { ...name, width: 150 }, 26, 50, 37, 32)).toBeNull();
});

describe("a low side's hero tag and rings", () => {
  // An upright iPhone SE's hero side.
  const info: Rect = { x: 6, y: 80, width: 165, height: 86 };
  const sizes = [34, 34, 34];
  const chips = chipRow({ ...info, height: 18 }, sizes, "left");

  it("puts the tag beside the name, else beside the stats before the +N, else in the corner", () => {
    expect(heroTagPlace(info, 50, 100, chips)).toEqual({ at: "name" });
    const short = chipRow({ ...info, height: 18 }, [34], "left");
    const beside = heroTagPlace(info, 60, 140, short);
    expect(beside.at).toBe("chips");
    if (beside.at === "chips") expect(beside.x + 60).toBeLessThan(short.more!.x);
    expect(heroTagPlace(info, 60, 140, chips)).toEqual({ at: "corner" });
  });

  it("keeps a ring on the side with a +N folded and a tag beside the name, clear of the words and the token", () => {
    const blocks: SideBlock[] = [{ key: "hand", height: 24, priority: 0, count: 1 }];
    const plan = planSideStack({
      info,
      ceiling: 110,
      statHeight: 18,
      hpHeight: 20,
      nameHeight: 28,
      pillsHeight: 0,
      blocks,
      statsOverName: true,
      moreAt: chips.more,
    });
    expect(plan.more).not.toBeNull();
    for (const [folded, reach] of [
      [plan, 120],
      [{ ...plan, more: null }, info.width],
    ] as const) {
      const room = lowRingRoom(info, folded, reach, 40, 37, 32)!;
      expect(room.x).toBeGreaterThanOrEqual(37);
      expect(room.y + room.height).toBeLessThanOrEqual(plan.stat!.y);
    }
    // Statuses over the words leave no room at all.
    expect(lowRingRoom(info, { ...plan, top: 70 }, 120, 40, 37, 32)).toBeNull();
    // The +N is pressed over the name, never over the notes, which end a gap above it.
    expect(morePress(plan.more!.rect).y).toBeGreaterThan(plan.stat!.y - 6);
  });
});

it("puts Team-Up rings between the corner tag and the dealt pile, or nowhere", () => {
  const info: Rect = { x: 6, y: 40, width: 165, height: 88 };
  const pile: Rect = { x: 154, y: 8, width: 25, height: 40 };
  const short: Rect = { x: 45, y: 4, width: 50, height: 20 };
  const room = besidePile(info, pile, short, 37, 32)!;
  expect(rectsOverlap(room, short) || rectsOverlap(room, pile)).toBe(false);
  expect(besidePile(info, pile, { ...short, width: 91 }, 37, 32)).toBeNull();
  // A tag above the pile leaves the width beside it.
  expect(besidePile(info, { ...pile, y: 30 }, { ...short, width: 91 }, 37, 32)?.x).toBe(37);
});

it("keeps the upper part of a low side for the face, unless its corners already push the notes lower", () => {
  const rect: Rect = { x: 0, y: 40, width: 400, height: 230 };
  expect(lowCeiling(rect, 76)).toBeGreaterThan(rect.y + rect.height * 0.4);
  expect(lowCeiling({ ...rect, height: 130 }, 76)).toBe(76);
});

it("puts what a low side has no room for behind the +N in its stat row, and draws nothing over the ceiling", () => {
  const info: Rect = { x: 8, y: 80, width: 160, height: 100 };
  const more = { x: 134, width: 34 };
  const notes = ["hand", "ability", "attachments"].map((key, priority) => ({ key, height: 24, priority, count: 1 }));
  const plan = planSideStack({
    info,
    ceiling: 90,
    statHeight: 18,
    hpHeight: 20,
    nameHeight: 24,
    pillsHeight: 0,
    blocks: notes,
    statsOverName: true,
    moreAt: more,
  });
  expect(plan.more?.rect).toEqual({ ...plan.stat, ...more });
  // The health bar is at the foot, with the name and then the stats over it.
  expect(plan.hp!.y + plan.hp!.height).toBe(info.y + info.height);
  expect(plan.name.y + plan.name.height).toBeLessThan(plan.hp!.y);
  expect(plan.stat!.y + plan.stat!.height).toBeLessThan(plan.name.y);
  expect(plan.more?.count).toBe(plan.folded.length);
  expect(plan.folded.length).toBeGreaterThan(0);
  expect(plan.top).toBeGreaterThanOrEqual(90);
});

it("leaves a word about a low side's character its picture, clear of the name and the statuses", () => {
  const shown: Rect = { x: 180, y: 60, width: 195, height: 130 };
  const info: Rect = { x: 200, y: 95, width: 169, height: 91 };
  const plan = {
    name: { x: 200, y: 115, width: 169, height: 22 },
    pills: { x: 200, y: 98, width: 169, height: 14 },
    stat: null,
    top: 98,
  };
  const { area, avoid } = sideTagRoom(shown, info, 80, plan, 60, "right", true);
  // Measured from the side's own corner.
  expect(area).toEqual({ x: 20, y: 23, width: 169, height: 54 });
  expect(avoid[0]).toEqual({ x: 129, y: 55, width: 60, height: 22 });
  expect(avoid).toHaveLength(2);
  // Nor on its stat chips, which stand over the name.
  const chips = { x: 200, y: 92, width: 169, height: 18 };
  expect(sideTagRoom(shown, info, 80, { ...plan, stat: chips }, 60, "right", true).avoid).toHaveLength(3);
  // The first player token lies in the hero's corner, over anything written there.
  expect(sideTagRoom(shown, info, 80, plan, 60, "right", true, [shown]).avoid).toContainEqual({ ...shown, x: 0, y: 0 });
  // A tall side has the picture alone, down to where the writing starts.
  const tall = sideTagRoom(shown, info, 80, plan, 60, "right", false);
  expect(tall.avoid).toEqual([]);
  expect(tall.area.height).toBe(98 - 3 - 83);
  // Held sideways: the wording that fits under the face, right over the writing, before two lines across it.
  const high = sideTagRoom(shown, info, 80, { ...plan, top: 203 }, 60, "right", false);
  const foot = high.area.y + high.area.height;
  const { spot, index } = tagPlace(high, [
    { width: 84, height: 40 },
    { width: 84, height: 15 },
  ])!;
  expect(index).toBe(1);
  expect(Math.abs(spot.y + spot.height - foot)).toBeLessThan(1);
  // A burst of damage on an attack's target still has the whole picture.
  expect(tagSpot(high, 112, 80)).not.toBeNull();
});

it("keeps a line about a button above all that is written, inside the slant", () => {
  for (const side of [hero, villain]) {
    const written = side.rect.y + side.rect.height * 0.7;
    const { x, width, foot } = sideNoteRoom(side, written);
    expect(foot).toBeLessThan(written);
    for (const at of [x, x + width]) expect(inShape(sidePolygon(side), at, foot)).toBe(true);
  }
});
