/**
 * A target picked on the table itself (`view/table-targeting.ts`): a card barred from being one goes dark, the
 * target pointed at or focused shows its outcome on the card, and the layout's prompt box asks, says what would happen
 * and holds Cancel. The rest of the table keeps its color; the hand is set back (`ctx.handAside`). The legal targets'
 * rings are the board's own (`BoardScene#drawTargetRings`), which also calls `place` here, so what lies on the cards
 * follows a row that scrolls.
 */

import { inputDevice } from "../../platform/input-device.js";
import type Phaser from "phaser";
import type { InstanceId } from "@mc/engine";
import { aimLabelPlace, aimWordsOf, type LabelRoom } from "../../view/drag-aim.js";
import type { PowerKind } from "../../view/attacker-choice.js";
import { accent, signal, surface, typeRole } from "../../tokens.js";
import { textStyle } from "../../ui/theme.js";
import { t } from "../../i18n/translate.js";
import type { PromptRect, Rect } from "../../view/layout.js";
import { spreadHeld } from "../../view/prompt-box-layout.js";
import {
  cutShape,
  cutToFit,
  dimRects,
  tableTargetWords,
  targetOutcomes,
  type TargetOutcomes,
} from "../../view/table-targeting.js";
import { HeldRoom, panelKey } from "../../view/pending-room.js";
import { appSession } from "../../session.js";
import { type Point } from "../../view/side-panel-layout.js";
import { tagSpot, type TagRoom } from "../../view/picture-tile.js";
import type { PaymentView } from "../../view/payment-model.js";
import { PICKED } from "../../view/table-question.js";
import type { TargetingPanel } from "../../view/targeting-panel.js";
import type { BoardDrawContext } from "./context.js";
import { paintAimArrow } from "./drag-aim.js";
import { aimLabelWidth, buildAimLabel } from "./drag-table.js";
import { registerPickGlyph, registerPickMore } from "./pick-hints.js";
import { drawPromptBox, measurePromptBox, type BoxPrompt } from "./prompt-box.js";
import type { HandLift } from "../setup-table/held-hand.js";

const BARRED_ALPHA = 0.55;
const GLYPH_HEIGHT = 22;
/** Room for the key or button glyph beside "Cancel" in any language; hung over the button it lies on the last line. */
const CANCEL_WIDTH = 144;
const BURST_SPIKES = 12;
/** Half the burst's width and height at full size, on a card at least `BURST_CARD` wide. */
const BURST_RADIUS = { x: 56, y: 40 } as const;
const BURST_CARD = 130;
/** The smallest its number is read at. */
const LEAST_BURST = 0.38;
/** How far a tag's words tuck up under its burst. */
const BURST_TUCK = 5;

export interface TableTargetMarks {
  /** Puts what lies on the cards where they are now. */
  place(): void;
  /** Where the arrow's label stands, for what must keep off it; null when there is none. */
  label(): Rect | null;
  /** The target the arrow is on and what it says, for the browser tests; null with no arrow. */
  debug(): object | null;
}

/**
 * By scene: the box's held room, and whether the question under `key` was first put on the table or the panel, and has
 * spread from its corner.
 */
const asked = new WeakMap<object, { readonly room: HeldRoom; key: string; onTable: boolean; spread: boolean }>();

/** By scene: the phone's question that went on the table while its outcomes were still being worked out. */
const askedEarly = new WeakMap<object, string>();

/** Targeting ended: nothing about the last question is kept for the next. */
export const forgetTableTargeting = (scene: object): void => void asked.delete(scene);

