/**
 * The geometry of a character drawn as a whole side of the table (`BoardLayout.sides`): the slanted shape, where its
 * picture is cut, and what stands where over its foot, with what folds away when there are many notes. Pure.
 */

import { CARD_ASPECT, badgeExtent, rectsOverlap, type Rect, type TableSide, type TableSides } from "./layout.js";
import type { TagRoom } from "./picture-tile.js";

export interface Point {
  readonly x: number;
  readonly y: number;
}

const clamp = (low: number, value: number, high: number): number => Math.max(low, Math.min(high, value));

/**
 * The inner edge's x at height `y`. The two sides' edges run parallel: the hero's side comes in by `lean.by` from its
 * top to its foot, and the villain's (edge on the left) starts that far in and reaches its full width at the foot.
 */
export function innerEdgeAt(side: TableSide, y: number): number {
  const { rect, lean } = side;
  const fall = rect.height > 0 ? clamp(0, (y - rect.y) / rect.height, 1) : 0;
  return lean.edge === "right" ? rect.x + rect.width - lean.by * fall : rect.x + lean.by * (1 - fall);
}

/** The slanted shape, clockwise from its top left. */
export function sidePolygon(side: TableSide): readonly Point[] {
  const { rect } = side;
  const top = rect.y;
  const foot = rect.y + rect.height;
  const right = rect.x + rect.width;
  return side.lean.edge === "right"
    ? [
        { x: rect.x, y: top },
        { x: innerEdgeAt(side, top), y: top },
        { x: innerEdgeAt(side, foot), y: foot },
        { x: rect.x, y: foot },
      ]
    : [
        { x: innerEdgeAt(side, top), y: top },
        { x: right, y: top },
        { x: right, y: foot },
        { x: innerEdgeAt(side, foot), y: foot },
      ];
}

/** The side as its picture is painted: on up behind a see-through title bar, along the same slant. */
export function paintedSide(side: TableSide): TableSide {
  const { rect, lean, behindBar: up = 0 } = side;
  if (up <= 0) return side;
  const by = lean.by * (1 + up / Math.max(1, rect.height));
  const width = lean.edge === "right" ? rect.width + by - lean.by : rect.width;
  return { ...side, rect: { x: rect.x, y: rect.y - up, width, height: rect.height + up }, lean: { ...lean, by } };
}

/** Whether a point is inside `shape`, whose corners go round it clockwise and which has no dents. */
export function inShape(shape: readonly Point[], x: number, y: number): boolean {
  return shape.every((from, index) => {
    const to = shape[(index + 1) % shape.length]!;
    return (to.x - from.x) * (y - from.y) - (to.y - from.y) * (x - from.x) >= 0;
  });
}

/**
 * The shape for a line round a whole side: `by` inside its top and long edges, since the side runs to the edge of the
 * screen, and just under its foot, where the powers' names stand.
 */
export function sideRingShape(side: TableSide, by = 3): readonly Point[] {
  const { rect } = side;
  const cx = rect.x + rect.width / 2;
  const cy = rect.y + rect.height / 2;
  return sidePolygon(side).map(({ x, y }) => ({ x: x < cx ? x + by : x - by, y: y < cy ? y + by : y + 2 }));
}

/**
 * Where a note on what an answer does goes on a whole side (`ui/loose-villain-mark.ts`): over its picture, just above
 * what is written from `written` down. A wide, low side has its corner tag at that height: there it moves towards the
 * slanted edge.
 */
export function sideMarkPlace(
  rect: Rect,
  shape: readonly Point[],
  written: number,
): { readonly shape: readonly Point[]; readonly labelX: number; readonly labelFoot: number } {
  const slantOnRight = shape[1]!.x !== shape[2]!.x;
  const along = rect.width <= rect.height ? 0.5 : slantOnRight ? 0.74 : 0.26;
  return { shape, labelX: rect.x + rect.width * along, labelFoot: Math.max(rect.y + 26, written - 8) };
}

/**
 * Where a whole side has room for a line about its buttons: on its picture, over everything written from `written`
 * down and clear of the slanted edge. The line's own foot stands on `foot`.
 */
