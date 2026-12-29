/**
 * The table as it is changed to this layout partway through a game (#659): both mats wipe open from opposite sides, the
 * cards drop in close together, then the bars and buttons fade in. Over in 1.23 s, after the old table's 260 ms fade.
 *
 * It moves what the Board has just drawn and puts every object back as it was, at the end or when ended early.
 */

import type Phaser from "phaser";
import type { BoardLayout } from "../../view/layout.js";
import type { TableEntrance, TablePart, TableParts } from "../table-layout.js";
import { rollMats } from "./mat-rollout.js";

const WIPE = { villain: { from: 0, to: 620 }, hero: { from: 90, to: 710 }, tube: false } as const;
/** The first card starts at `from`, each next one `step` later (closer on a full table), all down by `until`. */
const DROP = { from: 430, step: 20, lasts: 300, until: 1230, rise: 22, grow: 0.08 } as const;
const BARS = { from: 550, lasts: 240 } as const;
/** Rings and the token lie on cards, so they come once those are down. */
const MARKS = { from: DROP.until - BARS.lasts, lasts: BARS.lasts } as const;
export const ENTRANCE_MS = DROP.until;

/** Card by card, in this order. Whatever a part not named here draws fades in with the bars. */
const CARDS: readonly TablePart[] = [
  "threat",
  "villain",
  "enemies",
  "encounter",
  "me",
  "playArea",
  "myPiles",
  "team",
  "hand",
];

/** The properties a way in changes, as any drawn object may or may not have them. */
interface Drawn {
  readonly type: string;
  x: number;
  y: number;
  width?: number;
  height?: number;
  alpha?: number;
  scaleX?: number;
  scaleY?: number;
  readonly list?: readonly Phaser.GameObjects.GameObject[];
  readonly scene?: unknown;
}

export interface CardGroup {
  readonly objects: readonly Phaser.GameObjects.GameObject[];
  /** What the card grows about, or null where nothing says where it is. */
  readonly centre: { readonly x: number; readonly y: number } | null;
}

const drawnOf = (object: Phaser.GameObjects.GameObject): Drawn => object as unknown as Drawn;

/** A container that only holds cards' own containers (a fanned hand) is opened, so each card drops by itself. */
function opened(object: Phaser.GameObjects.GameObject): readonly Phaser.GameObjects.GameObject[] {
  const { x, y, list } = drawnOf(object);
  const holds =
    x === 0 && y === 0 && list && list.length > 1 && list.every((child) => drawnOf(child).type === "Container");
  return holds ? list : [object];
}

function centreOf(objects: readonly Phaser.GameObjects.GameObject[]): CardGroup["centre"] {
  const all = objects.map(drawnOf);
  const zones = all.filter((object) => object.type === "Zone");
  if (zones.length > 0) {
    const left = Math.min(...zones.map((zone) => zone.x));
    const right = Math.max(...zones.map((zone) => zone.x + (zone.width ?? 0)));
    const top = Math.min(...zones.map((zone) => zone.y));
    const bottom = Math.max(...zones.map((zone) => zone.y + (zone.height ?? 0)));
    return { x: (left + right) / 2, y: (top + bottom) / 2 };
  }
  const own = all.length === 1 && all[0]!.type === "Container" && (all[0]!.x !== 0 || all[0]!.y !== 0);
  return own ? { x: all[0]!.x, y: all[0]!.y } : null;
}

/**
 * A part's objects, card by card. A card is drawn as its shapes and words and then its tap zones, so a zone followed by
 * anything else ends one; what trails the last zone (a caption) goes with the card before it.
 */
export function cardGroups(objects: readonly Phaser.GameObjects.GameObject[]): CardGroup[] {
  const groups: Phaser.GameObjects.GameObject[][] = [];
  let run: Phaser.GameObjects.GameObject[] = [];
  let zoned = false;
  const close = (): void => {
    if (run.length === 0) return;
    if (!zoned && groups.length > 0) groups[groups.length - 1]!.push(...run);
    else groups.push(run);
    run = [];
    zoned = false;
  };
  for (const object of objects) {
    const inside = opened(object);
    if (inside[0] !== object) {
      close();
      for (const card of inside) groups.push([card]);
      continue;
    }
    const zone = drawnOf(object).type === "Zone";
    if (zoned && !zone) close();
    run.push(object);
    zoned ||= zone;
  }
  close();
  return groups.map((each) => ({ objects: each, centre: centreOf(each) }));
}

