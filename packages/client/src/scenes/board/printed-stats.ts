/** Draws a card's changed stats into the bursts it prints (`view/printed-stats.ts` places them; issue #659). */
import Phaser from "phaser";
import { printedBurstsOf } from "../../art/printed-bursts.js";
import { STAT_ICON_FRAMES, type StatIconFrame } from "../../art/stat-icons/frames.js";
import { addStatIcon, consequentialIcon, numberIcon, statIconsReady } from "../../art/stat-icons/stat-icons.js";
import { accent, signal, surface, typeRole } from "../../tokens.js";
import { fillPlate, plateRadius, strokePlate } from "../../ui/card-frame.js";
import { STAT_BADGE_STROKE } from "../../ui/stat-badge-geometry.js";
import { textStyle } from "../../ui/theme.js";
import type { CharacterPanel } from "../../view/board-model.js";
import type { Rect } from "../../view/layout.js";
import {
  changeOf,
  damageToSay,
  isChanged,
  printedKindOf,
  printedStatSpots,
  saysItAll,
  type PrintedStatSpot,
  type StatLabel,
} from "../../view/printed-stats.js";
import type { BoardDrawContext } from "./context.js";

/** About what shows through a dimmed card (its see-through frame over either mat), so a covered number dims alike. */
const UNDER_DIMMED = 0x5b4a58;

/** Whether the icons can be drawn on this table. The first ask loads them, and the table is drawn again once they are in. */
export const statIconsHere = (ctx: BoardDrawContext): boolean =>
  ctx.looseCards && statIconsReady(ctx.scene, () => ctx.art.noteArrival());

/** Where the scan at `card` prints this panel's stats, or null when it needs badges instead. */
export function printedStatsOn(
  ctx: BoardDrawContext,
  scan: Phaser.GameObjects.Image,
  card: Rect,
  panel: CharacterPanel,
  room: { readonly top: number; readonly bottom: number },
): readonly PrintedStatSpot[] | null {
  const kind = statIconsHere(ctx) ? printedKindOf(panel) : null;
  if (!kind) return null;
  const found = printedBurstsOf(scan.texture, kind, () => ctx.art.noteArrival());
  const labels = panel.stats.flatMap(({ label }): StatLabel[] => (label === "HP" ? [] : [label]));
  // Still being read: a card with nothing changed shows its own numbers meanwhile, so no badge flashes up on it.
  if (!found) return saysItAll(panel) ? [] : null;
  return printedStatSpots(card, kind, labels, found, room);
}

/** Draws them, and says where each stat is, changed or not, for a flight to its number. */
export function drawPrintedStats(
  ctx: BoardDrawContext,
  spots: readonly PrintedStatSpot[],
  panel: CharacterPanel,
  dim: number,
): void {
  const { scene } = ctx;
  for (const spot of spots) {
    const { stat, burst, bright } = spot;
    ctx.frame.statRects.set(`${panel.instanceId}:${stat}`, burst);
    const tile = panel.stats.find(({ label }) => label === stat)!;
    if (isChanged(tile)) {
      const shape = `${stat === "SCH" ? "THW" : stat}${panel.cardType === "ally" ? "_ally" : ""}`;
      const place = (frame: StatIconFrame, at: Rect): Phaser.GameObjects.Image => {
        const image = addStatIcon(scene, frame);
        return image.setPosition(at.x, at.y).setScale(at.width / image.width);
      };
      const inlay = `inlay${bright ? "-bright" : ""}/${shape}` as StatIconFrame;
      // The printed number would show through a dimmed picture, so a dimmed one lies on its own shape in a plain tone.
      // The Canvas renderer has no tints: there the printed number does show through.
      if (dim < 1 && scene.sys.renderer.type === Phaser.WEBGL)
        place(inlay, burst).setTint(UNDER_DIMMED).setTintMode(Phaser.TintModes.FILL);
      place(inlay, burst).setAlpha(dim);
      place(numberIcon(tile.value, tile.star ?? false)!.frame, spot.number).setAlpha(dim);
      const change = changeOf(tile);
      if (change !== 0) drawBonus(scene, spot, change, dim);
    }
    const damage = damageToSay(panel, spot);
    if (damage !== null)
      drawDamage(scene, spot, damage, panel.printedConsequential?.[stat === "ATK" ? "attack" : "thwart"], dim);
  }
}