export function sideNoteRoom(
  side: TableSide,
  written: number,
): { readonly x: number; readonly width: number; readonly foot: number } {
  const { rect } = side;
  const foot = written - 6;
  const inner = innerEdgeAt(side, foot);
  const [from, to] = side.lean.edge === "right" ? [rect.x, inner] : [inner, rect.x + rect.width];
  return { x: from + 8, width: to - from - 16, foot };
}

/**
 * The rect a tap or an arrow takes: the side trimmed to the middle of its slant, so two sides that share the top of an
 * upright table never both answer the same spot.
 */
export function visibleSideRect(side: TableSide): Rect {
  const { rect, lean } = side;
  const trim = Math.round(lean.by / 2);
  return { ...rect, x: lean.edge === "left" ? rect.x + trim : rect.x, width: rect.width - trim };
}

/**
 * `rect` stopped at the top of whatever covers its foot (the action bar, the basic powers): a cover paints ground a
 * side must not answer presses through. One that starts in the upper half is no foot cover and is left alone.
 */
export function clearOfFoot(rect: Rect, covers: readonly Rect[]): Rect {
  const height = covers.reduce(
    (tall, cover) =>
      rectsOverlap(rect, cover) && cover.y > rect.y + rect.height / 2 ? Math.min(tall, cover.y - rect.y) : tall,
    rect.height,
  );
  return { ...rect, height };
}

/** The part of `band` inside the slanted shape, as a polygon between `band.from` and `band.to`. */
export function sideBand(side: TableSide, from: number, to: number): readonly Point[] {
  const { rect } = side;
  if (side.lean.edge === "right")
    return [
      { x: rect.x, y: from },
      { x: innerEdgeAt(side, from), y: from },
      { x: innerEdgeAt(side, to), y: to },
      { x: rect.x, y: to },
    ];
  const right = rect.x + rect.width;
  return [
    { x: innerEdgeAt(side, from), y: from },
    { x: right, y: from },
    { x: right, y: to },
    { x: innerEdgeAt(side, to), y: to },
  ];
}

/**
 * The picture's region cut into level strips that follow the slant in steps of about 2px (an edge line covers them):
 * a cropped image per strip costs one batch, where a polygon mask costs full-screen passes every frame (#328).
 */
export function pictureStrips(side: TableSide, height: number = side.rect.height): readonly Rect[] {
  const { rect } = side;
  const tall = Math.min(height, rect.height);
  if (tall <= 0 || rect.width <= 0) return [];
  const reach = (side.lean.by * tall) / Math.max(1, rect.height);
  const count = Math.max(1, Math.ceil(reach / 2));
  return Array.from({ length: count }, (_, index) => {
    const y = rect.y + (tall * index) / count;
    const next = rect.y + (tall * (index + 1)) / count;
    const edge = innerEdgeAt(side, (y + next) / 2);
    return side.lean.edge === "right"
      ? { x: rect.x, y, width: edge - rect.x, height: next - y }
      : { x: edge, y, width: rect.x + rect.width - edge, height: next - y };
  });
}

/** Where a portrait identity or villain scan is picture, as shares of the scan: under the name, above the text box. */
export const SCAN_PICTURE_WINDOW = { x: 0.17, y: 0.11, width: 0.81, height: 0.45 } as const;
/** Where the face usually is on a scan, and in a painting that names no focus of its own. */
export const SCAN_FACE = { x: 0.46, y: 0.22 } as const;

/** How tall a scan's picture is drawn: down into the info block, so no bare ground shows between the two. */
export const scanRegionHeight = (side: TableSide): number =>
  Math.min(
    side.rect.height,
    Math.round(Math.max(side.rect.width * 1.35, side.info.y - side.rect.y + side.info.height * 0.35)),
  );

/** How far down the side the face should sit to stand clear of the name and numbers over the foot. */
export const faceTargetY = (side: TableSide): number =>
  Math.round(Math.min(side.rect.height * 0.45, (side.info.y - side.rect.y + side.info.height * 0.2) * 0.6));

export interface Crop {
  readonly scale: number;
  readonly cropX: number;
  readonly cropY: number;
}

interface Size {
  readonly width: number;
  readonly height: number;
}

/**
 * A cover crop of `bounds` (in the source's pixels) onto `region`, placing `face` (shares of the source) across the
 * middle and `targetY` down the region, as far as the bounds allow: nothing outside them is ever shown.
 */
