/**
 * A group of cards on a table where groups fan out in place (`BoardLayout.cardGroups`): its heading, and under it the
 * cards as `view/card-group.ts` lays them. A sideways swipe thumbs through a stack or a fan, a press on a covered card
 * brings it forward, a press on a stack's front card fans the group out, and a press on a card in front reads it. The
 * keyboard and pad do the same by coming to a card. While the game asks for a card, a press on one picks it.
 */

import { ownArt } from "../card-lift.js";
import type Phaser from "phaser";
import type { InstanceId } from "@mc/engine";
import { prefersLessMotion } from "../../../components/campaign/shared/entrance.controller.js";
import { t } from "../../../i18n/translate.js";
import { readyOfWords, readyWords } from "../../../view/ready-count.js";
import { appSession } from "../../../session.js";
import { signal, surface, typeRole } from "../../../tokens.js";
import { bindDragSurface } from "../../../ui/hold-target.js";
import { onTap } from "../../../ui/tap.js";
import { textStyle } from "../../../ui/theme.js";
import { fitText } from "../../../ui/widgets.js";
import {
  cardsPlace,
  drawOrder,
  groupAtEnd,
  groupPress,
  groupSpan,
  HEADING_BESIDE,
  headingAtEnd,
  headingOverPress,
  headingPress,
  layGroup,
  type GroupCard,
  type GroupLie,
} from "../../../view/card-group.js";
import { middleOf } from "../../../view/card-zoom.js";
import type { Rect } from "../../../view/layout.js";
import { isPlayGroup } from "../../../view/play-sheet.js";
import { withStackFront } from "../../../view/stack-front.js";
import { fansOut, hostOfGroup, pressHeading, type FrontKey, type StackGroup } from "../../../view/stack-state.js";
import type { BoardDrawContext } from "../context.js";
import { focusKey } from "../selection.js";
import { nameForSlide, slidesAs } from "../slide-tag.js";
import { drawSmallWords } from "../stat-chip.js";
import { drawnSoFar, plateSince } from "./card-parts.js";
import { groupMotionOf, type Drawn } from "./group-motion.js";
import { clipFan } from "./hand-fan.js";
import { HEADING, ownNotes, thumbDrag, unpressable } from "./stacks.js";

type Paint = (ctx: BoardDrawContext, rect: Rect, shown: Rect) => void;

export interface GroupItem {
  readonly id: InstanceId;
  /** The group it fans out with, where the stack it lies in holds the cards of two. */
  readonly group?: StackGroup;
  /** The whole card; `shown` is what the cards over it leave, where its number must stay in sight. */
  readonly whole: Paint;
  readonly tile: Paint;
  /** Lying under its neighbor: `shown` is just wide enough for its number. */
  readonly strip: Paint;
  /** Whether `whole` draws the whole printed card in a place of that size, not a tile of it. */
  readonly hasCard: (ctx: BoardDrawContext, rect: Rect) => boolean;
  /** Whether the whole card has no room there for something the tile shows: in front of a stack it stays the tile. */
  readonly cramped?: (rect: Rect, ctx: BoardDrawContext) => boolean;
  /** Whether `tile` draws the whole printed card as well, so that going from one to the other only changes its size. */
  readonly wholeAsTile?: (ctx: BoardDrawContext) => boolean;
  /** What is attached to it, folded into a badge that fans it out. */
  readonly held?: { readonly group: StackGroup; readonly ids: readonly InstanceId[]; readonly usable: boolean };
  /** What lies on the card itself and is pressed there: found with it, by a question too. */
  readonly holds?: readonly InstanceId[];
}

