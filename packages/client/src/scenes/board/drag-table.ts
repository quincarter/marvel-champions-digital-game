/**
 * What the two drags on the table share, an arrow pulled from a character (`drag-aim.ts`) and a card pulled from the hand
 * (`hand-drag.ts`): how they read the table under them, the dimmed table with its targets lit, and the label.
 */

import type Phaser from "phaser";
import type { InstanceId } from "@mc/engine";
import { accent, signal, surface, typeRole } from "../../tokens.js";
import { textStyle } from "../../ui/theme.js";
import type { PowerKind } from "../../view/attacker-choice.js";
import type { LabelRoom } from "../../view/drag-aim.js";
import type { Rect } from "../../view/layout.js";
import { inShape, type Point } from "../../view/side-panel-layout.js";
import { dimRects } from "../../view/table-targeting.js";

/** Over the table and its chrome, under the card popover. */
export const DEPTH = 1140;
const DIM_ALPHA = 0.62;
export const DIM_MS = 140;
export const CANCEL_MS = 180;
const HOLE_MARGIN = 3;

export const TONE: Record<PowerKind, number> = { attack: accent.heroRed.hex, thwart: signal.cost.hex };

const grown = (rect: Rect, by: number): Rect => ({
  x: rect.x - by,
  y: rect.y - by,
  width: rect.width + by * 2,
  height: rect.height + by * 2,
});

/** The label: what the drop would do on paper, or why it cannot on ink. Its container's origin is its top left. */
export function buildAimLabel(
  scene: Phaser.Scene,
  title: string,
  lines: readonly string[],
  tone: PowerKind | "play" | null,
  most: number,
): { readonly box: Phaser.GameObjects.Container; readonly width: number; readonly height: number } {
  const ground = tone ? surface.paper.hex : surface.ink.hex;
  const ink = tone ? surface.ink.hex : surface.paper.hex;
  const wrap = { width: most - 28 };
  const head = scene.add.text(0, 8, title, {
    ...textStyle(typeRole.barTitle, tone === null ? surface.paper.hex : tone === "play" ? surface.ink.hex : TONE[tone]),
    wordWrap: wrap,
    align: "center",
  });
  const body = lines.map((line) =>
    scene.add.text(0, 0, line, {
      ...textStyle({ ...typeRole.menuButton, size: 15 }, ink),
      wordWrap: wrap,
      align: "center",
    }),
  );
  const texts = [head, ...body];
  const width = Math.ceil(Math.max(...texts.map((text) => text.width))) + 28;
  let y = 8;
  for (const text of texts) {
    text.setPosition((width - text.width) / 2, y);
    y += text.height + 2;
  }
  const height = Math.ceil(y + 6);
  const plate = scene.add.graphics();
  plate.fillStyle(ground, 1).fillRect(0, 0, width, height);
  plate.lineStyle(3, tone ? surface.ink.hex : surface.paper.hex, 1).strokeRect(0, 0, width, height);
  return { box: scene.add.container(0, 0, [plate, ...texts]), width, height };
}

/** The widest a label may be on this table. */
export const aimLabelWidth = (view: Rect): number => Math.min(380, view.width * 0.6);

export interface AimTable {
  view(): Rect;
  labels(): LabelRoom;
  /** Where a card is drawn now; null when it is not, or is scrolled out of sight. */
  rectOf(id: InstanceId): Rect | null;
  /** Its outline, for one that is no rectangle (a whole side of the table). */
  shapeOf(id: InstanceId): readonly Point[] | undefined;
  /** Every card drawn that stands for a target of `aim`, with the target it stands for. */
  standIns(targets: ReadonlyMap<InstanceId, unknown>): readonly (readonly [card: InstanceId, target: InstanceId])[];
  reduced(): boolean;
}

/** The target under `at`: the smallest card there that stands for one. */
export function targetUnder(
  table: Pick<AimTable, "rectOf" | "shapeOf">,
  { x, y }: Point,
  standIns: ReturnType<AimTable["standIns"]>,
  source: InstanceId,
): InstanceId | null {
  let found: InstanceId | null = null;
  let least = Infinity;
  for (const [card, target] of standIns) {
    if (card === source) continue;
    const rect = table.rectOf(card);
    if (!rect || x < rect.x || y < rect.y || x >= rect.x + rect.width || y >= rect.y + rect.height) continue;
    const shape = table.shapeOf(card);
    if (shape && !inShape(shape, x, y)) continue;
    const size = rect.width * rect.height;
    if (size >= least) continue;
    least = size;
    found = target;
  }
  return found;
}

/** A card left lit on a dimmed table, and its ring. */
export interface LitCard {
  readonly rect: Rect;
  readonly color: number;
  readonly wide: number;
  readonly shape?: readonly Point[];
}

/** Dims `view` but for what is in `lit`, each ringed unless its ring has no width. */
export function paintLitTable(g: Phaser.GameObjects.Graphics, view: Rect, lit: readonly LitCard[]): void {
  g.fillStyle(surface.ink.hex, DIM_ALPHA);
  const holes = lit.map(({ rect }) => grown(rect, HOLE_MARGIN));
  for (const part of dimRects(view, holes)) g.fillRect(part.x, part.y, part.width, part.height);
  for (const { rect, color, wide, shape } of lit) {
    if (wide === 0) continue;
    const at = grown(rect, 1);
    if (shape) {
      const points = [...shape] as Phaser.Math.Vector2[];
      g.lineStyle(wide + 3, surface.paper.hex, 1).strokePoints(points, true, true);
      g.lineStyle(wide, color, 1).strokePoints(points, true, true);
      continue;
    }
    g.lineStyle(wide + 3, surface.paper.hex, 1).strokeRoundedRect(at.x, at.y, at.width, at.height, 8);
    g.lineStyle(wide, color, 1).strokeRoundedRect(at.x, at.y, at.width, at.height, 8);
  }
}
