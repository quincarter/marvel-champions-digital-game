/**
 * The cards of a table moving at once as a group fans out, folds, or turns to another card
 * (`view/stack-state.ts`). The table is drawn with every card where it ends up; what a card was drawn with then starts
 * from where the card lay and is moved, sized and turned frame by frame, never redrawn.
 */

import type Phaser from "phaser";
import { markRenderDirty } from "../../../ui/idle-render.js";
import type { BoardDrawContext } from "../context.js";
import type { Rect } from "../../../view/layout.js";
import { clampedProgress, lerp } from "../../../view/motion-math.js";
import { FAN_MS } from "../../../view/stack-fan.js";
import type { StackState } from "../../../view/stack-state.js";
import { swipeEase, windowAt } from "../../../view/stack-slide.js";
import { slideKeyOf } from "../slide-tag.js";

/** Where a card lies: the whole card, also of one that shows only a strip, and how it leans. */
export interface Pose {
  readonly rect: Rect;
  readonly angle: number;
}

/** When the look a card loses as it moves fades, in shares of the time: at once as it comes out from under its neighbors. */
const FADES_OUT: readonly [number, number] = [0, 0.65];
/** A card slides under its neighbors solid, and only turns into a strip once it is about there. */
const FADES_FOLDING: readonly [number, number] = [0.35, 0.95];

/** How a card was drawn: `draw` draws it so again, over `rect`. */
export interface Drawn {
  readonly look: string;
  readonly rect: Rect;
  readonly draw: (ctx: BoardDrawContext) => void;
}

/** A card this much larger or smaller is laid out another way, its numbers and words too. */
const RESIZED = 1.2;

/** Whether a card is not only elsewhere but looks different, so the old look has to fade off the new one. */
export function looksOther(was: Drawn, now: Drawn): boolean {
  const width = was.rect.width / now.rect.width;
  const height = was.rect.height / now.rect.height;
  return was.look !== now.look || Math.max(width, height, 1 / width, 1 / height) > RESIZED;
}

/** How large something drawn over `drawn` is where it has to stay inside `at`, whatever shape each is. */
const fitting = (at: Rect, drawn: Rect): number => Math.min(at.width / drawn.width, at.height / drawn.height);

/** A look a card is losing for as long as the cards move, however often the table is drawn meanwhile. */
interface Fading {
  readonly was: Drawn;
  readonly fades: readonly [number, number];
  /** How solid it starts: a card turned back on the way still shows some of what it is turning back into. */
  from: number;
  alpha: number;
}

type Movable = Phaser.GameObjects.GameObject & {
  x: number;
  y: number;
  scaleX: number;
  scaleY: number;
  angle: number;
  visible: boolean;
  mask?: unknown;
  setVisible(visible: boolean): unknown;
};

interface Moved {
  readonly object: Movable;
  readonly x: number;
  readonly y: number;
  readonly scaleX: number;
  readonly scaleY: number;
  readonly angle: number;
  readonly from: Pose;
  readonly to: Pose;
}

const same = (a: Pose, b: Pose): boolean =>
  Math.abs(a.rect.x - b.rect.x) < 0.5 &&
  Math.abs(a.rect.y - b.rect.y) < 0.5 &&
  Math.abs(a.rect.width - b.rect.width) < 0.5 &&
  Math.abs(a.rect.height - b.rect.height) < 0.5 &&
  a.angle === b.angle;

const between = (from: Pose, to: Pose, share: number): Pose => ({
  rect: windowAt(from.rect, to.rect, share),
  angle: lerp(from.angle, to.angle, share),
});

const motions = new WeakMap<StackState, GroupMotion>();

/** The motion of the table whose stacks these are. */
export function groupMotionOf(stacks: StackState): GroupMotion {
  let motion = motions.get(stacks);
  if (!motion) motions.set(stacks, (motion = new GroupMotion()));
  return motion;
}

