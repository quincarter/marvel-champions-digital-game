/**
 * A changed stat drawn into the card's own printed burst (issue #659): which burst is whose, and where the new number,
 * its "+1" and an ally's changed damage go. A stat that has not changed is already on the card, so it gets nothing.
 * Plain rectangles, no Phaser; `scenes/board/printed-stats.ts` draws them.
 */
import { STAT_ICON_FRAMES, type StatIconFrame } from "../art/stat-icons/frames.js";
import { consequentialIcon, numberIcon } from "../art/stat-icons/stat-icons.js";
import type { CharacterPanel, StatTile } from "./board-model.js";
import { consequentialMarks } from "./combat-badges.js";
import type { Rect } from "./layout.js";
import { BURST_BOX, type BurstStat, type PrintedBurst, type StatCardKind } from "./printed-burst.js";

export type StatLabel = Exclude<StatTile["label"], "HP">;

/** One stat over its printed burst. */
export interface PrintedStatSpot {
  readonly stat: StatLabel;
  /** Where the burst's picture lies on the printed one. */
  readonly burst: Rect;
  readonly number: Rect;
  /** The left middle of the "+1", past the burst's shoulder and a star beside the number, and the most it takes. */
  readonly chip: { readonly x: number; readonly y: number; readonly width: number };
  /** Where a plate or icons (`damageIcons`) say what using the stat costs an ally: over the icons printed under it. */
  readonly damage: Rect;
  /** Something lies over those icons, so the plate goes beside the burst and is always wanted. */
  readonly damageCovered: boolean;
  readonly bright: boolean;
}

/** Which printed column a panel's stats belong to; null when its card does not print them (an ally or hero that is a minion). */
export function statCardKindOf(
  labels: readonly StatLabel[],
  cardType: CharacterPanel["cardType"],
): StatCardKind | null {
  const only = (...printed: readonly StatLabel[]): boolean =>
    labels.length > 0 && labels.every((label) => printed.includes(label));
  switch (cardType) {
    case "ally":
      return only("THW", "ATK") ? "ally" : null;
    case "minion":
    case "villain":
      return only("ATK", "SCH") ? "enemy" : null;
    case "hero_identity":
      if (only("REC")) return "alter_ego";
      return only("THW", "ATK", "DEF") ? "hero" : null;
    default:
      return null;
  }
}

/** Whether the card says another number than the one that counts now, a printed "X" included. */
export const isChanged = (tile: StatTile): boolean => tile.label !== "HP" && tile.printed !== tile.value;

/** The "+1" beside a changed stat. A printed "X" or dash has nothing to count it from. */
export const changeOf = (tile: StatTile): number => (Number.isNaN(Number(tile.printed)) ? 0 : tile.bonus);

/**
 * The printed column a panel's stats can be shown on, or null when it needs badges: no face is up to print them, or a
 * changed number has no picture (16 or more), which a badge can write.
 */
export function printedKindOf(panel: Pick<CharacterPanel, "stats" | "cardType">): StatCardKind | null {
  const stats = panel.stats.filter((tile) => tile.label !== "HP");
  const shown = stats.every(
    (tile) =>
      tile.printed !== undefined &&
      (!isChanged(tile) || numberIcon(tile.value, tile.star ?? false)?.star === (tile.star ?? false)),
  );
  return shown
    ? statCardKindOf(
        stats.map((tile) => tile.label as StatLabel),
        panel.cardType,
      )
    : null;
}

/** What a plate has to say an ally's stat costs it: the printed icons say something else, or cannot be seen. */
export function damageToSay(
  panel: CharacterPanel,
  { stat, damageCovered }: Pick<PrintedStatSpot, "stat" | "damageCovered">,
): number | null {
  const live = consequentialMarks(panel).find((mark) => mark.stat === stat)?.value;
  const printed = panel.printedConsequential?.[stat === "ATK" ? "attack" : "thwart"];
  return live === undefined || (live === printed && !damageCovered) ? null : live;
}

/**
 * The icons that say an ally's changed damage, and what they need covered of the printed ones, which may be more. Null
 * where a plate says it: beside the burst there is only room for a number, and the cards print one to three icons.
 */
