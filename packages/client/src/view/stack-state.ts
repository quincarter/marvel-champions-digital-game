/**
 * Which card is in front of each stack of a loose-cards table, and which stack is opened out. The scene keeps one across draws and forgets it when the
 * table closes; nothing of it is in the game.
 */

import type { LayoutOptions } from "./layout.js";
import type { InstanceId } from "@mc/engine";
import type { PlayGroup } from "./play-sheet.js";
import { StackSlides } from "./stack-slide.js";
import type { ExtraGroup } from "./villain-extras.js";

/** A group with a name of its own: it lies together and folds into one stack. */
export type NamedGroup = "schemes" | "enemies" | PlayGroup | ExtraGroup;
/** Or what is attached to one minion, by the minion's instance id. */
export type StackGroup = NamedGroup | `on:${string}`;

/** The minion a group is attached to, or null for any other group. */
export const hostOfGroup = (group: StackGroup | null): string | null =>
  group?.startsWith("on:") ? group.slice(3) : null;

export class StackState {
  /** The slides of the closed stacks' front cards. */
  readonly slides = new StackSlides();
  readonly #fronts = new Map<StackGroup, { readonly id: InstanceId; readonly index: number }>();
  readonly #focused = new Map<StackGroup, InstanceId | null>();
  /** The one group out, and whether a question fanned it out rather than the player. */
  #open: { readonly group: StackGroup; readonly asked: boolean } | null = null;
  /** The cards a question was last asked about: it fans a group out once, and the player may fold it again. */
  #question: string | null = null;
  #seat: string | null = null;
  /** As last drawn: which group each card lies in, and whether that lay folded. */
  #drawn = new Map<string, { readonly group: StackGroup; readonly folded: boolean }>();
  #version = 0;
  #answered: string | null = null;
  #asked: readonly string[] = [];
  readonly #redraw: () => void;
  readonly #turned: (open: boolean) => void;

  /** `turned` hears a group open or close, for its sound. */
  constructor(redraw: () => void, turned: (open: boolean) => void = () => {}) {
    this.#redraw = redraw;
    this.#turned = turned;
  }

  /** The table is about to be drawn. */
  drawing(): void {
    this.slides.nextDraw();
  }

  /** The one group opened out. */
  get opened(): StackGroup | null {
    return this.#open?.group ?? null;
  }

  /** Counts every change a card may move for: a group opened or closed, or another card in front. */
  get version(): number {
    return this.#version;
  }

  /** Opens `group` out, any other one closing, or closes it when it is the one open. */
  toggle(group: StackGroup): void {
    if (this.#open?.group === group) return void this.close();
    this.#set({ group, asked: false });
    this.#turned(true);
    this.#redraw();
  }

  /** False with nothing open. */
  close(): boolean {
    if (this.#open === null) return false;
    this.#set(null);
    this.#turned(false);
    this.#redraw();
    return true;
  }

  /** Folds what is out without a redraw or a sound: the table being drawn has no room for it, or no such group. */
  fold(): void {
    if (this.#open) this.#set(null);
  }

  #set(open: { readonly group: StackGroup; readonly asked: boolean } | null): void {
    this.#open = open;
    this.#version++;
  }

  /** A group as it is drawn: `folded` where its cards do not all lie whole. */
  lies(group: StackGroup, ids: readonly string[], folded: boolean): void {
    for (const id of ids) this.#drawn.set(id, { group, folded });
  }

  /**
   * Before a table is laid out: whose side it shows, and the cards the game asks to choose among, or null. A folded
   * group with some of them fans out, and folds again once the question is over. What one player opened stays theirs.
   */
  asks(ids: readonly string[] | null, seat: string): void {
    const drawn = this.#drawn;
    this.#drawn = new Map();
    if (seat !== this.#seat) {
      if (this.#seat !== null) this.fold();
      this.#seat = seat;
      this.#question = null;
    }
    this.#asked = ids ?? [];
    const question = ids && ids.length > 0 ? ids.join() : null;
    // The next question, even the same cards again, brings its card forward anew.
    if (question === null) this.#answered = null;
    if (question === this.#question) return;
    this.#question = question;
    const wanted = new Map<StackGroup, number>();
    for (const id of ids ?? []) {
      const at = drawn.get(id);
      if (at && (at.folded || at.group === this.opened)) wanted.set(at.group, (wanted.get(at.group) ?? 0) + 1);
    }
    const [most] = [...wanted].sort(([, a], [, b]) => b - a);
    if (!most) {
      if (!this.#open?.asked) return;
      this.fold();
      this.#turned(false);
    } else if (most[0] !== this.opened) {
      this.#set({ group: most[0], asked: true });
      this.#turned(true);
    }
  }

  /**
   * The place in `ids` of the card in front. A card the keyboard or pad has just come to (`focused`) comes forward;
   * where the one in front has left the table, whichever took its place does.
   */
  frontOf(group: StackGroup, ids: readonly InstanceId[], focused: InstanceId | null): number {
    const cameTo = focused !== (this.#focused.get(group) ?? null) ? focused : null;
    this.#focused.set(group, focused);
    const known = this.#fronts.get(group);
    const wanted = ids.indexOf(cameTo ?? known?.id ?? ids[0]!);
    const index = wanted >= 0 ? wanted : Math.max(0, Math.min(ids.length - 1, known?.index ?? 0));
    if (cameTo !== null && known && known.id !== ids[index]) this.#version++;
    this.#fronts.set(group, { id: ids[index]!, index });
    return index;
  }

  /** The cards the game asks to choose among, as last told; none with no question up. */
  get asked(): readonly string[] {
    return this.#asked;
  }

  /** Before a group is laid out: `id` comes to its front, once for each `question`, so the player can turn it after. */
  answersAt(group: StackGroup, id: InstanceId, question: string): void {
    if (this.#answered === question) return;
    this.#answered = question;
    if (this.#fronts.get(group)?.id === id) return;
    this.#fronts.set(group, { id, index: 0 });
    this.#version++;
  }

  bring(group: StackGroup, id: InstanceId, index: number): void {
    if (this.#fronts.get(group)?.id === id) return;
    this.#fronts.set(group, { id, index });
    this.#version++;
    this.#redraw();
  }

  reset(): void {
    this.#open = null;
    this.#question = null;
    this.#answered = null;
    this.#asked = [];
    this.#seat = null;
    this.#drawn.clear();
    this.#fronts.clear();
    this.#focused.clear();
    this.slides.reset();
  }
}

/** Whether a table may fan a group out: a villain phase along its foot or grown over it leaves no room. */
export const roomToOpen = ({ villainFoot, villainBand }: LayoutOptions): boolean =>
  (villainFoot ?? 0) === 0 && !villainBand?.tall;

/** Which of the villain's places `group` needs; null for one of the player's, whose row has its own room. */
export function villainPlaceOf(group: StackGroup | null | undefined): "schemes" | "enemies" | "attached" | null {
  if (group === "schemes" || group === "attached") return group;
  return group === "enemies" || hostOfGroup(group ?? null) !== null ? "enemies" : null;
}