export interface GroupPlace {
  readonly group: StackGroup;
  /** The heading included. */
  readonly area: Rect;
  readonly aspect: number;
  readonly numbered: boolean;
  readonly readable: number;
  /**
   * Over the cards (or `over` more than them), or read upward `beside` them where height is short. `from`: where what it
   * stands over starts in `over`, for a group at the end of it.
   */
  readonly heading: {
    readonly words: string;
    readonly note?: string;
    /** How many of its cards are ready, said after the name as an uncrowded group says it. */
    readonly ready?: number;
    readonly beside?: boolean;
    readonly over?: Rect;
    readonly from?: number;
  };
  /** Every card of it, large: what the heading opens where the table has no room to fan the group out. */
  readonly sheet: () => void;
  /** The player asked for a stack even where whole cards fit. */
  readonly stacked?: boolean;
  /** At rest, a card drawn narrower than this is not read by a press: the press fans the group out. */
  readonly readsFrom?: number;
  /** `GroupShape.rowShare`. */
  readonly rowShare?: number | undefined;
  /** Laid some other way while it is not open. */
  readonly lie?: (area: Rect, front: number) => GroupLie;
  /** `GroupShape.broad`. */
  readonly broad?: boolean;
  /** Where its cards lie whole or side by side, a press reads one and a question leaves them there. */
  readonly inSight?: boolean;
  /** But a press on a tile of it fans the group out: a tile of these says too little to be what the press was for. */
  readonly tilesFan?: boolean;
  /** The cards lie against the right end of their place, the heading over them. */
  readonly atEnd?: boolean;
}

/** A whole card narrower than this on a tablet is pressed to fan its group out, not to read it. */
const READ_WIDTH = 120;

export const lessMotion = (): boolean => prefersLessMotion(appSession().settings.reducedMotion);

export function drawCardGroup(ctx: BoardDrawContext, items: readonly GroupItem[], place: GroupPlace): void {
  if (items.length === 0) return;
  const { group, aspect, numbered, readable } = place;
  const { stacks } = ctx;
  const opened = stacks.opened === group;
  const beside = place.heading.beside === true;
  const area = cardsPlace(place.area, beside);
  const ids = items.map((item) => item.id);
  const shape = {
    count: items.length,
    aspect,
    numbered,
    readable,
    opened,
    stacked: place.stacked === true,
    rowShare: place.rowShare,
    broad: place.broad === true,
  };
  const laid = (front: number): GroupLie => {
    const lying = !opened && place.lie ? place.lie(area, front) : layGroup(area, { ...shape, front });
    const wanted = appSession().settings.stackFront;
    const shown = withStackFront(lying, wanted, aspect, (index, rect) => {
      const { hasCard, cramped } = items[index]!;
      const asked = { ...ctx, stackFront: wanted };
      return hasCard(asked, rect) && !cramped?.(rect, asked);
    });
    return place.atEnd ? groupAtEnd(shown, area) : shown;
  };
  const fronts: FrontKey = items.some((item) => (item.group ?? group) !== group) ? "villain" : group;
  stacks.holderAnswers(
    fronts,
    items.map((item) => ({ id: item.id, holds: item.holds ?? [] })),
  );
  let front = 0;
  let lie = laid(front);
  if (lie.mode === "stack" || lie.mode === "fan") {
    front = stacks.frontOf(fronts, ids, ctx.focusedAmong(ids));
    lie = laid(front);
  }
  // Where two groups share the stack, the heading and a press open the one whose card is in front.
  const groupAt = (index: number): StackGroup => items[index]!.group ?? group;
  /** The card at `at` is the one its own group opens on. */
  const leads = (at: number): void => {
    const own = items.slice(0, at).filter((_item, index) => groupAt(index) === groupAt(at)).length;
    stacks.keepsFront(groupAt(at), ids[at]!, own);
  };
  if (lie.mode === "stack" || lie.mode === "fan") {
    if (fronts !== group) leads(front);
    // Closed again, the stack it shares keeps the card swiped to.
    else if (opened && (group === "attached" || group === "environments"))
      stacks.keepsFront("villain", ids[front]!, front);
  }
  const ahead = { ...place, group: groupAt(front) };
  if (beside) {
    const x = place.atEnd ? groupSpan(lie).left - (area.x - place.area.x) : place.area.x;
    drawHeadingBeside(ctx, { ...place.area, x: Math.max(place.area.x, x), width: HEADING_BESIDE }, ahead);
  } else {
    const { over: whole, from } = place.heading;
    const over =
      place.atEnd && (from !== undefined || !whole)
        ? headingAtEnd(whole ?? place.area, from ?? groupSpan(lie).left, headingWants(ctx, ahead, opened))
        : (whole ?? place.area);
    drawHeading(ctx, { ...over, height: HEADING }, ahead, opened);
  }
  const covers = lie.mode === "stack" || lie.mode === "fan";
  const { inSight, reads } = groupPress(lie.mode, {
    opened,
    inSight: place.inSight === true,
    tilesFan: place.tilesFan === true,
  });
  // One card alone is read by a press on it, as large as the fan would show it; its heading still fans it out.
  const canOpen = !opened && !reads && items.length > 1;
  const folded = !inSight && lie.cards.some((card) => card.look !== "whole");
  items.forEach((item, index) => {
    stacks.lies(groupAt(index), [item.id], folded);
    stacks.mayOpen(groupAt(index), items.length > 1 && mayFan(ctx, groupAt(index)));
  });
  // What is on a covered card folds with it.
  for (const card of lie.cards) stacks.lies(groupAt(card.index), items[card.index]!.holds ?? [], card.look !== "whole");
  const drag = covers ? thumbDrag(ctx, fronts, ids, front) : undefined;
  const { scene } = ctx;
  if (drag) {
    const ground = scene.add.zone(area.x, area.y, area.width, area.height).setOrigin(0, 0).setInteractive();
    bindDragSurface(scene, ground, drag);
  }
  const boxes = drawOrder(lie.cards, front).map((card) => {
    const item = items[card.index]!;
    if (!card.front) ctx.frame.cardActivate.set(item.id, () => stacks.bring(fronts, item.id, card.index));
    else if (canOpen && mayFan(ctx, groupAt(card.index)) && opensOnPress(ctx, lie, card, place.readsFrom ?? 0))
      ctx.frame.cardActivate.set(item.id, () => {
        leads(card.index);
        stacks.toggle(groupAt(card.index));
      });
    return drawCard(ctx, item, card, lie, area, drag);
  });
  // Upgrades and supports may run past their place: only what lies in it shows.
  const clipped = lie.mode === "fan" && !numbered ? scene.add.container(0, 0, boxes) : null;
  if (clipped) clipFan(ctx, clipped, { ...area, x: area.x - 4, width: area.width + 8 });
  if (opened) groupMotionOf(stacks).over(clipped ? [clipped] : boxes);
}