export function damageIcons(
  { burst, damage, damageCovered }: Pick<PrintedStatSpot, "burst" | "damage" | "damageCovered">,
  value: number,
  printed = 0,
): { readonly frame: StatIconFrame; readonly at: Rect; readonly cover: Rect } | null {
  const frame = damageCovered ? null : consequentialIcon(value);
  if (!frame) return null;
  // As tall as printed, or the word over them is cut.
  const height = burst.width * 0.332;
  const widthOf = (icons: StatIconFrame): number => (STAT_ICON_FRAMES[icons][2] / STAT_ICON_FRAMES[icons][3]) * height;
  const y = damage.y + (damage.height - height) / 2;
  // Three reach past the ribbon they are printed on: they keep off the card's edge.
  const across = (width: number): { x: number; width: number } => ({
    x: Math.max(burst.x + burst.width * 0.05, damage.x + (damage.width - width) / 2),
    width,
  });
  const under = consequentialIcon(printed);
  return {
    frame,
    at: { ...across(widthOf(frame)), y, height },
    cover: {
      ...across(Math.max(widthOf(frame), under ? widthOf(under) : 0)),
      y: y + height * 0.14,
      height: height * 0.8,
    },
  };
}

/** Whether the card alone says all that counts now, so nothing needs drawing on it. */
export const saysItAll = (panel: CharacterPanel): boolean =>
  panel.stats.every(
    (tile) =>
      tile.label === "HP" ||
      (!isChanged(tile) && damageToSay(panel, { stat: tile.label, damageCovered: false }) === null),
  );

/** What each stat takes up on the card, changed or not, for the pictures and tags that keep clear of it. */
export const printedObstacles = (spots: readonly PrintedStatSpot[], panel: CharacterPanel): readonly Rect[] =>
  spots.map(({ stat, burst, chip, damage, damageCovered }) => {
    const tile = panel.stats.find(({ label }) => label === stat);
    const right = Math.max(
      burst.x + burst.width,
      tile && isChanged(tile) && changeOf(tile) !== 0 ? chip.x + chip.width : 0,
      damageCovered ? damage.x + damage.width : 0,
    );
    const bottom = Math.max(burst.y + burst.height, panel.cardType === "ally" ? damage.y + damage.height : 0);
    // A small burst's "+1" stands a little over its top.
    const top = right > burst.x + burst.width ? Math.min(burst.y, chip.y - 7) : burst.y;
    return { x: burst.x, y: top, width: right - burst.x, height: bottom - top };
  });

/** A number drawn into a burst narrower than this cannot be read. */
const LEAST_REDRAWN = 18;

/**
 * Each stat's place on the printed card at `card`, or null when the card must wear badges, never half of each: when a
 * burst cannot be seen there, or a number that is no longer the printed one would be too small to read in it. A card
 * whose numbers still hold keeps them however small it lies, for a badge would cover its picture and text. `top` and
 * `bottom` are what lies over its column of stats and where its foot begins; `redrawn` says a number has to be drawn.
 */
export function printedStatSpots(
  card: Rect,
  kind: StatCardKind,
  labels: readonly StatLabel[],
  found: Partial<Record<BurstStat, PrintedBurst | null>>,
  room: { readonly top: number; readonly bottom: number; readonly redrawn?: boolean },
): readonly PrintedStatSpot[] | null {
  const spots: PrintedStatSpot[] = [];
  for (const stat of labels) {
    const at = found[stat];
    if (!at) return null;
    const box = (x: number, top: number, width: number): Rect => ({
      x: card.x + (x - width / 2) * card.width,
      y: card.y + top * card.height,
      width: width * card.width,
      height: (width * card.width * BURST_BOX.height) / BURST_BOX.width,
    });
    const burst = box(at.x, at.top, at.width);
    // The number stands a little off the middle on an ally's bigger burst, and right of it on an enemy's SCH.
    const number =
      kind === "ally"
        ? box(at.x - 0.0105, at.top + 0.0083, 0.198)
        : box(at.x + (stat === "SCH" ? 0.004 : 0), at.top, at.width);
    const side = Math.max(12, card.width * 0.1);
    const chip = {
      x: burst.x + burst.width * 0.93,
      y: burst.y + burst.height * 0.2,
      width: Math.max(26, burst.width * 0.6),
    };
    const icons: Rect = {
      x: card.x + (at.x - 0.011) * card.width - side / 2,
      y: card.y + (at.top + 0.1535) * card.height - side / 2,
      width: side,
      height: side,
    };
    const damageCovered = kind === "ally" && icons.y + side > room.bottom;
    // Under the "+1", or right of it where the foot leaves no room under it.
    const under = chip.y + 9;
    const damage = !damageCovered
      ? icons
      : under + side <= room.bottom
        ? { ...icons, x: chip.x, y: under }
        : { ...icons, x: chip.x + chip.width + 1, y: room.bottom - side };
    if (room.redrawn && burst.width < LEAST_REDRAWN) return null;
    if (burst.y < room.top || burst.y + burst.height > room.bottom) return null;
    spots.push({ stat, burst, number, chip, damage, damageCovered, bright: at.bright });
  }
  return spots;
}
