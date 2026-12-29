/**
 * The arrow from a hero or an ally to a target (`view/drag-aim.ts`), its label, and the drag that pulls it.
 *
 * `DragAimLayer` keeps the drag itself, apart from the table: the table is drawn again under a finger that is still
 * down, and each draw ends by asking the layer to put its own objects back (`render`). A move only redraws the arrow,
 * once a frame, and the rings and label when the target changes; it never redraws the table.
 */

import type Phaser from "phaser";
import type { InstanceId } from "@mc/engine";
import { accent, signal, surface, typeRole } from "../../tokens.js";
import { HeldPointer } from "../../ui/held-pointer.js";
import { textStyle } from "../../ui/theme.js";
import { aimCurve, aimLabelPlace, type AimWords, type DragAim, type LabelRoom } from "../../view/drag-aim.js";
import type { PowerKind } from "../../view/attacker-choice.js";
import type { Rect } from "../../view/layout.js";
import { inShape, type Point } from "../../view/side-panel-layout.js";
import { dimRects } from "../../view/table-targeting.js";

/** Over the table and its chrome, under the card popover. */
export const DEPTH = 1140;
const DIM_ALPHA = 0.62;
export const DIM_MS = 140;
export const CANCEL_MS = 180;
const NOTE_MS = 1900;
const HOLE_MARGIN = 3;

const TONE: Record<PowerKind, number> = { attack: accent.heroRed.hex, thwart: signal.cost.hex };

const centerOf = (rect: Rect): Point => ({ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 });
const grown = (rect: Rect, by: number): Rect => ({
  x: rect.x - by,
  y: rect.y - by,
  width: rect.width + by * 2,
  height: rect.height + by * 2,
});

/** The arrow on `g`: its power's color on a target, gray with a no-entry sign on a barred one, white over nothing. */
export function paintAimArrow(
  g: Phaser.GameObjects.Graphics,
  from: Point,
  to: Point,
  words: AimWords | null,
  view: Rect,
): void {
  const scale = Math.max(0.7, Math.min(1, view.height / 900));
  const { shaft, head } = aimCurve(from, to, scale);
  const barred = words !== null && !words.allowed;
  const color = words === null ? surface.paper.hex : barred ? 0x9a948a : TONE[words.power];
  const line = barred ? [...shaft, to] : [...shaft];
  g.clear();
  for (const [extra, paint] of [
    [5, surface.ink.hex],
    [0, color],
  ] as const) {
    const wide = 11 * scale + extra;
    g.lineStyle(wide, paint, 1).strokePoints(line as Phaser.Math.Vector2[], false, false);
    g.fillStyle(paint, 1).fillCircle(from.x, from.y, wide / 2);
    if (!barred) {
      g.fillTriangle(head[0].x, head[0].y, head[1].x, head[1].y, head[2].x, head[2].y);
      if (extra > 0) g.lineStyle(extra + 1, paint, 1).strokePoints([...head] as Phaser.Math.Vector2[], true, true);
    }
  }
  if (!barred) return;
  const radius = 21 * scale;
  g.fillStyle(surface.ink.hex, 1).fillCircle(to.x, to.y, radius + 3);
  g.fillStyle(surface.paper.hex, 1).fillCircle(to.x, to.y, radius);
  g.fillStyle(surface.ink.hex, 1).fillCircle(to.x, to.y, radius * 0.72);
  const slash = radius * 0.62;
  g.lineStyle(6 * scale, surface.paper.hex, 1).lineBetween(to.x - slash, to.y - slash, to.x + slash, to.y + slash);
}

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

interface Live {
  aim: DragAim;
  readonly held: HeldPointer;
  readonly startedAt: number;
}