export function aimCrop(
  source: Size,
  region: Rect,
  face: Point,
  targetY: number,
  bounds: Rect = { x: 0, y: 0, width: source.width, height: source.height },
): Crop {
  const scale = Math.max(region.width / bounds.width, region.height / bounds.height);
  const width = region.width / scale;
  const height = region.height / scale;
  return {
    scale,
    cropX: clamp(bounds.x, face.x * source.width - width / 2, bounds.x + bounds.width - width),
    cropY: clamp(bounds.y, face.y * source.height - targetY / scale, bounds.y + bounds.height - height),
  };
}

/** A scan's picture window aimed at its face: the text box is never shown. */
export const scanCrop = (source: Size, region: Rect, targetY: number): Crop =>
  aimCrop(source, region, SCAN_FACE, targetY, {
    x: source.width * SCAN_PICTURE_WINDOW.x,
    y: source.height * SCAN_PICTURE_WINDOW.y,
    width: source.width * SCAN_PICTURE_WINDOW.width,
    height: source.height * SCAN_PICTURE_WINDOW.height,
  });

const TAG_JOIN = " · ";

/**
 * A side's corner tag: the villain's subtitle without the word the side already says ("Stage I" out of "Villain · Stage
 * I"), the hero's whole ("Hero · Justice"), since the form word is said nowhere else on the side.
 */
export function sideTagOf(subtitle: string, kind: "hero" | "villain"): string {
  const parts = subtitle.split(TAG_JOIN);
  return kind === "villain" && parts.length > 1 ? parts.slice(1).join(TAG_JOIN) : subtitle;
}

/** A tag too wide for one line, broken between its parts where the longer line comes out shortest. */
export function twoLineTag(words: string): string {
  const parts = words.split(TAG_JOIN);
  let best = words;
  let longest = Infinity;
  for (let at = 1; at < parts.length; at += 1) {
    const lines = [parts.slice(0, at).join(TAG_JOIN), parts.slice(at).join(TAG_JOIN)];
    const length = Math.max(...lines.map((line) => line.length));
    if (length < longest) {
      longest = length;
      best = lines.join("\n");
    }
  }
  return best;
}

/**
 * Whether a villain's painting is of the face that is up. It is painted for the side the villain starts on, so a flip to
 * another character (Norman Osborn to Green Goblin) shows that side's scan; sides that share a name keep the painting.
 */
export function paintingShowsSide(
  sides: readonly { readonly side: string; readonly name: string }[],
  startingSide: string | undefined,
  sideUp: string,
): boolean {
  const painted = sides.find((side) => side.side === (startingSide ?? "A")) ?? sides[0];
  const up = sides.find((side) => side.side === sideUp);
  return !painted || !up || up.name === painted.name;
}

export interface SideSizes {
  /** A stat starburst's diameter; 0 when there is none to draw. */
  readonly burst: number;
  /** The starburst row with its ribbons; 0 with no bursts. */
  readonly statHeight: number;
  readonly hpHeight: number;
  /** The font size the name starts from, before it is fitted to the width. */
  readonly nameSize: number;
}

export const STACK_GAP = 6;
export const PILL_HEIGHT = 20;
export const PILL_GAP = 5;
export const MORE_HEIGHT = 18;
export const BURST_GAP = 10;

export interface PillSize {
  readonly height: number;
  readonly gap: number;
  /** What a pill adds to its words' width. */
  readonly pad: number;
  readonly font: number | null;
}
export const PILL_SIZE: PillSize = { height: PILL_HEIGHT, gap: PILL_GAP, pad: 18, font: null };
/** On a low side with two rows of them. */
export const SMALL_PILL: PillSize = { height: 15, gap: 2, pad: 10, font: 10 };

const statRowHeight = (burst: number): number => (burst > 0 ? Math.ceil(burst / 2 + badgeExtent(burst).below) : 0);

/**
 * The sizes of the stack's fixed parts for this `info`, shrunk together when the room up to `ceiling` is short.
 * `hangs` is what reaches past the last starburst's edge at a given diameter, and is kept inside `info` too.
 */
