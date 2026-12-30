/**
 * Picking a target on the table itself, for a layout with a prompt box (`BoardLayout.prompt`): whether the table can
 * show the whole choice, what the box says, and which parts of a barred card go dark. Pure; every outcome, reason and
 * number comes from the targeting panel's own view model (`view/targeting-panel.ts`), which asks the engine.
 */

import type { InstanceId } from "@mc/engine";
import { statusWord } from "./choice-tile-notes.js";
import type { InputMode } from "./input-mode.js";
import type { Rect } from "./layout.js";
import { SIDE_CLEAR, type Point } from "./side-panel-layout.js";
import type { TargetingPanel } from "./targeting-panel.js";

export interface TableTargetingQuestion {
  readonly hasPromptBox: boolean;
  /** The open mode (`Selection.kind`): only an ordinary target pick is answered on the table. */
  readonly kind: string;
  readonly inputMode: InputMode | null;
  /** Every target's outcome is on show from the start, on its card or in the box. */
  readonly outcomesShown?: boolean;
  readonly targets: readonly InstanceId[];
  /** A press on the card as drawn now answers the question. */
  readonly pressableOnTable: (id: InstanceId) => boolean;
  /** The card is in a row that scrolls, so it can be brought into view. */
  readonly inScrollingRow: (id: InstanceId) => boolean;
}

/**
 * Whether the targets are picked on the table rather than on the targeting panel. A finger has no hover, so its first
 * press would pick with no outcome seen: touch keeps the panel unless the table shows every outcome up front, as the
 * panel does. So does a choice with any legal target the table cannot show (not drawn, or folded into a "+N" that only opens the pile).
 */
export function picksOnTable(question: TableTargetingQuestion): boolean {
  const { targets } = question;
  if (!question.hasPromptBox || question.kind !== "targeting") return false;
  if (question.inputMode === "touch" && question.outcomesShown !== true) return false;
  return targets.length > 0 && targets.every((id) => question.pressableOnTable(id) || question.inScrollingRow(id));
}

export interface TableTargetWords {
  readonly title: string;
  /** Always said whole: the question, then what the card pointed at or focused would do, or why it cannot be chosen. */
  readonly lines: readonly string[];
  /** Why the other cards cannot be chosen: the lines that may be cut to what fits. */
  readonly whyNot: readonly string[];
}

/**
 * What the box says: the source's line as its title, the question, the target or barred card pointed at or focused with
 * its warning, and why the other cards cannot be chosen, which the panel shows all along too.
 */
export function tableTargetWords(panel: TargetingPanel, question: string, active: InstanceId | null): TableTargetWords {
  const option = panel.options.find((candidate) => candidate.instanceId === active);
  const refusal = option ? undefined : panel.refusals?.find((entry) => entry.instanceId === active);
  const lines = question === "" ? [] : [question];
  if (option) {
    const statuses = option.statuses?.map((pip) => statusWord(pip)).join(", ");
    const name = statuses ? `${option.name} (${statuses})` : option.name;
    lines.push(option.lines.length > 0 ? `${name}: ${option.lines.join(" ")}` : name);
    if (option.warning) lines.push(`! ${option.warning}`);
  } else if (refusal && !question.includes(refusal.label)) {
    // A decision's question says why an enemy is missing already, and its reasons are whole sentences with the name.
    lines.push(refusal.label.includes(refusal.name) ? refusal.label : `${refusal.name} — ${refusal.label}`);
  }
  const whyNot = panel.excluded
    // The card pointed at has said its reason already.
    .filter((group) => !(refusal && group.label === refusal.label && group.names.length === 1))
    .map((group) => `${group.names.join(", ")} — ${group.label}`);
  return { title: panel.source.label, lines, whyNot };
}

/** Each target's outcome on a table with no pointer to ask it with: `tags` lie on the cards, `lines` go in the box. */
export interface TargetOutcomes {
  /** The number drawn as a burst over the card's words; its tag may be empty, where the number says it all. */
  readonly bursts: ReadonlyMap<InstanceId, number>;
  readonly tags: ReadonlyMap<InstanceId, string>;
  readonly lines: readonly string[];
  /** Nothing up front tells these from another of their name: the box says each one's own once it is pointed at. */
  readonly readFirst: ReadonlySet<InstanceId>;
}

/**
 * Puts each target's outcome on its own card where `fits` says it can be read there, else in the box by its name, once
 * for all it is the same for. A card that does not show all of its own state (`saysAll`) has that said in the box too.
 * Null when the box could not tell two targets apart: they share a name and not an outcome. With `readFirst` those are
 * read one at a time instead. `held`: the question is on the table already and stays there, so the box gives each of
 * that name's outcomes, beside what the cards show.
 */