export class DragAimLayer {
  readonly #scene: Phaser.Scene;
  readonly #table: AimTable;
  /** The drag came to an end the player did not choose: another finger, a lost window, a press nobody saw lifted. */
  readonly #onLost: () => void;
  #live: Live | null = null;
  #over: InstanceId | null = null;
  /** What was on show when the drag ended, fading. The arrow goes with it only when the drag was cancelled. */
  #gone: {
    readonly aim: DragAim;
    readonly at: number;
    readonly tip: Point | null;
    readonly over: AimWords | null;
  } | null = null;
  #note: { readonly id: InstanceId; readonly words: string; readonly until: number } | null = null;
  #dirty = false;
  #back: Phaser.GameObjects.Container | null = null;
  #arrow: Phaser.GameObjects.Graphics | null = null;
  #label: Phaser.GameObjects.Container | null = null;

  constructor(scene: Phaser.Scene, table: AimTable, onLost: () => void) {
    this.#scene = scene;
    this.#table = table;
    this.#onLost = onLost;
  }

  get live(): boolean {
    return this.#live !== null;
  }

  get source(): InstanceId | null {
    return this.#live?.aim.source ?? null;
  }

  isFollowing(pointer: Phaser.Input.Pointer): boolean {
    return this.#live?.held.pointer === pointer;
  }

  begin(aim: DragAim, pointer: Phaser.Input.Pointer): void {
    this.#gone = null;
    this.#note = null;
    this.#over = null;
    this.#live = { aim, held: new HeldPointer(pointer, this.#onLost), startedAt: this.#scene.time.now };
    this.render();
  }

  /** The table changed under the drag: what may be aimed at now. */
  refresh(aim: DragAim): void {
    if (this.#live) this.#live.aim = aim;
  }

  /** The pointer moved: the arrow follows on the next frame. */
  move(): void {
    this.#dirty = true;
  }

  /** Lets go: the target under the pointer, when it is one the drop may choose. */
  drop(): { readonly source: InstanceId; readonly target: InstanceId; readonly power: PowerKind } | null {
    const live = this.#live;
    if (!live) return null;
    this.#follow();
    const over = this.#over;
    const words = over === null ? undefined : live.aim.targets.get(over);
    const taken = over !== null && words?.allowed === true;
    this.#end(!taken);
    return taken ? { source: live.aim.source, target: over, power: words.power } : null;
  }

  cancel(): void {
    this.#end(true);
  }

  /** A line over a card for a moment, for one that cannot be dragged. */
  note(id: InstanceId, words: string): void {
    this.#gone = null;
    this.#note = { id, words, until: this.#scene.time.now + NOTE_MS };
    this.render();
  }

  /** Nothing of it is left: the scene is going. */
  destroy(): void {
    this.#live?.held.release();
    this.#live = null;
    this.#gone = null;
    this.#note = null;
    this.#clear();
  }

  /** What the layer shows, for the browser tests. */
  debug(): object | null {
    const live = this.#live;
    if (this.#note) return { note: this.#note.words };
    if (!live) return null;
    const words = this.#over === null ? null : live.aim.targets.get(this.#over);
    return {
      source: live.aim.source,
      over: this.#over,
      words: words ?? null,
      targets: [...live.aim.targets].map(([id, each]) => ({ id, power: each.power, allowed: each.allowed })),
    };
  }

  /** Puts the layer's objects up over a table just drawn (which cleared them), or over a row just scrolled. */
  render(): void {
    this.#clear();
    if (this.#note) return this.#drawNote(this.#note);
    const aim = this.#live?.aim ?? this.#gone?.aim;
    if (!aim) return;
    if (this.#live) this.#over = this.#under(this.#live);
    this.#drawBack(aim);
    this.#drawArrow(aim);
    this.#fade();
  }

  /** Once a frame. */
  tick(): void {
    const live = this.#live;
    if (live?.held.lost) return this.#onLost();
    const { now } = this.#scene.time;
    if (this.#note && now >= this.#note.until) {
      this.#note = null;
      this.#clear();
    }
    if (this.#gone && now >= this.#gone.at + CANCEL_MS) {
      this.#gone = null;
      this.#clear();
    }
    if (live && this.#dirty) this.#follow();
    if (live || this.#gone) this.#fade();
  }

  #end(cancelled: boolean): void {
    const live = this.#live;
    if (!live) return;
    live.held.release();
    this.#live = null;
    const over = this.#over === null ? null : (live.aim.targets.get(this.#over) ?? null);
    const tip = cancelled ? this.#tip(live) : null;
    this.#gone = this.#table.reduced() ? null : { aim: live.aim, at: this.#scene.time.now, tip, over };
    this.#over = null;
    this.render();
  }

  #clear(): void {
    this.#back?.destroy();
    this.#arrow?.destroy();
    this.#label?.destroy();
    this.#back = null;
    this.#arrow = null;
    this.#label = null;
  }

  #fade(): void {
    const { now } = this.#scene.time;
    const still = this.#table.reduced();
    const start = this.#live?.startedAt ?? 0;
    const alpha = this.#gone
      ? 1 - Math.min(1, (now - this.#gone.at) / CANCEL_MS)
      : still
        ? 1
        : Math.min(1, (now - start) / DIM_MS);
    this.#back?.setAlpha(alpha);
    if (!this.#gone) return;
    this.#arrow?.setAlpha(alpha);
    this.#label?.setAlpha(alpha);
  }

  #follow(): void {
    const live = this.#live;
    if (!live) return;
    this.#dirty = false;
    const over = this.#under(live);
    if (over === this.#over) {
      // On a target the arrow holds still.
      if (over === null) this.#drawArrow(live.aim);
      return;
    }
    this.#over = over;
    this.#drawBack(live.aim);
    this.#drawArrow(live.aim);
    this.#fade();
  }

  #under(live: Live): InstanceId | null {
    return targetUnder(this.#table, live.held.pointer, this.#table.standIns(live.aim.targets), live.aim.source);
  }

  #tip(live: Live): Point {
    const rect = this.#over === null ? null : this.#table.rectOf(this.#over);
    return rect ? centerOf(rect) : { x: live.held.pointer.x, y: live.held.pointer.y };
  }

  /** The dimmed table, its targets left lit and ringed. */
  #drawBack(aim: DragAim): void {
    this.#back?.destroy();
    const lit: LitCard[] = [];
    const source = this.#table.rectOf(aim.source);
    if (source) lit.push({ rect: source, color: surface.paper.hex, wide: 4 });
    for (const [id, words] of aim.targets) {
      const rect = words.allowed ? this.#table.rectOf(id) : null;
      if (!rect) continue;
      const over = id === this.#over;
      const shape = this.#table.shapeOf(id);
      lit.push({
        rect,
        color: over ? signal.caution.hex : TONE[words.power],
        wide: over ? 7 : 5,
        ...(shape ? { shape } : {}),
      });
    }
    const g = this.#scene.add.graphics();
    paintLitTable(g, this.#table.view(), lit);
    this.#back = this.#scene.add.container(0, 0, [g]).setDepth(DEPTH);
  }

  #drawArrow(aim: DragAim): void {
    const from = this.#table.rectOf(aim.source);
    const live = this.#live;
    const tip = live ? this.#tip(live) : (this.#gone?.tip ?? null);
    const words = live
      ? this.#over === null
        ? null
        : (aim.targets.get(this.#over) ?? null)
      : (this.#gone?.over ?? null);
    this.#label?.destroy();
    this.#label = null;
    if (!from || !tip) {
      this.#arrow?.destroy();
      this.#arrow = null;
      return;
    }
    this.#arrow ??= this.#scene.add.graphics().setDepth(DEPTH + 1);
    const view = this.#table.view();
    paintAimArrow(this.#arrow, centerOf(from), tip, words, view);
    const target = this.#over === null ? null : this.#table.rectOf(this.#over);
    if (!words || !target) return;
    this.#showLabel(words.title, words.lines, words.allowed ? words.power : null, target);
  }

  #drawNote(note: { readonly id: InstanceId; readonly words: string }): void {
    const rect = this.#table.rectOf(note.id);
    if (rect) this.#showLabel(note.words, [], null, rect);
  }

  #showLabel(title: string, lines: readonly string[], tone: PowerKind | null, target: Rect): void {
    const room = this.#table.labels();
    const label = buildAimLabel(this.#scene, title, lines, tone, aimLabelWidth(room.view));
    const at = aimLabelPlace(target, label, room);
    this.#label = label.box.setPosition(at.x, at.y).setDepth(DEPTH + 2);
  }
}