/** One question's box, sized once for everything it may have to say, so it does not move under the pointer. */
export interface TableTargetPlan {
  readonly panel: TargetingPanel;
  /** What the box asks, on a wide table. */
  readonly question?: string;
  /** An engine's decision's own buttons, on a wide table; absent for a play's, which only cancels. */
  readonly buttons?: TableAsk["buttons"] | undefined;
  /** The asking card's picture at the head of the box. */
  readonly asker?: AskerPicture | undefined;
  readonly rect: Rect;
  promptFor(active: InstanceId | null): BoxPrompt;
  /** What happens to each target, written on its card: for a table with no pointer to ask it with. */
  readonly tags?: ReadonlyMap<InstanceId, string>;
  /** The number drawn as a burst over a card's tag. */
  readonly bursts?: ReadonlyMap<InstanceId, number>;
  readonly placeOf?: (id: InstanceId) => PhoneTargetPlace | undefined;
  readonly hiddenByTable?: (id: InstanceId) => boolean;
  /** `TargetOutcomes.readFirst`: a finger's first press on one of these reads it in the box, and the next picks it. */
  readonly readFirst?: ReadonlySet<InstanceId>;
}

/** A decision of the engine's to put on the table; `scenes/choice.ts` holds the picks and sends the answer. */
export interface TableAsk {
  /** `choiceSheetKey` of the decision: once the game asks another, this one is off the table. */
  readonly key: string;
  /** The offered cards. */
  readonly cards: readonly InstanceId[];
  /** Cards in play, asked for on the table; null for cards in the player's hand, asked for there. */
  readonly panel: TargetingPanel | null;
  /** The hand's own: what is picked, and the card that asks where one does. */
  readonly hand?: {
    readonly title: string;
    readonly picked: ReadonlySet<InstanceId>;
    readonly source: InstanceId | null;
    /** The decision is a payment: drawn as a play's own is, by cards in play too. */
    readonly payment?: PaymentView;
    /** The hand lifts off the table and is held large, with its own panel of answers (`setup-table/held-hand.ts`). */
    readonly lift?: HandLift;
  };
  readonly question: string;
  readonly buttons: Pick<BoxPrompt, "primary" | "cancel" | "placed"> & { readonly onTitle?: (() => void) | undefined };
  /** A press on an offered card that is all in view. */
  readonly press: (id: InstanceId) => void;
  /** The cards are drawn or have moved: what is laid over them follows. */
  readonly moved: () => void;
  /** A later draw had no room for it (the phone turned, the log opened): it has to be asked another way. */
  readonly lost: () => void;
}

/** Between a tag's words and its edge, and at the least between the tag and its card's. */
const TAG_PAD = 2;
/** On a card that keeps no room for a tag: over its picture, so its name and numbers can still be read. */
const PLAIN_ROOM = { top: 0.17, height: 0.5 } as const;
/** A box that may not grow past this has no room for a line each: its words run on, across a phone held sideways. */
const LOW_BOX = 100;

/** The card that asks, pictured in the box: what draws it and how wide it is. */
export type AskerPicture = Pick<BoxPrompt, "picture" | "pictureWidth">;

/** Where a target's card is on a phone's table now. */
export interface PhoneTargetPlace {
  /** The whole card, though its row or the table may show only a part of it. */
  readonly full: Rect;
  readonly inView: boolean;
}

function tagText(ctx: BoardDrawContext, words: string, width: number): Phaser.GameObjects.Text {
  const style =
    words === PICKED ? textStyle(typeRole.barTitle, surface.paper.hex) : textStyle(typeRole.emphasis, surface.ink.hex);
  const text = ctx.scene.add.text(0, 0, words, { ...style, align: "center" });
  return text.setWordWrapWidth(Math.max(1, width - TAG_PAD * 4)).setOrigin(0.5);
}

const roomOf = (ctx: BoardDrawContext, id: InstanceId, { width, height }: Rect): TagRoom =>
  ctx.frame.tagRooms.get(id) ?? {
    area: { x: 0, y: height * PLAIN_ROOM.top, width, height: height * PLAIN_ROOM.height },
    avoid: [],
    stats: [],
    saysAll: true,
  };