export function sideSizes(
  info: Rect,
  ceiling: number,
  statCount: number,
  hangs: (burst: number) => number = () => 0,
): SideSizes {
  const fits = statCount > 0 ? Math.floor((info.width - (statCount - 1) * BURST_GAP) / statCount) : 0;
  let burst = statCount > 0 ? Math.round(Math.min(fits, clamp(30, info.height * 0.27, 62))) : 0;
  while (burst > LEAST.burst && statCount * burst + (statCount - 1) * BURST_GAP + hangs(burst) > info.width) burst -= 1;
  let hpHeight = Math.round(clamp(22, info.height * 0.14, 34));
  let nameSize = Math.round(clamp(24, info.height * 0.22, 52));
  // The statuses and the gaps keep their size; the rest shrinks until it fits, or can shrink no more.
  const room = info.y + info.height - ceiling - STACK_GAP * 3 - PILL_HEIGHT;
  const need = (): number => statRowHeight(burst) + hpHeight + nameSize * NAME_LINE;
  while (need() > room) {
    const share = Math.min(0.98, Math.max(0, room) / need());
    const next = {
      burst: burst > 0 ? Math.max(LEAST.burst, Math.floor(burst * share)) : 0,
      hp: Math.max(LEAST.hp, Math.floor(hpHeight * share)),
      name: Math.max(LEAST.name, Math.floor(nameSize * share)),
    };
    if (next.burst >= burst && next.hp >= hpHeight && next.name >= nameSize) break;
    [burst, hpHeight, nameSize] = [
      Math.min(burst, next.burst),
      Math.min(hpHeight, next.hp),
      Math.min(nameSize, next.name),
    ];
  }
  return { burst, statHeight: statRowHeight(burst), hpHeight, nameSize };
}

/** The smallest a burst, the health bar and the name are drawn. */
const LEAST = { burst: 24, hp: 18, name: 18 } as const;
/** A line of the name over its font size. */
export const NAME_LINE = 1.15;
/** A side's corner tag: how far under the side's top it hangs, and what is kept clear under it. */
export const TAG_DROP = 8;
export const TAG_ROOM = 4;
/** Between a side's words and the box they stand above. */
export const SIDE_CLEAR = 8;

/** How high a box may reach over a side: its tag, a row of statuses, its name, health and stats still fit above. */
export function highestOver({ rect }: Pick<TableSide, "rect">): number {
  const words = PILL_HEIGHT + Math.ceil(LEAST.name * NAME_LINE) + LEAST.hp + statRowHeight(LEAST.burst) + STACK_GAP * 3;
  return rect.y + TAG_DROP + PILL_HEIGHT + TAG_ROOM + words + SIDE_CLEAR;
}

/** The same of both sides of a table, if it has them: nothing of a box may stand above it. */
export const highestOverSides = (sides: TableSides | undefined): number =>
  sides ? Math.max(highestOver(sides.hero), highestOver(sides.villain)) : 0;

export const isLowSide = (side: TableSide): boolean => side.rect.height < (side.chipsUnder ?? 0);
/** What is written on a low side stays in this much of its foot; the rest is the face's, and its notes fold away. */
const LOW_WRITING = 126;
/** How high the notes on a low side may rise, under a `ceiling` set by what stands in its top corners. */
export const lowCeiling = (rect: Rect, ceiling: number): number =>
  Math.max(ceiling, rect.y + rect.height - LOW_WRITING);
/** The chips' row, with the "+N" at its inner end. */
export const CHIP_ROW = { height: 18, more: 34, gap: 3 } as const;

/**
 * The stats of a low side as chips of `widths`, against its outer edge, and the "+N" at the other end of the row. A row
 * too narrow for both leaves the "+N" out, for a line of its own, and its chips never run past it.
 */
export function chipRow(
  row: Rect,
  wanted: readonly number[],
  align: "left" | "right",
): { readonly chips: readonly Rect[]; readonly more: Rect | null } {
  const gaps = CHIP_ROW.gap * Math.max(0, wanted.length - 1);
  const words = wanted.reduce((sum, width) => sum + width, 0);
  const share = Math.min(1, Math.max(0, row.width - gaps) / Math.max(1, words));
  const widths = share < 1 ? wanted.map((width) => Math.floor(width * share)) : wanted;
  const total = widths.reduce((sum, width) => sum + width, 0) + gaps;
  const left = align === "left";
  let x = left ? row.x : row.x + row.width - total;
  const chips = widths.map((width) => {
    const at: Rect = { x, y: row.y, width, height: row.height };
    x += width + CHIP_ROW.gap;
    return at;
  });
  const more: Rect = { ...row, x: left ? row.x + row.width - CHIP_ROW.more : row.x, width: CHIP_ROW.more };
  return { chips, more: total + CHIP_ROW.gap + CHIP_ROW.more <= row.width ? more : null };
}

