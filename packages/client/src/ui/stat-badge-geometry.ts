/**
 * Where everything on a stat badge sits (`McStatBadge`), around the starburst's center at 0,0: the number, the stat's
 * star, the ribbon with its name, the signed bonus chip and an ally's consequential damage plate. One place gives each
 * part a spot of its own, so none is drawn over another. Plain numbers, no Phaser: the widget measures its texts and
 * draws what this lays out.
 */

import { desktopTypeSize } from "../view/desktop-type.js";
import { badgeExtent, ribbonHeight, type Rect } from "../view/layout.js";

interface Size {
  readonly width: number;
  readonly height: number;
}

/** A bonus chip's right edge, from the badge's center, and its height: what a plate in the same stack keeps clear of. */
export interface ChipReach {
  readonly right: number;
  readonly height: number;
}

export interface StatBadgeParts {
  /** Starburst diameter. */
  readonly size: number;
  /** The stat's name as drawn at the smallest caption size. */
  readonly labelWidth: number;
  /** The signed bonus as drawn ("+1"); null when the stat is not modified. */
  readonly bonusText: Size | null;
  readonly star: boolean;
  readonly consequential: boolean;
  /** The widest bonus chip on the badges stacked with this one, when another has one. */
  readonly stackChip?: ChipReach | null;
}

export interface StatBadgeGeometry {
  readonly number: { readonly x: number; readonly y: number };
  readonly ribbon: Rect;
  readonly star: { readonly x: number; readonly y: number; readonly radius: number } | null;
  readonly chip: (Rect & { readonly textX: number; readonly textY: number }) | null;
  readonly consequential: Rect | null;
}

/** Outline widths, centered on the edge they draw: half of each lies outside its shape. */
export const STAT_BADGE_STROKE = { star: 1.5, chip: 1.5, consequential: 2 } as const;

/** The green ring round a free stat's burst: wide enough to show outside the burst's ink edge, inside the stack gap. */
export const STAT_BADGE_FREE_RING = 5;

/** The least gap `cardStatColumn` leaves between two stacked badges. */
const STACK_GAP = 3;

export function statBadgeGeometry(parts: StatBadgeParts): StatBadgeGeometry {
  const { size, labelWidth, bonusText, star: starred, consequential: marked, stackChip = null } = parts;
  const radius = size / 2;

  // A small badge's ribbon is widened to the stat's own name at the smallest caption size, so "THW" is never
  // cut short (a label wraps or fits; it is not clipped with an ellipsis).
  const ribbonWidth = Math.max(Math.round(size * 0.94), Math.ceil(labelWidth) + 6);
  const ribbon: Rect = { x: -ribbonWidth / 2, y: size * 0.34, width: ribbonWidth, height: ribbonHeight(size) };

  // The chip is on the burst's upper-right shoulder, clear of the number (shifted down-left to make room): a +1 chip
  // that covered the figure it modifies hid the very number the player reads.
  const chipY = -radius * 0.9;
  let chip: StatBadgeGeometry["chip"] = null;
  // The printed star beside the stat (issue #766), on the right shoulder beside the number, where the card prints it:
  // the bonus chip owns the upper right, and on a card the upper left lies over the stat above's consequential damage
  // icon (issue #935). With a bonus chip, which reaches down to the right shoulder on a small badge, the star moves
  // into the chip, ahead of its "+1", so the two never overlap.
  let star: StatBadgeGeometry["star"] = starred
    ? { x: radius * 0.95, y: radius * 0.05, radius: Math.max(5, size * 0.2) }
    : null;
  if (bonusText) {
    const height = Math.ceil(bonusText.height) + 2;
    const starRadius = starred ? Math.max(3, height * 0.34) : 0;
    const starRoom = starred ? starRadius * 2 + 2 : 0;
    const width = Math.ceil(bonusText.width) + 6 + starRoom;
    const centerX = radius * 0.92;
    const x = centerX - width / 2;
    chip = { x, y: chipY - height / 2, width, height, textX: centerX + starRoom / 2, textY: chipY };
    if (starred) star = { x: x + 3 + starRadius, y: chipY, radius: starRadius };
  }

  return {
    number: bonusText ? { x: -size * 0.05, y: size * 0.02 } : { x: 0, y: -size * 0.03 },
    ribbon,
    star,
    chip,
    consequential: marked
      ? consequentialPlate(size, ribbon, chipY, chip ? null : star, [chipReach(chip), stackChip])
      : null,
  };
}