/** The comic burst with how much comes off a target. */
function drawBurst(ctx: BoardDrawContext, amount: number, scale: number): Phaser.GameObjects.Container {
  const star = ctx.scene.add.graphics();
  const points = Array.from({ length: BURST_SPIKES * 2 }, (_, index) => {
    const radius = index % 2 === 0 ? 1 : 0.68;
    const angle = (Math.PI * index) / BURST_SPIKES;
    return { x: Math.sin(angle) * radius * BURST_RADIUS.x, y: -Math.cos(angle) * radius * BURST_RADIUS.y };
  });
  star.fillStyle(accent.heroRed.hex, 1).fillPoints(points as never, true);
  star.lineStyle(2, surface.ink.hex, 1).strokePoints(points as never, true, true);
  const style = textStyle(typeRole.villainTitle, surface.paper.hex);
  const text = ctx.scene.add.text(0, 0, `-${amount}`, style).setOrigin(0.5);
  return ctx.scene.add.container(0, 0, [star, text]).setScale(scale);
}

interface TagPlace {
  /** The whole tag, from its card's corner. */
  readonly spot: Rect;
  /** The burst's size in it; null without one. */
  readonly burst: number | null;
}

/** Where the tag lies on its card; null when it cannot be read there or would cover too much. */
function tagOn(
  ctx: BoardDrawContext,
  id: InstanceId,
  card: Rect,
  text: Phaser.GameObjects.Text,
  amount?: number,
): TagPlace | null {
  if (text.text !== "" && text.width > card.width - TAG_PAD * 4) return null;
  const room = roomOf(ctx, id, card);
  const words =
    text.text === "" ? { width: 0, height: 0 } : { width: text.width + TAG_PAD * 2, height: text.height + TAG_PAD * 2 };
  if (amount === undefined) {
    const spot = tagSpot(room, words.width, words.height);
    return spot && { spot, burst: null };
  }
  const full = Math.max(LEAST_BURST, Math.min(1, card.width / BURST_CARD));
  // A smaller one that leaves the card's own numbers in sight before a larger one over them.
  for (const free of [{ ...room, avoid: [...room.avoid, ...room.stats], stats: [] }, room])
    for (const burst of [full, (full + LEAST_BURST) / 2, LEAST_BURST]) {
      const width = Math.max(words.width, BURST_RADIUS.x * 2 * burst);
      const height = BURST_RADIUS.y * 2 * burst + (words.height > 0 ? words.height - BURST_TUCK : 0);
      const spot = tagSpot(free, width, height);
      if (spot) return { spot, burst };
    }
  return null;
}

/**
 * The same on a phone, once its cards are placed: every outcome shows from the start, on its card or in the box, and
 * the box lies over the row of buttons with Cancel beside its words. `box` may grow upward as far as `cap`. Null when
 * what the player has to know does not fit: the panel asks it.
 */