/** Narrower, a name in the chips' row is all dots. */
const NAME_IN_ROW = 90;

/** What a row of chips against its right edge leaves for a name, past the "+N" where `folds`; null where too little. */
export function nameInRow(row: Rect, { chips, more }: ReturnType<typeof chipRow>, folds: boolean): Rect | null {
  const x = folds && more ? more.x + more.width + CHIP_ROW.gap : row.x;
  const width = (chips[0]?.x ?? row.x + row.width) - CHIP_ROW.gap - x;
  return more && width >= NAME_IN_ROW ? { ...row, x, width } : null;
}

/**
 * The room for Team-Up rings level with the pile dealt to a low side, between it and what stands in the outer corner
 * (the first player token, which reaches in to `inner`, and the tag). Null where no ring of `least` fits.
 */
export function besidePile(info: Rect, pile: Rect, tag: Rect | null, inner: number, least: number): Rect | null {
  const level = tag !== null && tag.y < pile.y + pile.height && pile.y < tag.y + tag.height;
  const x = Math.max(info.x, inner, level ? tag.x + tag.width + 4 : 0);
  const width = pile.x - 8 - x;
  return width < least || pile.height < least ? null : { x, y: pile.y, width, height: pile.height };
}

/**
 * The room for Team-Up rings between the corner tag's foot (`top`) and the health bar, past the end of what is written
 * there (`name`: the hero's name with the stat chips over it). Null where no ring of `least` fits, or where the stack's
 * top shows that something stands over the name.
 */
export function besideName(
  info: Rect,
  name: Rect,
  top: number,
  stackTop: number,
  inner: number,
  least: number,
): Rect | null {
  const x = Math.max(inner, name.x + name.width + 6);
  const width = info.x + info.width - x;
  const height = name.y + name.height - top;
  return stackTop < name.y - 1 || width < least || height < least ? null : { x, y: top, width, height };
}

/** The gap between a hero's tag and what it stands beside. */
export const NAME_TAG_GAP = 7;

/**
 * Where a low side's hero tag goes, off the face: at the end of the name, or of a short row of stats before its "+N",
 * else in the outer corner. `leastName` is the name's width at the smallest it is drawn.
 */
export function heroTagPlace(
  info: Rect,
  tagWidth: number,
  leastName: number,
  chips: ReturnType<typeof chipRow>,
): { readonly at: "name" } | { readonly at: "chips"; readonly x: number } | { readonly at: "corner" } {
  if (leastName + NAME_TAG_GAP + tagWidth <= info.width) return { at: "name" };
  const x = Math.max(info.x, ...chips.chips.map((chip) => chip.x + chip.width)) + NAME_TAG_GAP;
  return chips.more && x + tagWidth + NAME_TAG_GAP <= chips.more.x ? { at: "chips", x } : { at: "corner" };
}

/**
 * The room for Team-Up rings on a low side with no pile dealt to it: past the end of its words, or over them beside the
 * first player token where the words (`reach` wide) or the "+N" leave none. Always some while nothing but the name and
 * the stats is written there: a ring is the only way a finger has to the Team-Up.
 */
export function lowRingRoom(
  info: Rect,
  plan: Pick<SideStackPlan, "name" | "stat" | "more" | "top">,
  reach: number,
  /** The corner tag's foot, or the side's top. */
  top: number,
  inner: number,
  least: number,
): Rect | null {
  const over = plan.stat ?? plan.name;
  const words = {
    ...plan.name,
    y: over.y,
    width: plan.more ? info.width : reach,
    height: plan.name.y + plan.name.height - over.y,
  };
  const beside = besideName(info, words, top, plan.top, inner, least);
  if (beside) return beside;
  const x = Math.max(info.x, inner + 4);
  const above = { x, y: top + 2, width: info.x + info.width - x, height: plan.top - 4 - top - 2 };
  return above.width < least || above.height < least ? null : above;
}