/**
 * A label's drawn size, a little generous, for a layout made before the widget measures its texts: Public Sans is at
 * most 0.7em a character at this weight, plus the label type's 1.2px letter spacing, on a 0.95em ascent and a 0.225em
 * descent. Small type is drawn a size up on desktop (`ui/desktop-type.ts`).
 */
export function estimatedTextSize(words: string, font: number, desktop: boolean): Size {
  const drawn = desktopTypeSize(font, desktop);
  return {
    width: words.length * (drawn * 0.7 + 1.2),
    height: Math.ceil(drawn * 0.95) + Math.ceil(drawn * 0.225),
  };
}

/** The texts of a `size` badge as `McStatBadge` sets them, at their largest (desktop) size. */
export function estimatedBadgeText(
  size: number,
  stat: string,
  bonus: number,
): Pick<StatBadgeParts, "labelWidth" | "bonusText"> {
  return {
    labelWidth: estimatedTextSize(stat, 8, true).width,
    bonusText:
      bonus === 0 ? null : estimatedTextSize(`+${Math.abs(bonus)}`, Math.max(8, Math.round(size * 0.28)), true),
  };
}

/** How far a badge's bonus chip or star may reach past the right of its burst, for a row that ends at an edge. */
export function badgeOverhang(size: number, stat: string, bonus: number, star: boolean): number {
  const at = statBadgeGeometry({ size, ...estimatedBadgeText(size, stat, bonus), star, consequential: false });
  const chip = at.chip ? at.chip.x + at.chip.width + STAT_BADGE_STROKE.chip / 2 : 0;
  const mark = at.star ? at.star.x + at.star.radius + STAT_BADGE_STROKE.star / 2 : 0;
  return Math.max(0, Math.ceil(Math.max(chip, mark) - size / 2));
}

/** What `chip` takes of the stack it is in (`StatBadgeParts.stackChip`). */
export const chipReach = (chip: Rect | null): ChipReach | null =>
  chip ? { right: chip.x + chip.width, height: chip.height } : null;

/**
 * The consequential damage plate (#1424): right of the badge, past the end of the stat's name and past a star on the
 * shoulder, so it covers no number, letter or star. Down the side it sits halfway between this badge's bonus chip and
 * where the chip of a badge stacked right under it comes, since that chip rises to the height of this one's ribbon. It
 * keeps that height without a bonus too. Badges too small to leave the plate room between two chips put it past the
 * chips as well. An ally is always drawn as a card, its badges down the left edge, so what lies further right is its
 * art and never another badge.
 */
function consequentialPlate(
  size: number,
  ribbon: Rect,
  chipY: number,
  star: StatBadgeGeometry["star"],
  chips: readonly (ChipReach | null)[],
): Rect {
  const side = Math.max(size < 32 ? 12 : 14, Math.round(size * 0.42));
  const { above, below } = badgeExtent(size);
  const pitch = above + below + STACK_GAP;
  const outlines = STAT_BADGE_STROKE.chip + STAT_BADGE_STROKE.consequential;
  let left = ribbon.x + ribbon.width;
  if (star) left = Math.max(left, star.x + star.radius + STAT_BADGE_STROKE.star / 2);
  for (const chip of chips) {
    if (chip && pitch - chip.height < side + outlines) left = Math.max(left, chip.right + STAT_BADGE_STROKE.chip / 2);
  }
  return {
    x: left + STAT_BADGE_STROKE.consequential / 2,
    y: chipY + pitch / 2 - side / 2,
    width: side,
    height: side,
  };
}