export function planPhoneTargeting(
  ctx: BoardDrawContext,
  box: Rect,
  cap: number,
  panel: TargetingPanel,
  question: string,
  placeOf: (id: InstanceId) => PhoneTargetPlace | undefined,
  /** A target scrolled out of the table's window, where nothing on the table points to it. */
  hiddenByTable: (id: InstanceId) => boolean,
  buttons: TableAsk["buttons"] = { cancel: { label: t("common.cancel"), onClick: () => ctx.controller.cancel() } },
  asker?: AskerPicture,
): TableTargetPlan | null {
  const fits = (id: InstanceId, words: string, amount?: number): boolean => {
    const at = placeOf(id);
    if (!at) return false;
    const text = tagText(ctx, words, at.full.width);
    // Under a burst, more than two lines hide the card they are on: they go in the box.
    const wall = amount !== undefined && text.getWrappedText().length > 2;
    const place = wall ? null : tagOn(ctx, id, at.full, text, amount);
    text.destroy();
    return place !== null;
  };
  // Put on the table before its outcomes were known, it stays there when they come: a finger may be on a card.
  const key = JSON.stringify([panelKey(panel, appSession().store.state.version), box.width, cap]);
  const pending = panel.options.some((option) => option.pendingLines !== undefined);
  const held = askedEarly.get(ctx.scene) === key;
  const hidden = panel.options.filter(({ instanceId }) => hiddenByTable(instanceId)).length;
  const more = hidden > 0 ? [t("board.aim.outOfSight", { count: hidden })] : [];
  const prompt = (title: string, lines: readonly string[]): BoxPrompt => ({
    title,
    lines: (cap < LOW_BOX ? [lines.join("  ·  ")] : lines).map((text) => ({ text })),
    onTitle: () => ctx.inspect(panel.source.instanceId),
    ...buttons,
    ...asker,
    beside: true,
  });
  const heightOf = (title: string, lines: readonly string[]): number =>
    measurePromptBox(ctx, box, prompt(title, lines));
  const byFinger = inputDevice().mode === "touch";
  const refused = (panel.refusals ?? []).map((entry) => entry.instanceId);
  const wordsFor = (outcomes: TargetOutcomes, active: InstanceId | null) => {
    // Any other target pointed at has nothing to add: what it takes is said already.
    const reads = active !== null && (refused.includes(active) || outcomes.readFirst.has(active));
    const words = tableTargetWords(panel, question, reads ? active : null);
    const unread =
      outcomes.readFirst.size > 0 && !reads ? [t(byFinger ? "board.aim.readFirst" : "board.aim.readFirstFocus")] : [];
    return { ...words, lines: [...words.lines, ...unread, ...more, ...outcomes.lines] };
  };
  const planWith = (outcomes: TargetOutcomes | null, keep: boolean): TableTargetPlan | null => {
    if (!outcomes) return null;
    let height = box.height;
    for (const state of [null, ...refused, ...outcomes.readFirst]) {
      const words = wordsFor(outcomes, state);
      const needs = heightOf(words.title, words.lines);
      if (needs > cap && !keep) return null;
      height = Math.max(height, needs, Math.min(cap, heightOf(words.title, [...words.lines, ...words.whyNot])));
    }
    if (pending) askedEarly.set(ctx.scene, key);
    return {
      panel,
      rect: { x: box.x, y: box.y + box.height - height, width: box.width, height },
      tags: outcomes.tags,
      bursts: outcomes.bursts,
      placeOf,
      hiddenByTable,
      readFirst: outcomes.readFirst,
      promptFor(active) {
        const words = wordsFor(outcomes, active);
        const kept = cutToFit(words.whyNot, (lines) => heightOf(words.title, [...words.lines, ...lines]) <= height);
        return prompt(words.title, [...words.lines, ...kept]);
      },
    };
  };
  const saysAll = (id: InstanceId): boolean => ctx.frame.tagRooms.get(id)?.saysAll ?? true;
  // The numbers on the cards and their words in the box; the words on the cards where the box has no room for them.
  return (
    planWith(targetOutcomes(panel, fits, saysAll), false) ??
    planWith(targetOutcomes(panel, fits, saysAll, { numbersFirst: false }), false) ??
    // Words on a card spare it the extra press, so the way with the fewest to read goes first.
    [true, false]
      .map((numbersFirst) => targetOutcomes(panel, fits, saysAll, { numbersFirst, readFirst: true })!)
      .sort((a, b) => a.readFirst.size - b.readFirst.size)
      .reduce<TableTargetPlan | null>((plan, outcomes) => plan ?? planWith(outcomes, false), null) ??
    (held ? planWith(targetOutcomes(panel, fits, saysAll, { numbersFirst: false, held }), true) : null)
  );
}

/** What a wide table's box holds. */
const widePrompt = (
  ctx: BoardDrawContext,
  panel: TargetingPanel,
  title: string,
  lines: readonly string[],
  { buttons, asker }: Pick<TableTargetPlan, "buttons" | "asker">,
): BoxPrompt => ({
  title,
  lines: lines.map((text) => ({ text })),
  // The panel's source card: a press reads it in full.
  onTitle: () => ctx.inspect(panel.source.instanceId),
  ...(buttons ?? {
    cancel: { label: t("common.cancel"), onClick: () => ctx.controller.cancel(), width: CANCEL_WIDTH },
  }),
  ...asker,
});