/** A group with no height for its cards: its heading alone, which fans them out. */
export function drawGroupHeading(
  ctx: BoardDrawContext,
  ids: readonly InstanceId[],
  { group, area, words, sheet }: { group: StackGroup; area: Rect; words: string; sheet: () => void },
): void {
  const place = { group, area, aspect: 1, numbered: false, readable: 0, heading: { words }, sheet };
  drawHeading(ctx, { ...area, height: Math.min(HEADING, area.height) }, place, false, headingPress(area));
  ctx.stacks.lies(group, ids, true, true);
}

/** One card standing whole beside its group, which moves with it. */
export function drawLoneCard(ctx: BoardDrawContext, item: GroupItem, rect: Rect): void {
  const card: GroupCard = { index: 0, rect, shown: rect, look: "whole", front: true, angle: 0 };
  drawCard(ctx, item, card, { mode: "whole", cards: [card] }, rect, undefined);
}

/** A card too small to read is pressed to fan its group out; a mouse reads it by resting on it, so there a press opens it. */
const opensOnPress = (ctx: BoardDrawContext, lie: GroupLie, { rect }: GroupCard, readsFrom: number): boolean =>
  lie.mode !== "whole" || rect.width < Math.max(readsFrom, ctx.formFactor === "desktop" ? 0 : READ_WIDTH);

/**
 * How a card looked before, over how it looks now, while the cards move and the two differ: what only that look says
 * fades from it as the picture zooms (`card-zoom.ts`). It answers no press.
 */
