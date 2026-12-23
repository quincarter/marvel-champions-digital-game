/**
 * Where an attachment's small card picture goes (#1655). On a wide panel it sits inside the attachment's chip; on a
 * card-shaped panel (an ally, a minion, a narrow villain) the pictures line the free right edge of the card, clear of
 * the status marks above, the HP plate and strips below, and the stat badges with their consequential damage plates on
 * the left. Pure layout: `scenes/board/character-panel.ts` draws what this decides.
 */
import { attachmentChipDamage, type AttachmentChip } from "./board-model.js";
import { CARD_ASPECT, badgeExtent, type BadgeSlot, type Rect } from "./layout.js";

/** Narrower than this a picture is a smudge: the attachment keeps its words instead. */
export const THUMB_MIN_WIDTH = 24;
export const THUMB_MAX_WIDTH = 72;
/** The "+N" box for the attachments that have no room for a picture. */
export const MORE_HEIGHT = 16;
const GAP = 3;
const EDGE = 3;

export interface ThumbLayout {
  /** One rect per picture drawn, in the order the attachments are given. */
  readonly thumbs: readonly Rect[];
  /** The "+N" box, when some attachments have no picture. */
  readonly more: Rect | null;
}

export interface ThumbRoom {
  /** The card face the pictures are laid over. */
  readonly face: Rect;
  /** The pictures stay between these two lines (under the status marks, over the HP plate and the strips). */
  readonly top: number;
  readonly bottom: number;
  /** What no picture may cover (the stat badges). */
  readonly obstacles: readonly Rect[];
  readonly count: number;
  /** The widest a picture is asked to be, as a share of the face's width. */
  readonly share?: number;
}

/**
 * Whether an attachment has something to say that its picture, with one short tag along the foot (its damage, or the
 * icons that discard it), would leave out. It then keeps its strip of words.
 */
export function pictureHidesWords(chip: AttachmentChip): boolean {
  const { removalCost } = chip;
  return (
    chip.exhausted ||
    chip.dormant === true ||
    chip.counters.length > 0 ||
    Object.keys(chip.counterGoals ?? {}).length > 0 ||
    chip.tuckedCount > 0 ||
    chip.ownedBy !== null ||
    // Free, conditional or worded costs have no icons to tag; with damage on it, the tag's one place is taken.
    (removalCost != null && (!removalCost.icons || attachmentChipDamage(chip) !== null))
  );
}

export const overlaps = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/** What a stat badge takes up, its bonus chip and (for an ally) its consequential damage plate included. */
export function badgeObstacle(slot: BadgeSlot, consequential: boolean): Rect {
  const { above, below } = badgeExtent(slot.size);
  const left = slot.cx - Math.max(slot.size, 32) / 2;
  const plate = consequential ? Math.max(14, Math.round(slot.size * 0.42)) + 4 : 0;
  const right = slot.cx + Math.max(Math.max(slot.size, 32) / 2 + plate, slot.size * 0.95);
  return { x: left, y: slot.cy - above, width: right - left, height: above + below };
}

/**
 * The boxes for `shown` pictures of `width`, plus a "+N" box when `shown` is less than the count: a column up the right
 * edge, or a row along the bottom. Null when a box would leave the room or cover an obstacle.
 */
function place(room: ThumbRoom, width: number, shown: number, direction: "column" | "row"): ThumbLayout | null {
  const { face, top, bottom, obstacles, count } = room;
  const height = Math.round(width / CARD_ASPECT);
  const right = face.x + face.width - EDGE;
  const overflow = shown < count;
  const thumbs: Rect[] = [];
  let more: Rect | null = null;
  if (direction === "column") {
    let y = bottom;
    if (overflow) {
      more = { x: right - width, y: y - MORE_HEIGHT, width, height: MORE_HEIGHT };
      y = more.y - GAP;
    }
    for (let index = shown - 1; index >= 0; index -= 1) {
      thumbs.unshift({ x: right - width, y: y - height, width, height });
      y -= height + GAP;
    }
  } else {
    let x = right;
    if (overflow) {
      more = { x: x - width, y: bottom - MORE_HEIGHT, width, height: MORE_HEIGHT };
      x = more.x - GAP;
    }
    for (let index = shown - 1; index >= 0; index -= 1) {
      thumbs.unshift({ x: x - width, y: bottom - height, width, height });
      x -= width + GAP;
    }
  }
  const boxes = more ? [...thumbs, more] : thumbs;
  const fits = boxes.every(
    (box) =>
      box.x >= face.x + EDGE &&
      box.y >= top &&
      box.y + box.height <= bottom &&
      !obstacles.some((o) => overlaps(box, o)),
  );
  return fits ? { thumbs, more } : null;
}

/**
 * The pictures for a card-shaped panel: every attachment at the largest size that holds them all, else as many as fit
 * with a "+N" box. Null when not even one readable picture fits.
 */
export function cardThumbLayout(room: ThumbRoom): ThumbLayout | null {
  if (room.count <= 0) return null;
  const preferred = Math.max(
    THUMB_MIN_WIDTH,
    Math.min(THUMB_MAX_WIDTH, Math.round(room.face.width * (room.share ?? 0.32))),
  );
  for (let shown = room.count; shown >= 1; shown -= 1) {
    for (let width = preferred; width >= THUMB_MIN_WIDTH; width -= 2) {
      for (const direction of ["column", "row"] as const) {
        const layout = place(room, width, shown, direction);
        if (layout) return layout;
      }
    }
  }
  return null;
}

/** Picture heights tried on a wide panel's chips, the largest first. */
export const CHIP_THUMB_HEIGHTS: readonly number[] = [52, 40];
/** The words beside a chip's picture keep at least this much width. */
export const CHIP_WORDS_MIN_WIDTH = 72;

/** The picture inside a chip `chipWidth` wide, or null when the words beside it would be squeezed. */
export function chipThumbSize(chipWidth: number, height: number): { width: number; height: number } | null {
  const width = Math.round(height * CARD_ASPECT);
  return chipWidth - width - 8 >= CHIP_WORDS_MIN_WIDTH ? { width, height } : null;
}

/**
 * Where `rect` shows once its panel is turned sideways (an exhausted card): a quarter turn about the panel's center,
 * scaled to the panel's width as `turnSideways` draws it. The hover and tap rects follow the picture.
 */
export function turnedRect(rect: Rect, panel: Rect): Rect {
  const cx = panel.x + panel.width / 2;
  const cy = panel.y + panel.height / 2;
  const fit = Math.min(panel.width / panel.height, panel.height / panel.width);
  return {
    x: cx - (rect.y + rect.height - cy) * fit,
    y: cy + (rect.x - cx) * fit,
    width: rect.height * fit,
    height: rect.width * fit,
  };
}