/**
 * The box for `panel`'s question, `box` grown upward as far as `cap` for the tallest thing it says. Null when the
 * question and some card's own answer do not fit under the cap: the panel asks it. A question already on the table stays
 * there, and its box is as tall as its words need, past the cap: the plan's rect is always the box that is drawn, so the
 * sides stand clear of it and a target under it counts as covered.
 */
export function planTableTargeting(
  ctx: BoardDrawContext,
  corner: PromptRect,
  cap: number,
  panel: TargetingPanel,
  question: string,
  extras: Pick<TableTargetPlan, "buttons" | "asker"> = {},
): TableTargetPlan | null {
  const prompt = (title: string, lines: readonly string[]) => widePrompt(ctx, panel, title, lines, extras);
  // The box as the layout gives it, or spread over the hand when some answer is taller than that.
  let box: Rect = corner;
  const heightOf = (title: string, lines: readonly string[]): number =>
    measurePromptBox(ctx, box, prompt(title, lines));
  // Answers arriving redraw this: the surface chosen first stands, or the question would jump between the two.
  const key = JSON.stringify([panelKey(panel, appSession().store.state.version), question, box.width, cap]);
  let memo = asked.get(ctx.scene);
  if (!memo) asked.set(ctx.scene, (memo = { room: new HeldRoom(), key: "", onTable: false, spread: false }));
  const chosen = memo.key === key ? memo.onTable : null;
  if (chosen === false) return null;
  if (memo.key !== key) memo.spread = false;
  memo.key = key;
  const states = [null, ...panel.options, ...(panel.refusals ?? [])].map((entry) => entry?.instanceId ?? null);
  const tallest = Math.max(
    ...states.map((state) => {
      const words = tableTargetWords(panel, question, state);
      const coming = panel.options.find((option) => option.instanceId === state)?.pendingLines ?? 0;
      return heightOf(words.title, [...words.lines, ...Array<string>(coming).fill(" ")]);
    }),
  );
  const spread = spreadHeld(corner, tallest, memo.spread);
  memo.spread = spread !== null;
  box = spread ?? corner;
  let height = box.height;
  let pending = false;
  for (const state of states) {
    const words = tableTargetWords(panel, question, state);
    // Blank lines under a card whose outcome is still coming: the box must not grow when it does.
    const coming = panel.options.find((option) => option.instanceId === state)?.pendingLines;
    pending ||= coming !== undefined;
    const lines = [...words.lines, ...Array<string>(coming ?? 0).fill(" ")];
    // What is always said whole (`drawPromptBox` grows to it); why the others cannot be chosen is cut at the cap.
    const whole = heightOf(words.title, lines);
    if (chosen === null && whole > cap) {
      memo.onTable = false;
      return null;
    }
    height = Math.max(height, whole, Math.min(cap, heightOf(words.title, [...lines, ...words.whyNot])));
  }
  memo.onTable = true;
  // With nothing pointed at, the box says what each answer would come to, where that fits under its cap.
  const comes = [
    ...new Set(panel.options.flatMap(({ name, lines }) => (lines.length > 0 ? [`${name}: ${lines.join(" ")}`] : []))),
  ];
  const rest = tableTargetWords(panel, question, null);
  const restHeight = comes.length > 0 ? heightOf(rest.title, [...rest.lines, ...comes]) : Infinity;
  const atRest = restHeight <= cap ? comes : [];
  if (atRest.length > 0) height = Math.max(height, restHeight);
  const failed = panel.options.some((option) => option.unavailable);
  height = memo.room.of(key, height, pending, failed);
  return {
    panel,
    question,
    ...extras,
    rect: { x: box.x, y: box.y + box.height - height, width: box.width, height },
    promptFor(active) {
      const words = tableTargetWords(panel, question, active);
      const said = active === null ? [...words.lines, ...atRest] : words.lines;
      const kept = cutToFit(words.whyNot, (lines) => heightOf(words.title, [...said, ...lines]) <= height);
      return prompt(words.title, [...said, ...kept]);
    },
  };
}

