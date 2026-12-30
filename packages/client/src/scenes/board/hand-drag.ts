/**
 * A card held by the pointer that pulled it out (`view/hand-drag.ts`, issue #1800): the card itself,
 * what letting go would do, and the cards it can be dropped on.
 *
 * Like `DragAimLayer`, it keeps the drag apart from the table, which is drawn again under a finger that is still down:
 * each draw ends by asking the layer to put its own objects back (`render`). A move only moves them, once a frame.
 */

import type Phaser from "phaser";
import type { InstanceId } from "@mc/engine";
import { signal, surface } from "../../tokens.js";
import { HeldPointer } from "../../ui/held-pointer.js";
import { aimLabelPlace } from "../../view/drag-aim.js";
import { heldCardRect, outOfHand, pulledClear, type HandPull, type PullWords } from "../../view/hand-drag.js";
import { rectContains } from "../../view/card-hover.js";
import type { Rect } from "../../view/layout.js";
import type { Point } from "../../view/side-panel-layout.js";
import {
  aimLabelWidth,
  buildAimLabel,
  CANCEL_MS,
  DEPTH,
  DIM_MS,
  paintLitTable,
  targetUnder,
  type AimTable,
  type LitCard,
} from "./drag-table.js";

/** How long the card takes from its place in the hand to the pointer. */
const LIFT_MS = 110;
/** What shows of the card in the hand while its likeness is held. */
const LEFT_BEHIND = 0.25;

export interface PullTable extends AimTable {
  /** The hand's own zone, where letting go puts the card back; null when no hand is drawn. */
  hand(): Rect | null;
  /** Where letting go plays the card: the table itself, not the bar over it nor outside the window; null while it is covered. */
  drops(): Rect | null;
  /** The card's place in the hand, upright; null when it is not there. */
  slotOf(id: InstanceId): Rect | null;
  /** Dims the card's own picture in the hand. */
  dimSlot(id: InstanceId, alpha: number): void;
  /** Draws the card's face, its top left at 0, 0. */
  face(id: InstanceId, size: Rect): readonly Phaser.GameObjects.GameObject[];
}

interface Live {
  pull: HandPull;
  readonly held: HeldPointer;
  readonly from: Point;
  readonly startedAt: number;
}

export interface PullDrop {
  readonly source: InstanceId;
  /** The card it was dropped on, when that is one it asks for. */
  readonly target: InstanceId | null;
}

const easeOut = (at: number): number => 1 - (1 - at) ** 3;
const between = (from: Rect, to: Rect, at: number): Rect => ({
  x: from.x + (to.x - from.x) * at,
  y: from.y + (to.y - from.y) * at,
  width: from.width + (to.width - from.width) * at,
  height: from.height + (to.height - from.height) * at,
});

export class HandDragLayer {
  readonly #scene: Phaser.Scene;
  readonly #table: PullTable;
  readonly #onLost: () => void;
  #live: Live | null = null;
  #over: InstanceId | null = null;
  #out = false;
  /** Let go: on its way back to its place in the hand since `at`, or lying where it was dropped until that is known. */
  #back: { readonly source: InstanceId; readonly from: Rect; readonly at: number | null } | null = null;
  #dim: Phaser.GameObjects.Container | null = null;
  #card: { readonly box: Phaser.GameObjects.Container; readonly size: Rect } | null = null;
  #label: ReturnType<typeof buildAimLabel> | null = null;
  /** Its place in the hand as last dimmed: a hand scrolled meanwhile takes the place along. */
  #dimmed: Rect | null = null;
  /** Where the card is drawn now. */
  #at: Rect | null = null;

  constructor(scene: Phaser.Scene, table: PullTable, onLost: () => void) {
    this.#scene = scene;
    this.#table = table;
    this.#onLost = onLost;
  }

  get live(): boolean {
    return this.#live !== null;
  }

  get source(): InstanceId | null {
    return this.#live?.pull.source ?? null;
  }

  isFollowing(pointer: Phaser.Input.Pointer): boolean {
    return this.#live?.held.pointer === pointer;
  }