export function targetOutcomes(
  panel: TargetingPanel,
  fits: (id: InstanceId, text: string, burst?: number) => boolean,
  saysAll: (id: InstanceId) => boolean = () => true,
  /** `numbersFirst`: a number with no room for the words beside it leaves those to the box; else the words win. */
  {
    numbersFirst = true,
    held = false,
    readFirst = false,
  }: { readonly numbersFirst?: boolean; readonly held?: boolean; readonly readFirst?: boolean } = {},
): TargetOutcomes | null {
  const tags = new Map<InstanceId, string>();
  const bursts = new Map<InstanceId, number>();
  const boxed = new Map<string, Set<string>>();
  const box = (name: string, words: readonly string[]) =>
    boxed.set(name, (boxed.get(name) ?? new Set<string>()).add(words.join(" ")));
  const said = panel.options.map((option) => {
    const all = saysAll(option.instanceId);
    const warning = option.warning ? [`! ${option.warning}`] : [];
    const statuses = all ? [] : (option.statuses ?? []).map(statusWord);
    const words = [...statuses, ...(all ? (option.outcome ?? option.lines) : option.lines), ...warning];
    const beside = option.burstSaysAll ? warning : words;
    return { id: option.instanceId, name: option.name, words, burst: option.burst, beside };
  });
  for (const { id, name, words, burst, beside } of said) {
    if (burst !== undefined && saysAll(id) && fits(id, beside.join("\n"), burst)) {
      bursts.set(id, burst);
      tags.set(id, beside.join("\n"));
    } else if (numbersFirst && burst !== undefined && saysAll(id) && fits(id, "", burst)) {
      bursts.set(id, burst);
      tags.set(id, "");
      box(name, words);
    } else if (words.length > 0 && saysAll(id) && fits(id, words.join("\n"))) tags.set(id, words.join("\n"));
    else if (words.length > 0) box(name, words);
  }
  // A line in the box speaks for every target of its name.
  const mixed = new Set(
    said.flatMap(({ name, words }) =>
      [...(boxed.get(name) ?? [])].some((text) => text !== words.join(" ")) ? [name] : [],
    ),
  );
  if (mixed.size > 0 && !held && !readFirst) return null;
  // Every one of the name, bar those whose own card says it all: the box no longer has a line for it.
  const unread = readFirst
    ? said.filter(
        ({ id, name, beside }) => mixed.has(name) && !tags.get(id) && !(bursts.has(id) && beside.length === 0),
      )
    : [];
  if (readFirst) for (const name of mixed) boxed.delete(name);
  const named = new Map<string, string[]>();
  for (const [name, texts] of boxed) for (const text of texts) named.set(text, [...(named.get(text) ?? []), name]);
  return {
    tags,
    bursts,
    lines: [...named].map(([text, names]) => `${names.join(", ")}: ${text}`),
    readFirst: new Set(unread.map(({ id }) => id)),
  };
}

/** The most of `whyNot` that `fits` under the box's other words, with "…" for what was cut where that fits too. */
export function cutToFit(whyNot: readonly string[], fits: (kept: readonly string[]) => boolean): readonly string[] {
  if (fits(whyNot)) return whyNot;
  for (let count = whyNot.length - 1; count >= 0; count -= 1) {
    const kept = [...whyNot.slice(0, count), "…"];
    if (fits(kept)) return kept;
  }
  return [];
}

/** Whether `box` lies over at least half of `rect`, where a press would land on the box. */
export function mostlyUnder(rect: Rect, box: Rect): boolean {
  const across = Math.min(rect.x + rect.width, box.x + box.width) - Math.max(rect.x, box.x);
  const down = Math.min(rect.y + rect.height, box.y + box.height) - Math.max(rect.y, box.y);
  return across > 0 && down > 0 && across * down * 2 >= rect.width * rect.height;
}

/**
 * A side of the table with its words stood clear above `box`, where the box lies under them. They are lifted whole and
 * keep their size (`sideSizes` shrinks them where the side is too short), and the picture behind them stays as it is.
 */
export function sideAbove<Side extends { readonly info: Rect; readonly lifted?: Rect }>(side: Side, box: Rect): Side {
  const { info } = side;
  const foot = box.y - SIDE_CLEAR;
  const beside = info.x >= box.x + box.width || box.x >= info.x + info.width;
  if (beside || info.y + info.height <= foot) return side;
  return { ...side, lifted: { ...info, y: foot - info.height } };
}