/**
 * A wide table's question for a finger, which cannot point before it presses: each outcome lies on its card, else in
 * the box, which keeps the size it was planned at. Where that has no room for them, a first press reads the card's own
 * there and the next one picks it. Called once the cards are placed; `shownAt` is the part of a card to be seen.
 */
export function withOutcomesShown(
  ctx: BoardDrawContext,
  plan: TableTargetPlan,
  shownAt: (id: InstanceId) => Rect | undefined,
): TableTargetPlan {
  const { panel, rect } = plan;
  const fits = (id: InstanceId, words: string, amount?: number): boolean => {
    const card = shownAt(id);
    if (!card) return false;
    const text = tagText(ctx, words, card.width);
    const place = text.getWrappedText().length > 2 ? null : tagOn(ctx, id, card, text, amount);
    text.destroy();
    return place !== null;
  };
  const outcomes = targetOutcomes(panel, fits, (id) => ctx.frame.tagRooms.get(id)?.saysAll ?? true, {
    readFirst: true,
  })!;
  const heightOf = (title: string, lines: readonly string[]) =>
    measurePromptBox(ctx, rect, widePrompt(ctx, panel, title, lines, plan));
  const asking = plan.question ?? "";
  const { title } = tableTargetWords(panel, asking, null);
  const alike = outcomes.readFirst.size > 0 ? [t("board.aim.readFirst")] : [];
  const allSaid = heightOf(title, [asking, ...alike, ...outcomes.lines]) <= rect.height;
  const untold = panel.options.filter(
    ({ instanceId, burstSaysAll, warning }) =>
      !outcomes.tags.get(instanceId) && !(outcomes.bursts.has(instanceId) && burstSaysAll && !warning),
  );
  const readFirst = allSaid ? outcomes.readFirst : new Set(untold.map(({ instanceId }) => instanceId));
  const hint = allSaid ? alike : [t("board.aim.pressToRead")];
  const refused = new Set((panel.refusals ?? []).map(({ instanceId }) => instanceId));
  return {
    ...plan,
    tags: outcomes.tags,
    bursts: outcomes.bursts,
    readFirst,
    placeOf: (id) => {
      const full = shownAt(id);
      return full && { full, inView: true };
    },
    promptFor(active) {
      const reads = active !== null && (refused.has(active) || readFirst.has(active));
      const words = tableTargetWords(panel, asking, reads ? active : null);
      const lines = [...words.lines, ...(reads ? [] : hint), ...(allSaid ? outcomes.lines : [])];
      const kept = cutToFit(words.whyNot, (more) => heightOf(words.title, [...lines, ...more]) <= rect.height);
      return widePrompt(ctx, panel, words.title, [...lines, ...kept], plan);
    },
  };
}

interface GuardedPlate {
  readonly box: Phaser.GameObjects.Container;
  readonly width: number;
  readonly height: number;
}

/** The white plate that says why a guarded enemy cannot be the target. Its container's origin is its middle. */
function guardedPlate(scene: Phaser.Scene): GuardedPlate {
  const text = scene.add.text(0, 0, t("board.aim.guarded"), textStyle(typeRole.emphasis, surface.ink.hex));
  text.setOrigin(0.5);
  const width = Math.ceil(text.width) + 14;
  const height = Math.ceil(text.height) + 6;
  const ground = scene.add.graphics();
  ground.fillStyle(surface.paper.hex, 1).fillRect(-width / 2, -height / 2, width, height);
  ground.lineStyle(2, surface.ink.hex, 1).strokeRect(-width / 2, -height / 2, width, height);
  return { box: scene.add.container(0, 0, [ground, text]), width, height };
}

/** How far a side's plate stands from the edge of the table. */
const SIDE_PLATE = 14;