/** Where a press opens the "+N" of a low side: taller than it is drawn, but downward, clear of what stands over it. */
export const morePress = (chip: Rect): Rect => ({
  x: chip.x - 6,
  y: chip.y - 4,
  width: chip.width + 12,
  height: chip.height + 22,
});

export interface PillPlace {
  readonly x: number;
  readonly row: number;
  readonly width: number;
}

/** Pills of `widths` wrapped into rows within `maxWidth`, each row hard against the `align` side. `x` is from the left. */
export function flowPills(
  widths: readonly number[],
  maxWidth: number,
  align: "left" | "right",
  { height, gap }: Pick<PillSize, "height" | "gap"> = PILL_SIZE,
): { readonly places: readonly PillPlace[]; readonly height: number } {
  const rows: number[][] = [];
  let used = 0;
  widths.forEach((wide, index) => {
    const width = Math.min(wide, maxWidth);
    if (rows.length === 0 || used + gap + width > maxWidth) {
      rows.push([index]);
      used = width;
    } else {
      rows[rows.length - 1]!.push(index);
      used += gap + width;
    }
  });
  const places: PillPlace[] = [];
  rows.forEach((row, at) => {
    const own = row.map((index) => Math.min(widths[index]!, maxWidth));
    const total = own.reduce((sum, width) => sum + width, 0) + gap * (row.length - 1);
    let x = align === "left" ? 0 : maxWidth - total;
    row.forEach((index, order) => {
      places[index] = { x, row: at, width: own[order]! };
      x += own[order]! + gap;
    });
  });
  return { places, height: rows.length === 0 ? 0 : rows.length * (height + gap) - gap };
}

/** The strip under a tall side's face, as a share of its free picture, and one line of a label at the least. */
const UNDER_FACE = { share: 0.22, least: 18 } as const;

/**
 * Where a word about the character may lie on its side: under the corner tag, over the picture. A low side has the room
 * beside the name too. Measured from the corner of `shown`, the part of the side in sight, as a tile's is.
 */
export function sideTagRoom(
  shown: Rect,
  info: Rect,
  tagFoot: number,
  plan: Pick<SideStackPlan, "name" | "pills" | "stat" | "top">,
  nameWidth: number,
  align: "left" | "right",
  low: boolean,
  /** What else is drawn over a low side's picture: the first player token, the corner tag, the dealt pile. */
  corners: readonly Rect[] = [],
): TagRoom {
  const own = (at: Rect): Rect => ({ ...at, x: at.x - shown.x, y: at.y - shown.y });
  const { name, pills, stat } = plan;
  const foot = low ? name.y + name.height : plan.top - 3;
  const top = tagFoot + 3;
  const height = Math.max(0, foot - top);
  // The face is aimed at the middle of a tall side's picture: a word goes in the strip under it, a burst has it all.
  const strip = Math.min(height, Math.max(UNDER_FACE.least, height * UNDER_FACE.share));
  const words = { ...name, width: nameWidth, x: align === "left" ? name.x : name.x + name.width - nameWidth };
  return {
    area: own({ x: info.x, y: top, width: info.width, height }),
    avoid: low ? [words, ...(stat ? [stat] : []), ...(pills ? [pills] : []), ...corners].map(own) : [],
    stats: [],
    ...(low ? {} : { underFace: own({ x: info.x, y: foot - strip, width: info.width, height: strip }) }),
    // Its statuses are always written out.
    saysAll: true,
  };
}

export interface SideBlock {
  readonly key: string;
  readonly height: number;
  /** Lower is kept first. */
  readonly priority: number;
  /** How many things the block says, for the "+N" that stands for it when folded. */
  readonly count: number;
}

export interface SideStackInput {
  readonly info: Rect;
  /** Nothing stands above this. */
  readonly ceiling: number;
  readonly statHeight: number;
  readonly hpHeight: number;
  readonly nameHeight: number;
  readonly pillsHeight: number;
  /** In reading order, top first. */
  readonly blocks: readonly SideBlock[];
  /** The stats stand over the name, which leaves the health bar at the very foot (a low side's chips). */
  readonly statsOverName?: boolean;
  /** Where in the stats' row the "+N" goes, instead of a line of its own above the rest. */
  readonly moreAt?: { readonly x: number; readonly width: number } | null;
}