const soft = (p: number): number => 1 - (1 - p) ** 3;
const through = (ms: number, from: number, lasts: number): number => Math.max(0, Math.min(1, (ms - from) / lasts));

/** Keeps how an object was drawn; the returned call shows it `alpha` of the way in, `dy` off and `k` times its size. */
function held(
  object: Phaser.GameObjects.GameObject,
  centre: CardGroup["centre"],
): ((alpha: number, dy: number, k: number) => void) | null {
  const drawn = drawnOf(object);
  // A tap zone never moves and has nothing to fade.
  if (drawn.type === "Zone" || drawn.alpha === undefined) return null;
  const { x, y, alpha, scaleX = 1, scaleY = 1 } = drawn;
  return (shown, dy, k) => {
    // Gone with a redraw.
    if (!drawn.scene) return;
    drawn.alpha = alpha * shown;
    if (!centre) {
      drawn.y = y + dy;
      return;
    }
    drawn.x = centre.x + (x - centre.x) * k;
    drawn.y = centre.y + (y - centre.y) * k + dy;
    drawn.scaleX = scaleX * k;
    drawn.scaleY = scaleY * k;
  };
}

export function enterTable(
  scene: Phaser.Scene,
  layout: BoardLayout,
  parts: TableParts,
  grounds: readonly (readonly Phaser.GameObjects.GameObject[])[],
): TableEntrance {
  const cards = CARDS.flatMap((name) => cardGroups(parts.get(name) ?? [])).map((group) =>
    group.objects.flatMap((object) => held(object, group.centre) ?? []),
  );
  // The bars, the marks and all else laid over the mats; what lies under them (the felt) is there from the start.
  const [ground = [], ...bands] = grounds;
  const above = ground.length > 0 ? scene.children.list.indexOf(ground[ground.length - 1]!) + 1 : 0;
  const placed = new Set(CARDS.flatMap((name) => parts.get(name) ?? []));
  const marked = new Set(parts.get("marks") ?? []);
  const rest = new Set([
    ...scene.children.list.slice(above),
    ...[...parts].flatMap(([name, objects]) => (CARDS.includes(name) ? [] : objects)),
  ]);
  const fading = (objects: readonly Phaser.GameObjects.GameObject[]) =>
    objects.flatMap((object) => held(object, null) ?? []);
  // A scrolling table's bands cover what scrolled under them from the start: their mats wipe, their backing stays.
  const backing = new Set<Phaser.GameObjects.GameObject>(bands.flat());
  for (const band of bands) {
    for (let i = scene.children.list.indexOf(band[0]!) - 1; i >= 0; i--) {
      const under = scene.children.list[i]!;
      if (placed.has(under)) break;
      backing.add(under);
    }
  }
  const bars = fading([...rest].filter((object) => !placed.has(object) && !marked.has(object) && !backing.has(object)));
  const marks = fading([...marked]);
  // Last, since it moves the ground into a box of its own.
  const mats = grounds.map((each) => rollMats(scene, layout, each, WIPE));
  const step = Math.min(DROP.step, (DROP.until - DROP.lasts - DROP.from) / Math.max(1, cards.length - 1));

  const pose = (ms: number): void => {
    for (const mat of mats) mat.pose(ms);
    cards.forEach((objects, i) => {
      const p = soft(through(ms, DROP.from + i * step, DROP.lasts));
      for (const object of objects) object(p, -DROP.rise * (1 - p), 1 + DROP.grow * (1 - p));
    });
    const faded = soft(through(ms, BARS.from, BARS.lasts));
    for (const bar of bars) bar(faded, 0, 1);
    const last = soft(through(ms, MARKS.from, MARKS.lasts));
    for (const mark of marks) mark(last, 0, 1);
  };
  pose(0);
  const clock = scene.tweens.addCounter({
    from: 0,
    to: ENTRANCE_MS,
    duration: ENTRANCE_MS,
    onUpdate: (tween) => pose(tween.getValue() ?? ENTRANCE_MS),
    onComplete: () => pose(ENTRANCE_MS),
  });
  const finish = (): void => {
    clock.remove();
    pose(ENTRANCE_MS);
  };
  return Object.assign(finish, { durationMs: ENTRANCE_MS });
}