function ghostOf(ctx: BoardDrawContext, id: InstanceId, now: Drawn): Phaser.GameObjects.Container | null {
  const motion = groupMotionOf(ctx.stacks);
  const was = motion.looks(id, now, ctx.stacks.version, lessMotion());
  if (!was) return null;
  const unpressed: BoardDrawContext = { ...ctx, makeTapTarget: () => {}, frame: ownNotes(ctx.frame) };
  const from = ctx.scene.children.list.length;
  was.draw(unpressed);
  const ghost = ctx.scene.add.container(0, 0, ctx.scene.children.list.slice(from));
  unpressable(ghost);
  motion.ghost(id, ghost);
  return ghost;
}

/** How a card lying loose is drawn, for when it goes into a group or comes out of one. */
export function looseLook(ctx: BoardDrawContext, id: InstanceId, now: Drawn): void {
  if (ctx.cardGroups) ghostOf(ctx, id, now);
}

/** A card that moves with the groups beside it without lying in one: a main scheme, the villain. */
export function drawBesideGroups(ctx: BoardDrawContext, id: InstanceId, now: Drawn): void {
  const from = ctx.scene.children?.list.length ?? 0;
  now.draw(ctx);
  looseLook(ctx, id, now);
  slidesAs(ctx.scene, from, id);
  ownArt(ctx.frame, ctx.scene, id, from);
}

function drawCard(
  ctx: BoardDrawContext,
  item: GroupItem,
  card: GroupCard,
  lie: GroupLie,
  area: Rect,
  drag: ReturnType<typeof thumbDrag> | undefined,
): Phaser.GameObjects.Container {
  const { scene, stacks } = ctx;
  const { rect, shown, front, look, angle } = card;
  const { id } = item;
  const inPlace = lie.mode === "fan" ? { ...area, y: area.y - 30, height: area.height + 60 } : undefined;
  const wanted = front && lie.mode === "stack" ? { stackFront: appSession().settings.stackFront } : {};
  const cardCtx: BoardDrawContext = {
    ...ctx,
    ...wanted,
    ...(drag ? { rowDrag: drag } : {}),
    ...(front ? {} : { covered: true }),
    makeTapTarget: (target, target_, onTap_, own, onHover, clip, modeTap, host) => {
      // A covered card is one press: what lies on it is pressed once the card is in front.
      if (front || target_ === id)
        ctx.makeTapTarget(target, target_, onTap_, drag ?? own, onHover, clip ?? inPlace, modeTap, host);
    },
  };
  const middle = middleOf(rect);
  const from = scene.children.list.length;
  if (shown.width > 0) {
    item[look](cardCtx, rect, shown);
    if (item.held) drawHeld(cardCtx, item, rect, shown, look);
  }
  // Moving each object would fight a hit card's shake, which drives its x to 0 (`turnSideways`).
  const face = scene.add.container(-middle.x, -middle.y, scene.children.list.slice(from));
  const box = scene.add.container(middle.x, middle.y, [face]);
  // A card that is not drawn whole there (a scheme with more to say) says what its tile says.
  const tiled = look === "whole" && !item.hasCard(cardCtx, rect);
  const drawnAs = tiled ? "tile" : look === "tile" && item.wholeAsTile?.(cardCtx) ? "whole" : look;
  const ghost = ghostOf(ctx, id, {
    look: drawnAs,
    cut: drawnAs !== "whole",
    rect,
    draw: (at) => item[look]({ ...at, ...wanted }, rect, shown),
  });
  if (ghost) face.add(ghost);
  box.setAngle(angle);
  nameForSlide(box, id);
  ownArt(ctx.frame, scene, id, scene.children.list.length - 1);
  groupMotionOf(stacks).put(id, { rect, angle }, { box, card: face });
  ctx.frame.hitRects.set(id, shown.width > 0 ? shown : { ...shown, width: 1 });
  ctx.frame.focusRects.set(focusKey({ kind: "card", instanceId: id }), shown);
  return box;
}

/** Whether this table fans `group` out where it lies. */
export const mayFan = (ctx: BoardDrawContext, group: StackGroup): boolean => fansOut(ctx.cardGroups, group);

/** A press on a group's heading fans it out, or folds it again; the sheet of its cards is for a table with no room. */
export function pressGroup(ctx: BoardDrawContext, group: StackGroup, sheet: () => void): void {
  pressHeading(ctx.cardGroups, ctx.stacks, group, sheet);
}