export class GroupMotion {
  /** How each card was last drawn. */
  readonly #looks = new Map<string, Drawn>();
  /** This draw's cards that were given in themselves, with their boxes. */
  readonly #given = new Map<string, { readonly pose: Pose; readonly box: Movable | null }>();
  #fading = new Map<string, Fading>();
  /** What `#fading` is drawn in, lying in the card's own box or loose over the card. */
  readonly #ghosts = new Map<string, Phaser.GameObjects.Container>();
  #over: readonly Phaser.GameObjects.GameObject[] = [];
  #poses = new Map<string, Pose>();
  #from = new Map<string, Pose>();
  #moved: Moved[] = [];
  #marks: Movable[] = [];
  /** What the last draw drew cards and headings as. */
  #own = new Set<object>();
  #startedAt: number | null = null;
  #version = 0;
  #stop: (() => void) | null = null;

  #share(): number {
    return this.#startedAt === null ? 1 : swipeEase((performance.now() - this.#startedAt) / FAN_MS);
  }

  /** The table is about to be drawn: what was moving goes with its drawing. */
  drawing(): void {
    this.#given.clear();
    this.#ghosts.clear();
    this.#over = [];
    this.#moved = [];
    this.#marks = [];
    this.#own.clear();
  }

  /**
   * Takes note of how a card is drawn, and gives back the look that has to be drawn over it (and given to `ghost`):
   * the one it loses as the draw under way sets the cards moving, or is still losing from when they were set moving.
   */
  looks(key: string, now: Drawn, version: number, still: boolean): Drawn | null {
    const was = this.#looks.get(key);
    this.#looks.set(key, now);
    if (version !== this.#version) {
      const turning = this.#fading.get(key);
      this.#fading.delete(key);
      // A card the last draw did not show has no look to lose.
      if (this.#willMove(version, still) && was && this.#poses.has(key) && looksOther(was, now)) {
        const from = turning && !looksOther(turning.was, now) ? 1 - turning.alpha : 1;
        this.#fading.set(key, { was, fades: now.look === "strip" ? FADES_FOLDING : FADES_OUT, from, alpha: from });
      }
    }
    return (still ? null : this.#fading.get(key)?.was) ?? null;
  }

  /** Whether the draw under way will set the cards moving. */
  #willMove(version: number, still: boolean): boolean {
    return !still && version !== this.#version && this.#poses.size > 0;
  }

  /** A card (or a heading) and the box all of it was drawn in; without a box, where it will be found as it comes out. */
  put(key: string, pose: Pose, box: Phaser.GameObjects.Container | null): void {
    this.#given.set(key, { pose, box: box as Movable | null });
  }

  /** What the look given back by `looks` was drawn in, which fades as the cards move. */
  ghost(key: string, ghost: Phaser.GameObjects.Container): void {
    this.#ghosts.set(key, ghost);
  }

  /** The group that comes out passes over the cards that make way for it. */
  over(cards: readonly Phaser.GameObjects.GameObject[]): void {
    this.#over = cards;
  }

  /** Puts `#over` right over the last card that moves, and so still under everything that lies on the table. */
  #lift(scene: Phaser.Scene): void {
    const top = this.#moved.reduce((last, { object }) => Math.max(last, scene.children.getIndex(object)), -1);
    for (const card of this.#over) if (scene.children.getIndex(card) < top) scene.children.moveTo(card, top);
  }

  /**
   * The table has been drawn. What is tagged with a card's name (`slide-tag.ts`) and was not `put` moves by `rectOf`.
   * `marks` lie over the cards where those end up, so they wait.
   */
  drawn(
    scene: Phaser.Scene,
    version: number,
    rectOf: (key: string) => Rect | undefined,
    marks: readonly Phaser.GameObjects.GameObject[],
    still: boolean,
  ): void {
    const share = this.#share();
    const before = this.#poses;
    const under = this.#from;
    const starts = this.#willMove(version, still);
    const going = !starts && !still && share < 1;
    this.#version = version;
    const objects = new Map<string, Movable[]>();
    this.#poses = new Map();
    for (const [key, { pose, box }] of this.#given) {
      this.#poses.set(key, pose);
      if (box) objects.set(key, [box]);
    }
    for (const made of scene.children.list) {
      const key = slideKeyOf(made);
      if (!key || this.#given.has(key)) continue;
      const rect = rectOf(key);
      if (!rect) continue;
      this.#poses.set(key, { rect, angle: 0 });
      objects.set(key, [...(objects.get(key) ?? []), made as Movable]);
    }
    this.#own = new Set([...objects.values()].flat().filter((object) => !object.mask));
    this.#from = new Map();
    if (!starts && !going) return this.#end();
    if (starts) {
      this.#startedAt = performance.now();
      // A card drawn before the draw itself brought another one forward fades on from where it was.
      for (const fading of this.#fading.values()) fading.from = fading.alpha;
    }
    for (const [key, to] of this.#poses) {
      const last = before.get(key);
      const start = under.get(key);
      // Turned round on the way: from where the card is by now.
      const from = going ? start : last && (start && share < 1 ? between(start, last, share) : last);
      if (!from || (going && last && !same(last, to)) || same(from, to)) continue;
      this.#from.set(key, from);
      for (const object of objects.get(key) ?? []) {
        if (object.mask) continue;
        const { x, y, scaleX, scaleY, angle } = object;
        this.#moved.push({ object, x, y, scaleX, scaleY, angle, from, to });
      }
    }
    this.#lift(scene);
    this.#marks = marks.map((mark) => mark as Movable).filter((mark) => mark.visible);
    for (const mark of this.#marks) mark.setVisible?.(false);
    this.#pose();
    this.#run(scene);
  }

  /** Whether `object` is, as last drawn, a card's or a heading's, or holds some (a fan cut to its row): where those go is decided here. */
  has(object: object): boolean {
    const held = (object as { readonly list?: unknown }).list;
    return this.#own.has(object) || (Array.isArray(held) && held.some((each: object) => this.#own.has(each)));
  }

  /** Puts the cards on the move where they are going, at once. */
  finish(): void {
    if (this.#startedAt !== null) this.#end();
  }

  #pose(): void {
    const share = this.#share();
    for (const { object, x, y, scaleX, scaleY, angle, from, to } of this.#moved) {
      if (!object.scene) continue;
      const at = between(from, to, share);
      // A card drawn to another shape stays inside where it lay.
      const scale = fitting(at.rect, to.rect);
      const middle = (rect: Rect) => ({ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 });
      const [now, end] = [middle(at.rect), middle(to.rect)];
      object.x = now.x + (x - end.x) * scale;
      object.y = now.y + (y - end.y) * scale;
      object.scaleX = scaleX * scale;
      object.scaleY = scaleY * scale;
      if (from.angle !== to.angle) object.angle = angle + at.angle - to.angle;
    }
    const passed = this.#startedAt === null ? 1 : (performance.now() - this.#startedAt) / FAN_MS;
    for (const [key, ghost] of this.#ghosts) {
      const fading = this.#fading.get(key);
      const to = this.#poses.get(key)?.rect;
      if (!ghost.scene || !fading || !to) continue;
      const { was, fades, from } = fading;
      const at = windowAt(this.#from.get(key)?.rect ?? to, to, share);
      // Its box is sized for the new look: a tile that turns from tall to wide would swell the old one with it.
      const box = ghost.parentContainer ? fitting(at, to) : 1;
      ghost.setScale(fitting(at, was.rect) / box);
      fading.alpha = from * (1 - clampedProgress(passed - fades[0], fades[1] - fades[0]));
      ghost.setAlpha(fading.alpha);
    }
  }

  #run(scene: Phaser.Scene): void {
    if (this.#stop) return;
    const step = (): void => {
      markRenderDirty();
      if (this.#share() < 1) this.#pose();
      else this.#end();
    };
    const stop = (): void => {
      scene.events.off("update", step);
      scene.events.off("shutdown", stop);
      this.#stop = null;
    };
    this.#stop = stop;
    scene.events.on("update", step);
    scene.events.once("shutdown", stop);
  }

  /** Everything in place. */
  #end(): void {
    this.#startedAt = null;
    this.#pose();
    for (const mark of this.#marks) if (mark.scene) mark.setVisible?.(true);
    this.#moved = [];
    this.#marks = [];
    this.#from.clear();
    this.#fading.clear();
    this.#stop?.();
  }

  /** The table lies some other way, or closes: nothing moves from there. */
  reset(): void {
    this.#end();
    this.#given.clear();
    this.#poses.clear();
    this.#looks.clear();
  }
}