/** The middle of the plate on its card: over the name on a whole side, by the table's edge. Null where the card has no room for it now. */
function plateSpot(
  ctx: BoardDrawContext,
  id: InstanceId,
  card: Rect | undefined,
  shown: Rect | null,
  { width, height }: GuardedPlate,
): Point | null {
  if (!card || !shown || shown.height < card.height) return null;
  const side = ctx.frame.sideShapes.get(id);
  const written = ctx.frame.sideStackTops.get(id);
  if (side && written !== undefined) {
    const slantOnRight = side[1]!.x !== side[2]!.x;
    const x = slantOnRight ? card.x + SIDE_PLATE + width / 2 : card.x + card.width - SIDE_PLATE - width / 2;
    return { x, y: written - 8 - height / 2 };
  }
  const spot = tagSpot(roomOf(ctx, id, card), width, height);
  return spot && { x: card.x + spot.x + spot.width / 2, y: card.y + spot.y + spot.height / 2 };
}

/** The height the arrow's head takes above the middle of its card. */
const ARROW_HEAD = 22;
/** How much of its full size a burst has over an arrow, clear of the key glyph in the card's corner. */
const BURST_OVER_ARROW = 0.85;

/** Where the burst lies on its card: over the arrow's head where there is one. Null where that leaves it unreadable. */
function burstSpot(card: Rect, arrow: boolean): (Point & { readonly scale: number }) | null {
  const x = card.x + card.width / 2;
  if (!arrow) {
    const scale = Math.min(1, card.width / BURST_CARD, card.height / 110);
    return { x, y: card.y + Math.min(card.height / 2, 80), scale };
  }
  const foot = card.height / 2 - ARROW_HEAD;
  const scale = Math.min(BURST_OVER_ARROW, card.width / BURST_CARD, foot / (BURST_RADIUS.y * 2));
  return scale < LEAST_BURST ? null : { x, y: card.y + foot - BURST_RADIUS.y * scale, scale };
}

const middleOf = (rect: Rect): { x: number; y: number } => ({
  x: rect.x + rect.width / 2,
  y: rect.y + rect.height / 2,
});

