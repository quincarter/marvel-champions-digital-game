/**
 * The cards of a table moving at once as a group fans out, folds, or turns to another card
 * (`view/stack-state.ts`). The table is drawn with every card where it ends up; each then starts from where it lay and
 * is moved and turned frame by frame, one that changes its size or its look as one picture that zooms (`card-zoom.ts`).
 * Never a redraw: that is too slow for a phone.
 */

import type Phaser from "phaser";
import { markRenderDirty } from "../../../ui/idle-render.js";
import type { BoardDrawContext } from "../context.js";
import type { Rect } from "../../../view/layout.js";
import {
  middleOf,
  moved,
  movedBy,
  onlyMoved,
  sameRect,
  shapeAt,
  startShape,
  type CardShape,
  type Point,
} from "../../../view/card-zoom.js";
import { lerp } from "../../../view/motion-math.js";
import { FAN_MS } from "../../../view/stack-fan.js";
import type { StackState } from "../../../view/stack-state.js";
import { swipeEase } from "../../../view/stack-slide.js";
import { slideKeyOf } from "../slide-tag.js";
import {
  CardZoom,
  carriedShape,
  readCard,
  restOf,
  UNFADED,
  type Anatomy,
  type Fade,
  type Midway,
  type Movable,
  type PlateNow,
} from "./card-zoom.js";

/** Where a card (or a heading) lies, and how it leans. */
export interface Pose {
  readonly rect: Rect;
  readonly angle: number;
}

/** What a card was drawn in: a box turned about its middle, and in it the card itself in the table's own places. */
export interface CardBox {
  readonly box: Phaser.GameObjects.Container;
  readonly card: Phaser.GameObjects.Container;
}

/** How a card was drawn: `draw` draws it so again, over `rect`. */
export interface Drawn {
  readonly look: string;
  /** It shows a cut of the card's art, not the whole printed card. */
  readonly cut: boolean;
  readonly rect: Rect;
  readonly draw: (ctx: BoardDrawContext) => void;
}

/** A card this much larger or smaller is laid out another way, its numbers and words too. */
const RESIZED = 1.2;

/** Whether a card is not only elsewhere but says other things, so that the old words have to fade off it. */
export function looksOther(was: Drawn, now: Drawn): boolean {
  const width = was.rect.width / now.rect.width;
  const height = was.rect.height / now.rect.height;
  return was.look !== now.look || Math.max(width, height, 1 / width, 1 / height) > RESIZED;
}

/** A card as the last draw left it. */
interface Seen {
  readonly shape: CardShape;
  readonly angle: number;
  readonly plates: ReadonlyMap<string, PlateNow>;
  /** What it was drawn with, which may have turned since (`carriedShape`). */
  readonly anatomy: Anatomy | null;
}

/** Where a card started from as the cards were set moving, kept however often the table is drawn meanwhile. */
interface Start extends Seen, Midway {
  /** The look it is losing. */
  readonly was: Drawn | null;
}

interface Given {
  readonly pose: Pose;
  readonly drawn: CardBox | Phaser.GameObjects.Container | null;
}

/** One card or heading on its way. */
interface Moving {
  readonly objects: readonly Movable[];
  /** Where each was drawn. */
  readonly at: readonly Point[];
  readonly drawn: CardBox | null;
  readonly start: Start;
  readonly end: Seen;
  /** Left out for what only changes its place. */
  readonly zoom: CardZoom | null;
  /** How far from its end place its objects were last put. */
  by: Point;
}

const isCardBox = (drawn: Given["drawn"]): drawn is CardBox => drawn !== null && "card" in drawn;