/** "+1" on a green plate or "−1" on an ink one, as on a badge: the change is never said by colour alone. */
function drawBonus(scene: Phaser.Scene, { burst, chip }: PrintedStatSpot, bonus: number, dim: number): void {
  const box = scene.add.graphics();
  const words = `${bonus > 0 ? "+" : "\u2212"}${Math.abs(bonus)}`;
  const text = scene.add
    .text(0, 0, words, textStyle(typeRole.label, surface.paper.hex, dim))
    .setFontSize(Math.max(typeRole.label.size, Math.round(burst.width * 0.24)))
    .setOrigin(0.5);
  // Within what `printedObstacles` keeps clear for it.
  if (text.width + 6 > chip.width) text.setScale((chip.width - 6) / text.width);
  const plate: Rect = {
    x: chip.x,
    y: chip.y - text.displayHeight / 2,
    width: text.displayWidth + 6,
    height: text.displayHeight,
  };
  text.setPosition(plate.x + plate.width / 2, chip.y);
  fillPlate(box.fillStyle(bonus > 0 ? signal.heal.hex : surface.ink.hex, dim), plate);
  strokePlate(box.lineStyle(STAT_BADGE_STROKE.chip, surface.paper.hex, dim), plate);
}

/** What using the stat costs an ally now, over the icons that say otherwise; the names are `McStatBadge`'s. */
function drawDamage(
  scene: Phaser.Scene,
  { stat, burst, damage, damageCovered }: PrintedStatSpot,
  value: number,
  printed: number | undefined,
  dim: number,
): void {
  const box = scene.add.graphics();
  // Beside the burst there is only room for a number.
  const icons = damageCovered ? null : consequentialIcon(value);
  if (icons) {
    const image = addStatIcon(scene, icons);
    // As tall as printed, or the word over them is cut.
    const height = damage.height * 0.76;
    const y = damage.y + (damage.height - height) / 2;
    const scale = height / image.height;
    const reach = (width: number): { x: number; width: number } => {
      // Three reach past the ribbon they are printed on: they keep off the card's edge.
      return { x: Math.max(burst.x, damage.x + (damage.width - width) / 2), width };
    };
    const at = reach(image.width * scale);
    // The ribbon's own ink over the printed ones, which may be more.
    const under = consequentialIcon(printed ?? 0);
    const gone = reach(Math.max(at.width, under ? STAT_ICON_FRAMES[under][2] * scale : 0));
    box.fillStyle(surface.ink.hex, 1).fillRect(gone.x, y + height * 0.14, gone.width, height * 0.8);
    image.setPosition(at.x, y).setScale(scale).setAlpha(dim);
    return;
  }
  const radius = plateRadius(damage, 0.25, 5);
  fillPlate(box.fillStyle(value === 0 ? signal.heal.hex : accent.heroRed.hex, dim), damage, radius);
  strokePlate(box.lineStyle(STAT_BADGE_STROKE.consequential, surface.paper.hex, dim), damage, radius);
  scene.add
    .text(
      damage.x + damage.width / 2,
      damage.y + damage.height / 2,
      String(value),
      textStyle(typeRole.statSmall, surface.paper.hex, dim),
    )
    .setPadding(2, 0)
    .setFontSize(Math.round(damage.height * 0.72))
    .setOrigin(0.5)
    .setName(`combat-${value === 0 ? "free" : "consequential"}-${stat}`);
}
