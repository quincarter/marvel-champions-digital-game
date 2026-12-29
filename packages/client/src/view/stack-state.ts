/**
 * Which card is in front of each stack of a loose-cards table, and which stack is opened out. The scene keeps one across draws and forgets it when the
 * table closes; nothing of it is in the game.
 */

import type { BoardLayout, LayoutOptions } from "./layout.js";
import type { InstanceId } from "@mc/engine";
import type { PlayGroup } from "./play-sheet.js";
import type { ExtraGroup } from "./villain-extras.js";

/** A group with a name of its own: it lies together and folds into one stack. */
export type NamedGroup = "schemes" | "enemies" | PlayGroup | ExtraGroup;
/** Or what is attached to one minion, by the minion's instance id. */
export type StackGroup = NamedGroup | `on:${string}`;

/** Whose card in front is kept: a group's, or the one stack both of the villain's groups share. */
export type FrontKey = StackGroup | "villain";

/** The minion a group is attached to, or null for any other group. */
export const hostOfGroup = (group: StackGroup | null): string | null =>
  group?.startsWith("on:") ? group.slice(3) : null;

export class StackState {
  readonly #fronts = new Map<FrontKey, { readonly id: InstanceId; readonly index: number }>();
  readonly #focused = new Map<FrontKey, InstanceId | null>();
  /** The one group out, and whether a question fanned it out rather than the player. */
  #open: { readonly group: StackGroup; readonly asked: boolean } | null = null;
  /** The cards a question was last asked about: it fans a group out once, and the player may fold it again. */
  #question: string | null = null;
  #seat: string | null = null;
  /** As last drawn: which group each card lies in, and whether that lay folded. */
  #drawn = new Map<string, { readonly group: StackGroup; readonly folded: boolean; readonly hidden: boolean }>();
  #version = 0;
  /** The question each group last brought a card forward for. */
  readonly #answered = new Map<FrontKey, string>();
  /** As last drawn: the groups the table may fan out. */
  #openable = new Set<StackGroup>();
  #asked: readonly string[] = [];
  readonly #redraw: () => void;
  readonly #turned: (open: boolean) => void;

  /** `turned` hears a group open or close, for its sound. */
  constructor(redraw: () => void, turned: (open: boolean) => void = () => {}) {
    this.#redraw = redraw;
    this.#turned = turned;
  }

  /** The one group opened out. */
  get opened(): StackGroup | null {
    return this.#open?.group ?? null;
  }

  /** Counts every change a card may move for: a group opened or closed, another card in front, a table laid out anew. */
  get version(): number {
    return this.#version;
  }

  /** The table is about to be drawn with its cards elsewhere, the groups as they were. */
  shift(): void {
    this.#version++;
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

  /** As a group is drawn: whether the table may fan it out. A question opens no group that has not said so. */
  mayOpen(group: StackGroup, may: boolean): void {
    if (may) this.#openable.add(group);
    else this.#openable.delete(group);
  }

  /** A group as it is drawn: `folded` where its cards do not all lie whole, `hidden` where only its heading shows. */
  lies(group: StackGroup, ids: readonly string[], folded: boolean, hidden = false): void {
    for (const id of ids) this.#drawn.set(id, { group, folded, hidden });
  }

  /**
   * Before a table is laid out: whose side it shows, and the cards the game asks to choose among, or null. A folded
   * group holding all of those that lie in groups fans out, and folds again once the question is over. Cards in more
   * than one group light where they lie. What one player opened stays theirs, unless it hides one of them.
   */
  asks(ids: readonly string[] | null, seat: string): void {
    const drawn = this.#drawn;
    this.#drawn = new Map();
    const openable = this.#openable;
    this.#openable = new Set();
    const turned = seat !== this.#seat;
    if (turned) {
      if (this.#seat !== null) this.fold();
      this.#seat = seat;
      this.#question = null;
    }
    this.#asked = ids ?? [];
    const question = ids && ids.length > 0 ? ids.join() : null;
    // The next question, even the same cards again, brings its card forward anew.
    if (question === null) this.#answered.clear();
    if (question === this.#question) return;
    // No table of this seat's has been drawn yet (a game taken up again, a turn handed over): the question waits
    // for the one about to be.
    if (turned) return void this.#redraw();
    this.#question = question;
    const found = (ids ?? []).flatMap((id) => drawn.get(id) ?? []);
    const groups = new Set(found.map((at) => at.group));
    const hidden = found.some((at) => at.hidden);
    const only = groups.size === 1 && !hidden ? found[0]! : null;
    if (only && (only.group === this.opened || (found.some((at) => at.folded) && openable.has(only.group)))) {
      if (only.group === this.opened) return;
      this.#set({ group: only.group, asked: true });
      this.#turned(true);
    } else if (this.#open && (this.#open.asked || hidden)) {
      this.fold();
      this.#turned(false);
    }
  }

  /**
   * The place in `ids` of the card in front. A card the keyboard or pad has just come to (`focused`) comes forward;
   * where the one in front has left the table, whichever took its place does.
   */
  frontOf(group: FrontKey, ids: readonly InstanceId[], focused: InstanceId | null): number {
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
  answersAt(group: FrontKey, id: InstanceId, question: string): void {
    if (this.#answered.get(group) === question) return;
    this.#answered.set(group, question);
    if (this.#fronts.get(group)?.id === id) return;
    this.#fronts.set(group, { id, index: 0 });
    this.#version++;
  }

  /** `id` is in front of `group` the next time that lies as a stack or a fan. */
  keepsFront(group: FrontKey, id: InstanceId, index: number): void {
    this.#fronts.set(group, { id, index });
  }

  /**
   * Before a group is laid out: where the cards asked about lie on one of its cards and none of them is one of its own,
   * the card holding them comes to the front.
   */
  holderAnswers(
    group: FrontKey,
    holders: readonly { readonly id: InstanceId; readonly holds: readonly string[] }[],
  ): void {
    const asked = this.#asked;
    if (holders.some((each) => asked.includes(each.id))) return;
    const holder = holders.find((each) => each.holds.some((id) => asked.includes(id)));
    if (holder) this.answersAt(group, holder.id, asked.join());
  }

  bring(group: FrontKey, id: InstanceId, index: number): void {
    if (this.#fronts.get(group)?.id === id) return;
    this.#fronts.set(group, { id, index });
    this.#version++;
    this.#redraw();
  }

  reset(): void {
    this.#open = null;
    this.#question = null;
    this.#answered.clear();
    this.#openable.clear();
    this.#asked = [];
    this.#seat = null;
    this.#drawn.clear();
    this.#fronts.clear();
    this.#focused.clear();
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

/** Whether this table fans `group` out: it has the room, and opening it shows more than it does where it lies. */
export function fansOut(cardGroups: BoardLayout["cardGroups"], group: StackGroup): boolean {
  // A minion's own attachments open beside it either way: a question about one is answered there.
  const place = hostOfGroup(group) === null ? villainPlaceOf(group) : null;
  return cardGroups?.opens === true && !(place && cardGroups.stays?.includes(place));
}

/** A press on `group`'s heading, by a finger, a key or the pad: it fans out or folds, else its `sheet` opens. */
export function pressHeading(
  cardGroups: BoardLayout["cardGroups"],
  stacks: { toggle(group: StackGroup): void },
  group: StackGroup,
  sheet: () => void,
): void {
  if (fansOut(cardGroups, group)) stacks.toggle(group);
  else sheet();
}