/** Where a card's "+N" badge lies, on the part of it that is `shown`. */
export function heldBadge(rect: Rect, shown: Rect, look: string): { readonly at: Rect; readonly big: boolean } {
  const big = look === "whole" && rect.width >= 110;
  const size = big ? { width: 40, height: 30 } : { width: 30, height: 22 };
  const right = shown.x + shown.width;
  const y = look === "whole" ? rect.y + rect.height * 0.46 : rect.y + rect.height * 0.5 - size.height / 2;
  return { at: { x: Math.max(shown.x + 2, right - size.width - 3), y, ...size }, big };
}

/** "+2" in amber at a card's edge: how many cards are attached to it. A press fans them out beside it. */
export function drawHeld(
  ctx: BoardDrawContext,
  item: Pick<GroupItem, "id" | "held">,
  rect: Rect,
  shown: Rect,
  look: string,
): void {
  const { group, ids, usable } = item.held!;
  const { scene } = ctx;
  const { at, big } = heldBadge(rect, shown, look);
  const from = drawnSoFar(scene);
  const g = scene.add.graphics();
  g.fillStyle(signal.caution.hex, 1).fillRoundedRect(at.x, at.y, at.width, at.height, at.height / 2);
  g.lineStyle(2, surface.ink.hex, 1).strokeRoundedRect(at.x, at.y, at.width, at.height, at.height / 2);
  drawSmallWords(scene, at, `${usable ? "▶" : ""}+${ids.length}`, surface.inkOnHue.hex, big ? 15 : 12);
  plateSince(scene, from, "held", at);
  const open = (): void => ctx.stacks.toggle(group);
  ctx.stacks.lies(group, ids, true);
  ctx.stacks.mayOpen(group, mayFan(ctx, group));
  for (const id of ids) {
    ctx.frame.hitRects.set(id, at);
    if (mayFan(ctx, group)) ctx.frame.cardActivate.set(id, open);
    groupMotionOf(ctx.stacks).put(id, { rect: at, angle: 0 }, null);
  }
  if (ctx.controller.selection.kind !== "idle" || !mayFan(ctx, group)) return;
  // A finger is wider than the badge.
  const press = { x: at.x - 6, y: at.y - 8, width: at.width + 9, height: at.height + 16 };
  ctx.makeTapTarget(press, ids[0]!, open, undefined, undefined, undefined, "own", item.id);
  for (const id of ids) ctx.frame.focusRects.set(focusKey({ kind: "card", instanceId: id }), at);
}

function stripStop(ctx: BoardDrawContext, key: string, at: Rect, press: Rect, activate: () => void): void {
  const zone = ctx.scene.add.zone(press.x, press.y, press.width, press.height).setOrigin(0, 0);
  onTap(zone.setInteractive({ useHandCursor: true }), activate, key);
  if (key.startsWith("playGroup:")) return void ctx.frame.focusRects.set(key, at);
  ctx.frame.stripStops.set(key, { activate });
  ctx.frame.focusRects.set(focusKey({ kind: "strip", key }), at);
}

/** Your own groups' headings are the keyboard's stops on every table (`playGroup`). */
const headingStop = (ctx: BoardDrawContext, group: StackGroup, at: Rect, press: Rect, sheet: () => void): void =>
  stripStop(ctx, `${isPlayGroup(group) ? "playGroup" : "group"}:${group}`, at, press, () =>
    pressGroup(ctx, group, sheet),
  );

/**
 * The ready count on a heading read upward: "N ready" past its name where both fit along it, else "4/5 ready" in the
 * name's place where that does, else nothing. A heading cut down to its count has no room for the word.
 */
function readyBeside(
  scene: Phaser.Scene,
  rect: Rect,
  name: Phaser.GameObjects.Text,
  ready: number,
  total: string | undefined,
): void {
  if (name.angle === 0) return;
  const style = { ...textStyle(typeRole.label, signal.caution.hex), fontStyle: "bold" };
  const cx = rect.x + rect.width / 2;
  const cy = rect.y + rect.height / 2;
  const room = rect.height - 8;
  const said = scene.add.text(cx, cy, readyWords(ready), style).setOrigin(0.5).setAngle(-90);
  if (name.width + said.width + 6 <= room) {
    name.setY(cy + (said.width + 6) / 2);
    said.setY(cy - (name.width + 6) / 2);
    return;
  }
  if (total !== undefined) said.setText(readyOfWords(ready, Number(total)));
  if (total !== undefined && said.width <= room) name.setVisible(false);
  else said.destroy();
}