export function drawTableTargeting(
  ctx: BoardDrawContext,
  table: Rect,
  plan: TableTargetPlan,
  active: InstanceId | null,
  rectOf: (id: InstanceId) => Rect | undefined,
  /** The part of its card that is in sight on a table that scrolls. */
  shown: (id: InstanceId) => Rect | null,
  /** A basic attack or thwart shows the arrow a drag has (`drag-aim.ts`), from its character to the active target. */
  aimed: { readonly power: PowerKind; readonly room: LabelRoom } | null = null,
): TableTargetMarks {
  const { scene } = ctx;
  const { panel } = plan;
  const dark = scene.add.graphics();
  const words = aimed && active !== null ? aimWordsOf(panel, aimed.power, active) : null;
  const arrow = words ? scene.add.graphics() : null;
  const label = words
    ? buildAimLabel(scene, words.title, words.lines, words.allowed ? words.power : null, aimLabelWidth(table))
    : null;
  // On a card with its outcome written on it a burst would cover the words.
  const amount = plan.tags ? undefined : panel.options.find((option) => option.instanceId === active)?.burst;
  const burst = amount === undefined ? null : drawBurst(ctx, amount, 1);

  const tags = [...(plan.tags ?? [])].flatMap(([id, words]) => {
    const card = plan.placeOf?.(id)?.full;
    if (!card) return [];
    const text = tagText(ctx, words, card.width);
    const amountOn = plan.bursts?.get(id);
    const place = tagOn(ctx, id, card, text, amountOn);
    if (!place) {
      text.destroy();
      return [];
    }
    const { spot } = place;
    const tag = scene.add.container(0, 0);
    if (words === "") text.destroy();
    else {
      // Standing in for words of the card, it covers the whole of them.
      const alone = amountOn === undefined;
      const width = Math.max(text.width + TAG_PAD * 2, alone ? spot.width : 0);
      const height = Math.max(text.height + TAG_PAD * 2, alone ? spot.height : 0);
      const y = spot.height / 2 - height / 2;
      const ground = scene.add.graphics();
      ground.fillStyle(words === PICKED ? signal.heal.hex : surface.paper.hex, 1);
      ground.fillRect(-width / 2, y - height / 2, width, height);
      ground.lineStyle(1.5, surface.ink.hex, 1).strokeRect(-width / 2, y - height / 2, width, height);
      tag.add([ground, text.setY(y)]);
    }
    if (amountOn !== undefined && place.burst !== null) {
      const number = drawBurst(ctx, amountOn, place.burst);
      tag.addAt(number.setY(BURST_RADIUS.y * place.burst - spot.height / 2), 0);
    }
    return [{ id, spot, tag }];
  });

  const { rect } = drawPromptBox(ctx, plan.rect, plan.promptFor(active));
  for (const option of panel.options) {
    registerPickGlyph(ctx, option.instanceId, GLYPH_HEIGHT, ({ width, height }) => {
      const at = rectOf(option.instanceId);
      return at ? { x: at.x + at.width - width - 6, y: at.y + height / 2 + 6 } : null;
    });
  }
  registerPickMore(ctx, GLYPH_HEIGHT - 4, () => ({ x: rect.x + 12, y: rect.y - 14 }));

  const lit = new Set(panel.options.map((option) => option.instanceId));
  const barred = (panel.refusals ?? []).filter(({ instanceId }) => !lit.has(instanceId));
  const plates = barred.flatMap(({ instanceId, guarded }) =>
    guarded ? [{ id: instanceId, plate: guardedPlate(scene) }] : [],
  );
  const place = (): void => {
    // What stands over a barred card keeps its light: a target drawn on it, and the box.
    const holes = [...[...lit].flatMap((id) => shown(id) ?? []), rect];
    dark.clear().fillStyle(surface.ink.hex, BARRED_ALPHA);
    for (const { instanceId: id } of barred) {
      const at = shown(id);
      if (!at) continue;
      const side = ctx.frame.sideShapes.get(id);
      // Of a whole side, the picture: its name and health stay as they are.
      const foot = side ? ctx.frame.sideStackTops.get(id) : undefined;
      const area = foot === undefined ? at : { ...at, height: Math.max(0, Math.min(at.height, foot - at.y)) };
      for (const part of dimRects(area, holes)) {
        const points = side ? cutShape(side, part) : [];
        if (!side) dark.fillRect(part.x, part.y, part.width, part.height);
        else if (points.length > 0) dark.fillPoints(points as Phaser.Math.Vector2[], true);
      }
    }
    for (const { id, plate } of plates) {
      const spot = plateSpot(ctx, id, rectOf(id), shown(id), plate);
      plate.box.setVisible(spot !== null);
      if (spot) plate.box.setPosition(spot.x, spot.y);
    }
    for (const { id, tag, spot } of tags) {
      const at = plan.placeOf?.(id);
      // Only on a card that is all in view: a press on another brings it in first, and its tag with it.
      tag.setVisible(at?.inView === true);
      if (at) tag.setPosition(at.full.x + spot.x + spot.width / 2, at.full.y + spot.y + spot.height / 2);
    }
    const at = active === null ? undefined : rectOf(active);
    const from = rectOf(panel.source.instanceId);
    arrow?.setVisible(at !== undefined && from !== undefined);
    label?.box.setVisible(at !== undefined);
    if (at && from && arrow) paintAimArrow(arrow, middleOf(from), middleOf(at), words, table);
    if (at && label && aimed) {
      const place = aimLabelPlace(at, label, aimed.room);
      label.box.setPosition(place.x, place.y);
    }
    const spot = at && burstSpot(at, arrow !== null);
    burst?.setVisible(!!spot);
    if (spot) burst?.setPosition(spot.x, spot.y).setScale(spot.scale);
  };
  place();
  return {
    place,
    label: () =>
      label?.box.visible ? { x: label.box.x, y: label.box.y, width: label.width, height: label.height } : null,
    debug: () => (words && arrow?.visible ? { over: active, title: words.title, lines: words.lines } : null),
  };
}