const same = (a: Seen, b: Seen): boolean => sameRect(a.shape.window, b.shape.window) && a.angle === b.angle;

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
  /** The cards this draw has told the look of. */
  readonly #told = new Set<string>();
  /** This draw's cards that were given in themselves, with what they were drawn in. */
  readonly #given = new Map<string, Given>();
  /** The look a card loses, drawn over its new one, lying in the card's own box or loose over the card. */
  readonly #ghosts = new Map<string, Phaser.GameObjects.Container>();
  #over: readonly Phaser.GameObjects.GameObject[] = [];
  #seen = new Map<string, Seen>();
  #starts = new Map<string, Start>();
  #moving = new Map<string, Moving>();
  #marks: Movable[] = [];
  /** What the last draw drew cards and headings as. */
  #own = new Set<object>();
  #startedAt: number | null = null;
  /** How far the cards were as this draw began: all of one draw goes by that. */
  #drawnAt = 1;
  #version = 0;
  #stop: (() => void) | null = null;

  #share(): number {
    return this.#startedAt === null ? 1 : swipeEase((performance.now() - this.#startedAt) / FAN_MS);
  }

  /** The table is about to be drawn: what was moving goes with its drawing. */
  drawing(): void {
    this.#given.clear();
    this.#ghosts.clear();
    this.#told.clear();
    this.#over = [];
    this.#marks = [];
    this.#own.clear();
    this.#drawnAt = this.#share();
  }

  /**
   * Takes note of how a card is drawn, and gives back the look that has to be drawn over it (and given to `ghost`):
   * the one it loses as the draw under way sets the cards moving, or is still losing from when they were set moving.
   */
  looks(key: string, now: Drawn, version: number, still: boolean): Drawn | null {
    const was = this.#looks.get(key);
    this.#looks.set(key, now);
    this.#told.add(key);
    if (still) return null;
    const losing = this.#drawnAt < 1 ? (this.#starts.get(key)?.was ?? null) : null;
    if (version === this.#version) {
      // Kept, as the draw itself may yet bring another card forward.
      this.#losing.set(key, losing);
      return losing;
    }
    // A card the last draw did not show has no look to lose.
    const shown = was && this.#willMove(version, still) && this.#seen.has(key);
    // One that stays as it is while another stack changes goes on losing what it was losing.
    const loses = !shown ? null : looksOther(was, now) ? was : losing;
    this.#losing.set(key, loses);
    return loses;
  }

  /** What `looks` gave back in the draw that is setting the cards moving. */
  readonly #losing = new Map<string, Drawn | null>();

  /** Whether the draw under way will set the cards moving. */
  #willMove(version: number, still: boolean): boolean {
    return !still && version !== this.#version && this.#seen.size > 0;
  }

  /** A card (or a heading) and what all of it was drawn in; null, where it will be found as it comes out. */
  put(key: string, pose: Pose, drawn: Given["drawn"]): void {
    this.#given.set(key, { pose, drawn });
  }

  /** What the look given back by `looks` was drawn in. */
  ghost(key: string, ghost: Phaser.GameObjects.Container): void {
    this.#ghosts.set(key, ghost);
  }

  /** The group that comes out passes over the cards that make way for it. */
  over(cards: readonly Phaser.GameObjects.GameObject[]): void {
    this.#over = cards;
  }

  /** Puts `#over` right over the last card that moves, and so still under everything that lies on the table. */
  #lift(scene: Phaser.Scene): void {
    const moved = [...this.#moving.values()].flatMap(({ objects }) => objects);
    const top = moved.reduce((last, object) => Math.max(last, scene.children.getIndex(object)), -1);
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
    const share = this.#drawnAt;
    const starts = this.#willMove(version, still);
    const going = !starts && !still && share < 1;
    const before = this.#seen;
    const under = this.#starts;
    const live = this.#moving;
    this.#version = version;
    this.#moving = new Map();
    this.#starts = new Map();
    this.#seen = new Map();
    // One drawn some other way has no look any more, least of all the one it had.
    for (const key of [...this.#looks.keys()]) if (!this.#told.has(key)) this.#looks.delete(key);
    const cards = this.#read(scene, rectOf, still);
    this.#own = new Set([...cards.values()].flatMap(({ objects }) => objects));
    if (!starts && !going) {
      this.#losing.clear();
      return this.#end();
    }
    if (starts) this.#startedAt = performance.now();
    for (const [key, { objects, anatomy, drawn, end }] of cards) {
      const last = before.get(key);
      const start = going ? under.get(key) : last && this.#startOf(key, last, under.get(key), live.get(key), share);
      // Drawn again on the way, it goes on to wherever its place is by now.
      if (!start) continue;
      if (!start.was && onlyMoved(start.shape, end.shape) && same(start, end)) continue;
      this.#starts.set(key, start);
      if (objects.length === 0) continue;
      const at = objects.map(({ x, y }) => ({ x, y }));
      const zoom = anatomy && this.#zoom(scene, key, start, anatomy, objects, drawn, start.angle !== end.angle);
      this.#moving.set(key, { objects, at, drawn, start, end, zoom, by: { x: 0, y: 0 } });
    }
    this.#losing.clear();
    this.#lift(scene);
    this.#marks = marks.map((mark) => mark as Movable).filter((mark) => mark.visible);
    for (const mark of this.#marks) mark.setVisible?.(false);
    this.#pose();
    this.#run(scene);
  }

  /** Every card and heading of this draw, and where each ended up (`#seen`). */
  #read(scene: Phaser.Scene, rectOf: (key: string) => Rect | undefined, still: boolean) {
    const loose = new Map<string, Movable[]>();
    const ghosts = new Set<object>(this.#ghosts.values());
    for (const made of scene.children.list) {
      const key = slideKeyOf(made);
      if (!key || this.#given.has(key) || ghosts.has(made) || !rectOf(key)) continue;
      loose.set(key, [...(loose.get(key) ?? []), made as Movable]);
    }
    const cards = new Map<
      string,
      { objects: readonly Movable[]; anatomy: Anatomy | null; drawn: CardBox | null; end: Seen }
    >();
    const add = (
      key: string,
      { rect, angle }: Pose,
      objects: readonly Movable[],
      drawn: CardBox | null,
      card: boolean,
    ) => {
      const inside = drawn ? [...drawn.card.list].filter((made) => !ghosts.has(made)) : objects;
      // Not worth reading on a table where nothing moves.
      const anatomy = card && !still ? readCard(inside as readonly Movable[], rect) : null;
      const shape = anatomy?.shape ?? { window: rect, art: null, turn: 0 };
      const plates = new Map([...(anatomy?.plates ?? [])].map(([name, plate]) => [name, { at: plate.rect, seen: 1 }]));
      const end: Seen = { shape, angle, plates, anatomy };
      this.#seen.set(key, end);
      cards.set(key, { objects: objects.filter((object) => !object.mask), anatomy, drawn, end });
    };
    for (const [key, { pose, drawn }] of this.#given) {
      const box = isCardBox(drawn) ? drawn.box : drawn;
      add(key, pose, box ? [box as unknown as Movable] : [], isCardBox(drawn) ? drawn : null, isCardBox(drawn));
    }
    for (const [key, objects] of loose) {
      const clear = objects.filter((object) => !object.mask);
      add(key, { rect: rectOf(key)!, angle: 0 }, clear, null, clear.length > 0);
    }
    return cards;
  }

  /** From where a card sets off: its place at rest, or wherever it is by now when it is turned round on the way. */
  #startOf(key: string, last: Seen, under: Start | undefined, live: Moving | undefined, share: number): Start {
    const was = this.#losing.get(key) ?? null;
    const picture = last.anatomy?.picture ?? null;
    const rest = restOf(picture);
    if (!under || share >= 1) return { ...last, shape: carriedShape(last.shape, picture), was, ...rest };
    const along = shapeAt(startShape(under.shape, last.shape), last.shape, share);
    // A loose card that only slides is moved by its own box: that much of where the box is has been counted already.
    const by = live && !live.zoom && !live.drawn && picture?.holders.length ? live.by : { x: 0, y: 0 };
    const shape = movedBy(carriedShape(along, picture), -by.x, -by.y);
    const midway = live?.zoom?.live;
    const [home, here] = [middleOf(last.shape.window), middleOf(shape.window)];
    const now = this.#looks.get(key);
    // Turned back to the look it was losing, it still shows some of that.
    const back = under.was && now && !looksOther(under.was, now);
    // Set moving by another card once its own looks were settled, it goes on losing what it was losing.
    const losing = was !== null && was === under.was;
    const fadeOn = (fade: Fade | undefined): Fade => {
      if (!fade) return UNFADED;
      return losing ? fade : { goes: fade.comes, comes: back ? fade.goes : 0 };
    };
    return {
      shape,
      angle: lerp(under.angle, last.angle, share),
      // On a card that only slides they are where its picture is.
      plates:
        midway?.plates ??
        new Map(
          [...last.plates].map(([name, { at, seen }]) => [
            name,
            { at: moved(at, here.x - home.x, here.y - home.y), seen },
          ]),
        ),
      anatomy: null,
      was,
      words: fadeOn(midway?.words),
      over: fadeOn(midway?.over),
      dark: midway?.dark ?? rest.dark,
      art: midway?.art ?? rest.art,
      solid: midway?.solid ?? rest.solid,
    };
  }

  /** A card that changes its size, its cut or its look; null for one that only goes elsewhere. */
  #zoom(
    scene: Phaser.Scene,
    key: string,
    start: Start,
    now: Anatomy,
    objects: readonly Movable[],
    drawn: CardBox | null,
    leans: boolean,
  ): CardZoom | null {
    const from = startShape(start.shape, now.shape);
    const ghost = this.#ghosts.get(key);
    // One with no box of its own straightens as a zoom does, whatever its size.
    if (!ghost && onlyMoved(from, now.shape) && (drawn || !leans)) return null;
    const was = ghost && start.was ? readCard([ghost as unknown as Movable], start.was.rect) : null;
    const cut = { now: this.#looks.get(key)?.cut ?? false, was: start.was?.cut ?? false };
    const zoom = new CardZoom({ ...start, shape: from }, now, was, cut);
    const lens = zoom.lens(scene);
    // The picture lies under everything but what was drawn behind it, and under what the card says now lies what it
    // still says of its old look.
    const own = now.picture ? [now.picture.holders[0] ?? now.picture.body, ...now.picture.tag.parts] : objects;
    const indexes = own.map((object) => scene.children.getIndex(object)).filter((index) => index >= 0);
    const foot = Math.min(...indexes);
    for (const made of [ghost, lens]) {
      if (!made) continue;
      // `addAt` leaves one that is in the card already, as its old look is, where it was.
      if (drawn) drawn.card.add(made).sendToBack(made);
      else {
        this.#own.add(made);
        scene.children.moveTo(made, foot);
      }
    }
    const { veil } = zoom;
    if (veil) {
      // Over the box an exhausted card leans in, and what was drawn after that stays as bright as at rest.
      const held = now.picture?.tag.dark?.all ? now.picture.holders[0] : undefined;
      if (drawn) {
        drawn.card.add(veil);
        if (held) drawn.card.moveAbove(veil as Phaser.GameObjects.GameObject, held);
      } else {
        this.#own.add(veil);
        const under = held ? [held] : objects;
        scene.children.moveTo(veil, Math.max(...under.map((object) => scene.children.getIndex(object))) + 1);
      }
    }
    return zoom;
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
    for (const moving of this.#moving.values()) {
      const { objects, at, drawn, start, end, zoom } = moving;
      if (objects.every((object) => !object.scene)) continue;
      const shape = shapeAt(startShape(start.shape, end.shape), end.shape, share);
      const [now, last] = [middleOf(shape.window), middleOf(end.shape.window)];
      const angle = lerp(start.angle, end.angle, share);
      if (drawn && zoom) {
        // The card is moved inside its box, which only turns it about the middle it has by now.
        drawn.card.setPosition(-now.x, -now.y);
        drawn.box.setPosition(now.x, now.y).setAngle(angle);
      } else if (!zoom) {
        moving.by = { x: now.x - last.x, y: now.y - last.y };
        objects.forEach((object, index) => {
          if (!object.scene) return;
          object.x = at[index]!.x + moving.by.x;
          object.y = at[index]!.y + moving.by.y;
          if (start.angle !== end.angle) object.angle = angle;
        });
      }
      // A card in a box leans with that; a loose one, piece by piece, with what is left of its lean.
      zoom?.pose(shape, share, drawn ? 0 : ((angle - end.angle) * Math.PI) / 180);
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

  /** Everything in place, and nothing left of what was only there to move. */
  #end(): void {
    this.#startedAt = null;
    this.#drawnAt = 1;
    this.#pose();
    for (const { zoom, drawn, at } of this.#moving.values()) {
      zoom?.end();
      if (!zoom || !drawn?.box.scene) continue;
      // Its own middle again, which is not quite its picture's.
      drawn.box.setPosition(at[0]!.x, at[0]!.y);
      drawn.card.setPosition(-at[0]!.x, -at[0]!.y);
    }
    for (const ghost of this.#ghosts.values()) if (ghost.scene) ghost.destroy();
    for (const mark of this.#marks) if (mark.scene) mark.setVisible?.(true);
    this.#moving.clear();
    this.#ghosts.clear();
    this.#marks = [];
    this.#starts.clear();
    this.#stop?.();
  }

  /** The table lies some other way, or closes: nothing moves from there. */
  reset(): void {
    this.#end();
    this.#given.clear();
    this.#seen.clear();
    this.#looks.clear();
  }
}