/** `area` less every hole, as rects that do not overlap. */
export function dimRects(area: Rect, holes: readonly Rect[]): readonly Rect[] {
  let left: Rect[] = [area];
  for (const hole of holes) {
    left = left.flatMap((rect) => {
      const x0 = Math.max(rect.x, hole.x);
      const x1 = Math.min(rect.x + rect.width, hole.x + hole.width);
      const y0 = Math.max(rect.y, hole.y);
      const y1 = Math.min(rect.y + rect.height, hole.y + hole.height);
      if (x1 <= x0 || y1 <= y0) return [rect];
      return [
        { x: rect.x, y: rect.y, width: rect.width, height: y0 - rect.y },
        { x: rect.x, y: y1, width: rect.width, height: rect.y + rect.height - y1 },
        { x: rect.x, y: y0, width: x0 - rect.x, height: y1 - y0 },
        { x: x1, y: y0, width: rect.x + rect.width - x1, height: y1 - y0 },
      ].filter((part) => part.width > 0 && part.height > 0);
    });
  }
  return left;
}

/** The part of a convex `shape` inside `rect`; empty where they do not meet. */
export function cutShape(shape: readonly Point[], rect: Rect): readonly Point[] {
  const cut = (points: readonly Point[], axis: "x" | "y", at: number, keep: 1 | -1): Point[] =>
    points.flatMap((point, index) => {
      const next = points[(index + 1) % points.length]!;
      const inside = (point[axis] - at) * keep >= 0;
      const crosses = inside !== (next[axis] - at) * keep >= 0;
      const part = crosses ? (at - point[axis]) / (next[axis] - point[axis]) : 0;
      const met = { x: point.x + (next.x - point.x) * part, y: point.y + (next.y - point.y) * part };
      return [...(inside ? [point] : []), ...(crosses ? [met] : [])];
    });
  const across = cut(cut(shape, "x", rect.x, 1), "x", rect.x + rect.width, -1);
  const kept = cut(cut(across, "y", rect.y, 1), "y", rect.y + rect.height, -1);
  return kept.length > 2 ? kept : [];
}

/** A card, or a whole `side` of the table within `area`, that goes dark. */
export interface BarredArea {
  readonly area: Rect;
  readonly side?: readonly Point[] | undefined;
}

/** What to darken of `barred`, less every hole, as shapes that do not overlap: a card on a side goes dark once. */
export function barredParts(barred: readonly BarredArea[], holes: readonly Rect[]): readonly (readonly Point[])[] {
  // The cards first, so a side leaves them out exactly: its own shape is no rect to leave out of another.
  const cards = barred.filter(({ side }) => !side).map(({ area }) => area);
  const parts = cards.flatMap((card, index) => dimRects(card, [...holes, ...cards.slice(0, index)]));
  const sides = barred.flatMap(({ area, side }) =>
    side ? dimRects(area, [...holes, ...cards]).map((part) => cutShape(side, part)) : [],
  );
  const corners = ({ x, y, width, height }: Rect): readonly Point[] => [
    { x, y },
    { x: x + width, y },
    { x: x + width, y: y + height },
    { x, y: y + height },
  ];
  return [...parts.map(corners), ...sides.filter((points) => points.length > 0)];
}

/** The card under a point: the smallest one, so an attachment's strip wins over the card it lies on. */
export function cardUnder(
  point: { readonly x: number; readonly y: number },
  cards: readonly (readonly [InstanceId, Rect])[],
): InstanceId | null {
  let found: InstanceId | null = null;
  let smallest = Infinity;
  for (const [id, rect] of cards) {
    const inside =
      point.x >= rect.x && point.x < rect.x + rect.width && point.y >= rect.y && point.y < rect.y + rect.height;
    const size = rect.width * rect.height;
    if (inside && size < smallest) {
      found = id;
      smallest = size;
    }
  }
  return found;
}

/**
 * `rect` cut off at the top of `box` where the box lies over its foot, so a ring does not run across the box; null for
 * a card wholly under it, which gets none.
 */
export function aboveBox(rect: Rect, box: Rect | null): Rect | null {
  if (!box || rect.x >= box.x + box.width || box.x >= rect.x + rect.width) return rect;
  if (rect.y >= box.y + box.height || rect.y + rect.height <= box.y) return rect;
  if (rect.y >= box.y) return rect.y + rect.height <= box.y + box.height ? null : rect;
  return { ...rect, height: box.y - rect.y };
}