export interface SideStackPlan {
  readonly stat: Rect | null;
  readonly hp: Rect | null;
  readonly name: Rect;
  readonly pills: Rect | null;
  readonly blocks: ReadonlyMap<string, Rect>;
  /** The keys folded away, in reading order. */
  readonly folded: readonly string[];
  /** The "+N" chip standing for them, and its N. */
  readonly more: { readonly rect: Rect; readonly count: number } | null;
  /** The top of everything drawn. */
  readonly top: number;
}

/**
 * The stack over a side's foot, from the bottom up: stat starbursts, health bar, name (on a low side: health bar, name,
 * stat chips), status pills, then the notes and attachments, which may rise out of `info` over the picture as far as
 * `ceiling`. What does not fit folds into "+N".
 */
export function planSideStack(input: SideStackInput): SideStackPlan {
  const { info, ceiling } = input;
  let cursor = info.y + info.height;
  const place = (height: number): Rect | null => {
    if (height <= 0) return null;
    const rect = { x: info.x, y: cursor - height, width: info.width, height };
    cursor = rect.y - STACK_GAP;
    return rect;
  };
  const statFirst = input.statsOverName ? null : place(input.statHeight);
  const hp = place(input.hpHeight);
  const name = place(input.nameHeight) ?? { x: info.x, y: cursor, width: info.width, height: 0 };
  const stat = input.statsOverName ? place(input.statHeight) : statFirst;
  const pills = place(input.pillsHeight);
  const moreAt = input.moreAt && stat ? { ...stat, x: input.moreAt.x, width: input.moreAt.width } : null;

  const room = cursor - ceiling;
  const keep = (reserved: number): Set<string> => {
    const kept = new Set<string>();
    let used = reserved;
    for (const block of [...input.blocks].sort((a, b) => a.priority - b.priority)) {
      if (used + block.height + STACK_GAP > room + STACK_GAP) continue;
      used += block.height + STACK_GAP;
      kept.add(block.key);
    }
    return kept;
  };
  let kept = keep(0);
  if (kept.size < input.blocks.length && !moreAt) kept = keep(MORE_HEIGHT + STACK_GAP);

  const blocks = new Map<string, Rect>();
  for (const block of [...input.blocks].reverse()) {
    if (kept.has(block.key)) blocks.set(block.key, place(block.height)!);
  }
  const hidden = input.blocks.filter((block) => !kept.has(block.key));
  const count = hidden.reduce((sum, block) => sum + block.count, 0);
  const more = count > 0 ? { rect: moreAt ?? place(MORE_HEIGHT)!, count } : null;
  return {
    stat,
    hp,
    name,
    pills,
    blocks,
    folded: hidden.map((block) => block.key),
    more,
    top: cursor + STACK_GAP,
  };
}

/**
 * Card-shaped slots for `count` things in `area`, in reading order: as many rows (up to three) as give the biggest
 * card. Nothing is ever left out; many things only get smaller. Rows stand `rowExtra` further apart than columns, for
 * the chips that hang above a tile.
 */
export function cardGrid(area: Rect, count: number, gap = 8, maxHeight = 260, rowExtra = 0): readonly Rect[] {
  if (count <= 0) return [];
  const rowGap = gap + rowExtra;
  let best = { rows: 1, perRow: count, height: 0 };
  for (let rows = 1; rows <= Math.min(3, count); rows += 1) {
    const perRow = Math.ceil(count / rows);
    const height = Math.floor(
      Math.min(
        maxHeight,
        (area.height - rowGap * (rows - 1)) / rows,
        (area.width - gap * (perRow - 1)) / perRow / CARD_ASPECT,
      ),
    );
    if (height > best.height) best = { rows, perRow, height };
  }
  const height = Math.max(1, best.height);
  const width = Math.max(1, Math.floor(height * CARD_ASPECT));
  return Array.from({ length: count }, (_, index) => {
    const row = Math.floor(index / best.perRow);
    const inRow = Math.min(best.perRow, count - row * best.perRow);
    const left = area.x + Math.max(0, (area.width - inRow * width - (inRow - 1) * gap) / 2);
    return {
      x: Math.round(left + (index % best.perRow) * (width + gap)),
      y: area.y + row * (height + rowGap),
      width,
      height,
    };
  });
}