/** The mark on a heading that fans its group out: the room it takes, and the lowest heading read upward that has it. */
export const CARET = { room: 17, beside: 34 } as const;

/** The plate of a heading, edged as the buttons are where a press on it does something here. */
export function drawPressPlate(g: Phaser.GameObjects.Graphics, at: Rect, edged = true): void {
  g.fillStyle(surface.ink.hex, 0.8).fillRoundedRect(at.x, at.y, at.width, at.height, 5);
  if (edged) g.lineStyle(1.5, surface.paper.hex, 0.55).strokeRoundedRect(at.x, at.y, at.width, at.height, 5);
}

/** Toward its cards: under a heading, or beside one read upward. */
export function drawCaret(g: Phaser.GameObjects.Graphics, x: number, y: number, to: "down" | "right"): void {
  g.fillStyle(signal.caution.hex, 1);
  if (to === "down") g.fillTriangle(x - 4, y - 3, x + 4, y - 3, x, y + 3);
  else g.fillTriangle(x - 3, y - 4, x + 3, y, x - 3, y + 4);
}

/** The count alone in `text` where `words` ("3 cards", "Upgrades 12") were cut off to fit: "3", never "3 ca…". Whether it was. */
function countInstead(text: Phaser.GameObjects.Text, words: string, group: StackGroup): boolean {
  // Named for the card it is attached to, whose name may end in a number: "Pyro 4.0".
  if (hostOfGroup(group) !== null) return false;
  const count = /^\d+|\d+$/.exec(words)?.[0];
  if (!count || text.text === words) return false;
  text.setText(count);
  return true;
}

/** The same read from the foot up, beside the cards. */
function drawHeadingBeside(ctx: BoardDrawContext, rect: Rect, { group, heading, sheet }: GroupPlace): void {
  const { scene } = ctx;
  const from = scene.children.list.length;
  const plate = scene.add.graphics();
  const fans = mayFan(ctx, group);
  drawPressPlate(plate, rect, fans);
  // Read from the foot up, the mark comes after the words: at the top.
  const caret = fans && rect.height >= CARET.beside ? CARET.room : 0;
  if (caret > 0) drawCaret(plate, rect.x + rect.width / 2, rect.y + CARET.room / 2 + 2, "right");
  const said: Rect = { ...rect, y: rect.y + caret, height: rect.height - caret };
  const words = scene.add
    .text(said.x + said.width / 2, said.y + said.height / 2, heading.words, {
      ...textStyle(typeRole.label, surface.paper.hex),
      fontStyle: "bold",
    })
    .setOrigin(0.5)
    .setAngle(-90);
  fitText(words, said.height - 8, typeRole.label.size);
  // Too low for the words.
  if (countInstead(words, heading.words, group)) words.setAngle(0);
  if (heading.ready !== undefined) readyBeside(scene, said, words, heading.ready, /(\d+)$/.exec(heading.words)?.[1]);
  headingStop(ctx, group, rect, { ...rect, x: rect.x - 8, width: rect.width + 12 }, sheet);
  const box = scene.add.container(0, 0, scene.children.list.slice(from));
  groupMotionOf(ctx.stacks).put(`heading:${group}`, { rect: { ...rect, height: HEADING, width: 1 }, angle: 0 }, box);
}

const boldLabel = (color: number) => ({ ...textStyle(typeRole.label, color), fontStyle: "bold" });
/** What Close takes besides its word, and the gap before it. */
const CLOSE_PAD = 20;
const CLOSE_GAP = 6;