  begin(pull: HandPull, pointer: Phaser.Input.Pointer): void {
    this.destroy();
    this.#live = {
      pull,
      held: new HeldPointer(pointer, this.#onLost),
      from: { x: pointer.downX, y: pointer.downY },
      startedAt: this.#scene.time.now,
    };
    this.render();
  }

  /** The table changed under the drag: what letting go would do now. */
  refresh(pull: HandPull): void {
    if (this.#live) this.#live.pull = pull;
  }

  /**
   * Lets go: the play, when the card is out over the table and can be played. The card then lies where it was dropped
   * until the play takes it or `goBack` is called. Any other release puts it back in the hand.
   */
  drop(): PullDrop | null {
    const live = this.#live;
    if (!live) return null;
    this.#look(live);
    const words = this.#words(live);
    const drop = words?.allowed ? { source: live.pull.source, target: this.#over } : null;
    this.cancel();
    if (drop && this.#at) {
      this.#back = { source: drop.source, from: this.#at, at: null };
      this.render();
    }
    return drop;
  }

  /** The card lying where it was dropped, its play not yet answered. */
  get dropped(): { readonly source: InstanceId; readonly at: Rect } | null {
    return this.#back?.at === null ? { source: this.#back.source, at: this.#back.from } : null;
  }

  /** What was dropped is not played, or not yet: it goes back to the hand. */
  goBack(): void {
    if (this.#back?.at !== null) return;
    if (this.#table.reduced()) this.destroy();
    else this.#back = { ...this.#back, at: this.#scene.time.now };
  }

  cancel(): void {
    const live = this.#live;
    if (!live) return;
    live.held.release();
    this.#live = null;
    this.#over = null;
    this.#out = false;
    if (this.#at && !this.#table.reduced())
      this.#back = { source: live.pull.source, from: this.#at, at: this.#scene.time.now };
    else this.#table.dimSlot(live.pull.source, 1);
    this.render();
  }

  /** Nothing of it is left. */
  destroy(): void {
    const source = this.#source();
    this.#live?.held.release();
    this.#live = null;
    this.#back = null;
    this.#over = null;
    this.#out = false;
    this.#at = null;
    if (source !== undefined) this.#table.dimSlot(source, 1);
    this.#clear();
  }

  /** What the layer shows, for the browser tests. */
  debug(): object | null {
    const live = this.#live;
    if (!live) return null;
    return {
      source: live.pull.source,
      over: this.#over,
      words: this.#words(live),
      targets: [...live.pull.targets].map(([id, { allowed }]) => ({ id, allowed })),
      card: this.#at,
    };
  }

  /** Puts the layer's objects up over a table just drawn (which cleared them). */
  render(): void {
    this.#clear();
    const source = this.#source();
    const slot = source === undefined ? null : this.#table.slotOf(source);
    if (source === undefined || !slot) {
      this.#back = null;
      return;
    }
    if (this.#live) this.#look(this.#live);
    const size: Rect = { x: 0, y: 0, width: slot.width, height: slot.height };
    const box = this.#scene.add.container(0, 0, [...this.#table.face(source, size)]).setDepth(DEPTH + 1);
    this.#card = { box, size };
    this.#dimSlot(source, slot);
    this.#say();
    this.#place();
  }

  /** Once a frame. */
  tick(): void {
    const live = this.#live;
    if (live?.held.lost) return this.#onLost();
    if (live) {
      const [over, out] = [this.#over, this.#out];
      this.#look(live);
      if (over !== this.#over || out !== this.#out) this.#say();
      this.#place();
    } else if (this.#back) {
      const { at } = this.#back;
      if (at !== null && this.#scene.time.now >= at + CANCEL_MS) this.destroy();
      else this.#place();
    }
  }

  #clear(): void {
    this.#dim?.destroy();
    this.#card?.box.destroy();
    this.#label?.box.destroy();
    this.#dim = null;
    this.#card = null;
    this.#label = null;
  }

  /** Reads what is under the pointer. */
  #look(live: Live): void {
    const at = live.held.pointer;
    const hand = this.#table.hand();
    const { targets, source } = live.pull;
    this.#over =
      targets.size === 0 || !hand || rectContains(hand, at.x, at.y) || !pulledClear(live.from, at)
        ? null
        : targetUnder(this.#table, at, this.#table.standIns(targets), source);
    this.#out = this.#over !== null || (hand !== null && outOfHand(live.from, at, hand, this.#table.drops()));
  }

  /** What letting go now would do; null over the hand, where it does nothing. */
  #words(live: Live): PullWords | null {
    if (this.#over !== null) return live.pull.targets.get(this.#over) ?? null;
    return this.#out ? live.pull.words : null;
  }

  /** The words by the card and the cards lit under it, for where the pointer has come to. */
  #say(): void {
    this.#dim?.destroy();
    this.#label?.box.destroy();
    this.#dim = null;
    this.#label = null;
    const live = this.#live;
    if (!live) return;
    this.#drawDim(live.pull);
    // One that cannot be played says so from the start.
    const words = this.#words(live) ?? (live.pull.words.allowed ? null : live.pull.words);
    if (!words) return;
    const most = aimLabelWidth(this.#table.labels().view);
    this.#label = buildAimLabel(this.#scene, words.title, words.lines, words.allowed ? "play" : null, most);
    this.#label.box.setDepth(DEPTH + 2);
  }

  /** Lights the cards it can go on, when any is in sight. */
  #drawDim(pull: HandPull): void {
    const lit: LitCard[] = [];
    for (const [id, words] of pull.targets) {
      const rect = words.allowed ? this.#table.rectOf(id) : null;
      if (!rect) continue;
      const over = id === this.#over;
      const shape = this.#table.shapeOf(id);
      const color = over ? signal.caution.hex : signal.cost.hex;
      lit.push({ rect, color, wide: over ? 7 : 5, ...(shape ? { shape } : {}) });
    }
    if (lit.length === 0) return;
    const hand = this.#table.hand();
    if (hand) lit.unshift({ rect: hand, color: surface.ink.hex, wide: 0 });
    const g = this.#scene.add.graphics();
    paintLitTable(g, this.#table.view(), lit);
    this.#dim = this.#scene.add.container(0, 0, [g]).setDepth(DEPTH);
  }

  /** Moves the card and its words to where they stand this frame. */
  #place(): void {
    const card = this.#card;
    const slot = this.#slot();
    if (!card || !slot) return;
    if (slot.x !== this.#dimmed?.x || slot.y !== this.#dimmed.y) this.#dimSlot(this.#source()!, slot);
    const { now } = this.#scene.time;
    const live = this.#live;
    const still = this.#table.reduced();
    let alpha = 1;
    if (live) {
      const { pointer } = live.held;
      const goal = heldCardRect(pointer, slot, this.#table.view(), pointer.wasTouch, this.#over !== null);
      const lifted = still ? 1 : Math.min(1, (now - live.startedAt) / LIFT_MS);
      this.#at = between(slot, goal, easeOut(lifted));
      this.#dim?.setAlpha(still ? 1 : Math.min(1, (now - live.startedAt) / DIM_MS));
      if (!live.pull.words.allowed) alpha = 0.75;
    } else if (this.#back) {
      const home = this.#back.at === null ? 0 : Math.min(1, (now - this.#back.at) / CANCEL_MS);
      this.#at = between(this.#back.from, slot, easeOut(home));
    }
    const at = this.#at!;
    card.box
      .setPosition(at.x, at.y)
      .setScale(at.width / card.size.width)
      .setAlpha(alpha);
    if (!this.#label) return;
    const over = this.#over === null ? null : this.#table.rectOf(this.#over);
    const place = aimLabelPlace(over ?? at, this.#label, this.#table.labels());
    this.#label.box.setPosition(place.x, place.y);
  }

  #dimSlot(source: InstanceId, slot: Rect): void {
    this.#dimmed = slot;
    this.#table.dimSlot(source, LEFT_BEHIND);
  }

  #source(): InstanceId | undefined {
    return this.#live?.pull.source ?? this.#back?.source;
  }

  #slot(): Rect | null {
    const source = this.#source();
    return source === undefined ? null : this.#table.slotOf(source);
  }
}