/** The width `drawHeading` says everything in. */
function headingWants(ctx: BoardDrawContext, { group, heading }: GroupPlace, opened: boolean): number {
  const widthOf = (words: string): number => {
    const text = ctx.scene.add.text(0, 0, words, boldLabel(surface.paper.hex));
    const { width } = text;
    text.destroy();
    return width;
  };
  const caret = !opened && mayFan(ctx, group) ? CARET.room : 0;
  const ready = heading.ready === undefined ? 0 : widthOf(readyWords(heading.ready)) + 6;
  const note = heading.note ? widthOf(heading.note) + 9 : 0;
  const close = opened ? widthOf(t("board.playGroup.close")) + CLOSE_PAD + CLOSE_GAP : 0;
  return Math.ceil(4 + widthOf(heading.words) + ready + note + caret + close);
}

/** The group's name and count, which fans it out and folds it again, and Close while it is out. */
function drawHeading(
  ctx: BoardDrawContext,
  rect: Rect,
  { group, heading, sheet }: GroupPlace,
  opened: boolean,
  press: Rect = headingOverPress(rect),
): void {
  const { scene, stacks } = ctx;
  const from = scene.children.list.length;
  const middle = rect.y + rect.height / 2;
  const bold = boldLabel;
  // The mark that a press fans the group out, after the words.
  const fans = !opened && mayFan(ctx, group);
  let room = rect.width - 4 - (fans ? CARET.room : 0);
  let close: Rect | null = null;
  if (opened) {
    const plate = scene.add.graphics().fillStyle(surface.paper.hex, 1);
    const words = scene.add
      .text(rect.x + rect.width - 10, middle, t("board.playGroup.close"), bold(surface.ink.hex))
      .setOrigin(1, 0.5);
    close = { x: words.x - words.width - 10, y: rect.y - 3, width: words.width + CLOSE_PAD, height: rect.height + 2 };
    plate.fillRoundedRect(close.x, close.y, close.width, close.height, 3);
    room -= close.width + CLOSE_GAP;
  }
  const words = scene.add
    .text(rect.x + 2, middle, heading.words, bold(surface.paper.hex))
    .setOrigin(0, 0.5)
    .setShadow(0, 1, "#000000", 3);
  fitText(words, room, typeRole.label.size);
  countInstead(words, heading.words, group);
  let wide = words.width;
  const after = (text: string, color: number): Phaser.GameObjects.Text => {
    const note = scene.add
      .text(rect.x + 8 + wide, middle, text, bold(color))
      .setOrigin(0, 0.5)
      .setShadow(0, 1, "#000000", 3);
    wide += note.width + 6;
    return note;
  };
  if (heading.ready !== undefined) {
    // Whole or not at all: a cut-off ready count says nothing.
    const said = after(readyWords(heading.ready), signal.caution.hex);
    if (wide > room) {
      wide -= said.width + 6;
      said.destroy();
    }
  }
  // Measured before the note counts itself into `wide`.
  const left = room - 8 - wide;
  if (heading.note && left > 40) fitText(after(heading.note, ATTACK_INK), left, typeRole.label.size);
  if (fans) {
    const end = rect.x + 2 + Math.min(wide, room);
    const plate = scene.add.graphics();
    drawPressPlate(plate, { x: rect.x - 3, y: rect.y - 2, width: end + CARET.room - rect.x + 1, height: rect.height });
    drawCaret(plate, end + CARET.room / 2, middle - 1, "down");
    scene.children.moveBelow(plate, words);
  }
  const tall = { y: press.y, height: press.height };
  const named: Rect = { ...rect, width: Math.min(room, wide + 6) + (fans ? CARET.room : 0) };
  headingStop(ctx, group, named, { ...named, ...tall, width: Math.max(44, named.width) }, sheet);
  if (close)
    stripStop(ctx, `close:${group}`, close, { ...close, ...tall, x: close.x - 8, width: close.width + 12 }, () =>
      stacks.close(),
    );
  const box = scene.add.container(0, 0, scene.children.list.slice(from));
  groupMotionOf(stacks).put(`heading:${group}`, { rect: { ...rect, width: 1 }, angle: 0 }, box);
}

/** How hard the minions hit, in the heading: light red on the mat. */
const ATTACK_INK = 0xffb3a8;
