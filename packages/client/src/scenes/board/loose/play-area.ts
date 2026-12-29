/**
 * The player's cards in play, lying bare (`view/loose-play-area.ts` places them): each group behind its own heading,
 * with the hero's form cards and second decks in a column at the left end, beside the hero. Sorts, targets and takes focus as the panel
 * table's play area does (`../zones.ts#drawPlayArea`). Too many to lie whole, they are groups that fan out (`card-group.ts`).
 */

import { ownArt } from "../card-lift.js";
import type { InstanceId } from "@mc/engine";
import { t, tPlural } from "../../../i18n/translate.js";
import { appSession } from "../../../session.js";
import { ink, signal, surface, typeRole } from "../../../tokens.js";
import { onTap } from "../../../ui/tap.js";
import { textStyle } from "../../../ui/theme.js";
import { fitText, fitTight, fitWrapped, label } from "../../../ui/widgets.js";
import type { BoardModel, CharacterPanel } from "../../../view/board-model.js";
import { CARD_ASPECT, type Rect } from "../../../view/layout.js";
import {
  LOOSE_PLAY_HEADER,
  looseColumnCardHeight,
  loosePlayAreaLayout,
  looseSideColumnWidth,
  type LooseEntry,
  type LooseLane,
  type LoosePlayAreaLayout,
} from "../../../view/loose-play-area.js";
import { copyStackKey, frontCopy } from "../../../view/loose-play-stacks.js";
import { playAreaHeaderLayout } from "../../../view/play-area-header.js";
import { handSink, raisedHandTop } from "../../../view/loose-hand.js";
import {
  FORM_PEEK,
  FORM_ROW_FOOTER,
  FORM_ROW_HEADER,
  formColumnWidth,
  separateColumnWidth,
} from "../../../view/play-area-row.js";
import { payingCards } from "../../../view/pay-on-table.js";
import type { PaymentSourceView } from "../../../view/payment-model.js";
import { playGroupFor } from "../../../view/play-sheet-cards.js";
import { isPlayGroup, PLAY_GROUPS, type PlayGroup } from "../../../view/play-sheet.js";
import { drawCharacter } from "../character-panel.js";
import type { BoardDrawContext } from "../context.js";
import { drawPayMark } from "../hand.js";
import { focusKey, looseDimAlpha } from "../selection.js";
import { drawFormCards, drawPlayAreaSort, drawSeparateDecks, measureLabel } from "../zones.js";
import { drawAttachmentEdges } from "./attachment-edges.js";
import { drawBarePile } from "./piles.js";
import { firstCard, layOverCampaignRow } from "../../../view/campaign-row.js";
import { gearPlaces, PLAY_READ } from "../../../view/card-group.js";
import { drawCampaignTiles } from "./campaign-cards.js";
import { CARET, drawCaret, drawCardGroup, drawPressPlate, mayFan, pressGroup } from "./card-group.js";
import { readyCount, readyOfWords, readyWords } from "../../../view/ready-count.js";
import { playItem } from "./group-items.js";
import { slidesAs } from "../slide-tag.js";
import { strikeStack } from "./struck-card.js";

/** The name over a second deck's piles (`drawSeparateDecks`), and the room between two piles or fanned cards. */
const DECK_HEADING = 14;
const PILE_GAP = 6;
/** The most a character's health strip takes of the foot of its card (`drawCharacter`). */
const HP_STRIP = 20;

const GROUP_NAMES = {
  ally: "board.playGroup.ally",
  support: "board.playGroup.support",
  upgrade: "board.playGroup.upgrade",
  campaign: "board.playGroup.campaign",
  other: "board.playGroup.other",
} as const;

/** Each group's cards, in the order the Sort setting gives them. */
type Groups = ReadonlyMap<PlayGroup, readonly CharacterPanel[]>;

/** A card in play with the copies that lie under it. */
interface Stack {
  readonly front: CharacterPanel;
  readonly under: readonly CharacterPanel[];
  readonly ready: number;
}

export function drawLoosePlayArea(ctx: BoardDrawContext, rect: Rect, table: BoardModel): void {
  // The campaign's cards may lie on the hero's side already (`campaign-cards.ts`).
  const model = {
    ...table,
    myPlayArea: table.myPlayArea.filter((panel) => !ctx.frame.laidAside.has(panel.instanceId)),
  };
  const groups: Groups = new Map(
    PLAY_GROUPS.map((kind) => [kind, model.myPlayArea.filter((panel) => playGroupFor(panel) === kind)]),
  );
  const standard = ctx.standardZones.playArea;
  const campaign = groups.get("campaign")!;
  const filled = PLAY_GROUPS.filter((kind) => groups.get(kind)!.length > 0);
  const played = filled.filter((kind) => kind !== "campaign");
  const layoutIn = (area: Rect, kinds: readonly PlayGroup[], mayFold: boolean): LoosePlayAreaLayout =>
    loosePlayAreaLayout({
      area,
      groups:
        kinds.length > 0
          ? kinds.map((kind) => ({
              kind,
              cards: groups
                .get(kind)!
                .map((panel) => ({ stack: copyStackKey(panel), attachments: panel.attachments.length })),
            }))
          : firstCard(campaign.length),
      cardScale: ctx.tableScale,
      standard: standard ? { ...area, height: standard.height - rect.height + area.height } : undefined,
      fold:
        mayFold &&
        !choosingAmong(
          ctx,
          kinds.flatMap((kind) => groups.get(kind)!),
        ),
    });
  const under = (x: number, width: number): Rect => ({ x, y: rect.y + 2, width, height: rect.height - 4 });
  // A group whose cards have all left for the hero's side folds.
  const out = ctx.stacks.opened;
  const opened = isPlayGroup(out) && groups.get(out)!.length > 0;
  if (isPlayGroup(out) && !opened) ctx.stacks.fold();
  const lay = (area: Rect, mayFold: boolean) =>
    layOverCampaignRow(area, { count: campaign.length, opened }, (at, which) =>
      which === "all" ? layoutIn(at, filled, mayFold) : layoutIn(at, played, false),
    );
  // The column is measured with copies apart, or a choice, which parts them, would move it and the cards beside it.
  const room = drawSideColumn(ctx, rect, model, (x, width) => lay(under(x, width), false).layout.cardHeight);
  const inner = under(room.inner.x, room.inner.width);
  const { layout, row } = lay(inner, true);
  // The cards lie as groups that fan out once one of them is out, or once they cannot all lie whole.
  const grouped = opened || layout.mode === "crowded";
  drawHeaderLine(ctx, room.head, inner, model, grouped ? null : layout.end);
  const paying = payingCards(ctx.controller.paymentView()?.tableSources ?? []);
  if (row) drawCampaignTiles(ctx, row.tiles, campaign);
  if (row ? played.length === 0 : model.myPlayArea.length === 0) {
    ctx.playAreaShuffle.reset();
    const empty = row?.rest ?? inner;
    const hint = ctx.scene.add
      .text(empty.x + empty.width / 2, empty.y + empty.height / 2, t("board.playArea.empty"), {
        ...textStyle(typeRole.body, surface.paper.hex, ink.meta),
        align: "center",
      })
      .setOrigin(0.5);
    fitWrapped(hint, empty.width - 12, 3, typeRole.body.size);
    return;
  }
  if (grouped) {
    const top = LOOSE_PLAY_HEADER - 2;
    drawGroupedPlayArea(ctx, { ...inner, y: inner.y + top, height: inner.height - top }, groups);
    return;
  }
  for (const kind of PLAY_GROUPS)
    ctx.stacks.lies(
      kind,
      groups.get(kind)!.map((panel) => panel.instanceId),
      false,
    );
  for (const head of layout.heads) drawHeading(ctx, head.rect, head.kind, groups.get(head.kind)!);
  // A step of the Sort order slides each card to its new place.
  const places = new Map<string, number>();
  for (const lane of layout.lanes) drawLane(ctx, lane, groups, places, paying);
  ctx.playAreaShuffle.drawn(places, ctx.scene.time.now);
}

function drawGroupedPlayArea(ctx: BoardDrawContext, area: Rect, groups: Groups): void {
  ctx.playAreaShuffle.reset();
  const paying = payingCards(ctx.controller.paymentView()?.tableSources ?? []);
  const { opened } = ctx.stacks;
  const held = PLAY_GROUPS.map((group) => ({ group, count: groups.get(group)!.length })).filter(
    ({ count }) => count > 0,
  );
  const out = held.find(({ group }) => group === opened)?.group ?? null;
  for (const { group, rect } of gearPlaces(
    area,
    held,
    out,
    ["ally", "support"],
    ctx.cardGroups?.alliesWhole ? PLAY_READ : undefined,
  )) {
    const panels = groups.get(group)!;
    drawCardGroup(
      ctx,
      panels.map((panel) => playItem(panel, paying.get(panel.instanceId))),
      {
        group,
        area: rect,
        aspect: CARD_ASPECT,
        numbered: group === "ally",
        readable: PLAY_READ,
        heading: {
          words: `${t(GROUP_NAMES[group])} ${panels.length}`,
          ready: readyCount(panels),
          beside: group !== out,
        },
        sheet: () => ctx.openPlaySheet?.(group),
      },
    );
  }
}

/** Whether the game is asking to choose among these cards, so each copy has to lie where it can be chosen. */
function choosingAmong(ctx: BoardDrawContext, cards: BoardModel["myPlayArea"]): boolean {
  const { controller } = ctx;
  if (controller.selection.kind === "idle" && controller.pickIds() === null) return false;
  const wanted = new Set<InstanceId>(controller.pickIds() ?? []);
  for (const stop of controller.focusOrder()) if (stop.kind === "card") wanted.add(stop.instanceId);
  return cards.some(
    (panel) => wanted.has(panel.instanceId) || panel.attachments.some((at) => wanted.has(at.instanceId)),
  );
}

function stackOf(ctx: BoardDrawContext, panels: readonly CharacterPanel[], members: readonly number[]): Stack {
  const copies = members.map((index) => panels[index]!);
  const front = frontCopy(
    copies.map((panel) => ({
      ready: !panel.exhausted,
      usable: ctx.marks?.usableAbilities.has(panel.instanceId) ?? false,
    })),
  );
  return {
    front: copies[front]!,
    under: copies.filter((_panel, at) => at !== front),
    ready: readyCount(copies),
  };
}

/** The line over the cards (whose they are, how many, Sort), or the column at the right end that stands in for it. */
function drawHeaderLine(ctx: BoardDrawContext, rect: Rect, inner: Rect, model: BoardModel, end: Rect | null): void {
  const { scene } = ctx;
  const whose = t(appSession().store.state.peekSeat !== null ? "board.playArea.theirs" : "board.playArea.yours");
  const order = t(`board.playArea.sort.${appSession().settings.playAreaOrder}`);
  const words = t("board.playArea.sort", { order });
  const cards = model.myPlayArea.length;
  if (end) {
    const caption = label(scene, end.x, end.y + 4, whose, typeRole.label, surface.paper.hex, ink.label);
    fitWrapped(caption, end.width, 2, typeRole.label.size);
    // The column stands at the right end: the pad's layer marker stays short of it, off the first cards.
    ctx.frame.playAreaHeader.right = end.x;
    ctx.frame.playAreaHeader.captionRight = end.x;
    if (cards === 0) return;
    const chip: Rect = { x: end.x, y: end.y + end.height / 2 - 22, width: end.width, height: 44 };
    // The button's press area runs from the first rect's top to the second's: its own.
    drawPlayAreaSort(ctx, chip, { ...chip, y: chip.y + chip.height }, chip, words.replace(": ", ":\n"), null);
    return;
  }
  const caption = label(scene, rect.x + 8, rect.y + 4, whose, typeRole.label, surface.paper.hex, ink.label);
  fitText(caption, inner.width, typeRole.label.size);
  // A second deck's column pushes the caption right, and the pad's layer marker goes past it.
  ctx.frame.playAreaHeader.captionRight = caption.x + caption.width + 8;
  ctx.frame.playAreaHeader.right = inner.x + inner.width;
  if (cards === 0) return;
  const top: Rect = { ...inner, y: inner.y + LOOSE_PLAY_HEADER };
  const header = playAreaHeaderLayout({
    rect,
    inner: top,
    compact: false,
    cards,
    sortWords: measureLabel(scene, words),
    countWords: null,
    captionRight: caption.x + caption.width,
  });
  ctx.frame.playAreaHeader.right = header.right;
  if (header.sort) drawPlayAreaSort(ctx, rect, top, header.sort, words, null);
}

/** The lowest heading whose words are read upward along it. */
const READ_UPWARD = 80;

/** A group's heading, read bottom to top beside its cards: its name and count, and how many are ready. */
function drawHeading(ctx: BoardDrawContext, rect: Rect, kind: PlayGroup, panels: readonly CharacterPanel[]): void {
  const { scene } = ctx;
  const ready = readyCount(panels);
  const g = scene.add.graphics();
  const fans = mayFan(ctx, kind);
  drawPressPlate(g, rect, fans);
  // The mark at the top, past the end of the words that are read upward.
  const caret = fans && rect.height >= READ_UPWARD ? CARET.room : 0;
  if (caret > 0) drawCaret(g, rect.x + rect.width / 2, rect.y + CARET.room / 2 + 2, "right");
  const style = (color: number): Phaser.Types.GameObjects.Text.TextStyle => ({
    ...textStyle(typeRole.label, color),
    fontStyle: "bold",
  });
  const cx = rect.x + rect.width / 2;
  const cy = rect.y + rect.height / 2;
  const name = `${t(GROUP_NAMES[kind])} ${panels.length}`;
  if (rect.height < READ_UPWARD) {
    // Too short to read along: the group's name, its count and the ready count, one under another.
    const named = rect.height >= 56;
    if (named) {
      const title = scene.add.text(cx, cy - 16, t(GROUP_NAMES[kind]), style(surface.paper.hex)).setOrigin(0.5);
      const whole = title.text;
      fitTight(title, rect.width - 4, typeRole.label.size);
      // "Supports" is a few pixels too wide at the smallest size: drawn narrower, since "Suppo..." names no group.
      if (title.text !== whole) title.setText(whole).setScale(Math.min(1, (rect.width - 4) / title.width), 1);
    }
    // The ready count only with its word: a bare second number under the group's size reads as nothing.
    const said = scene.add.text(cx, cy, readyOfWords(ready, panels.length), style(signal.caution.hex)).setOrigin(0.5);
    const fits = said.width <= rect.width - 4 && rect.height >= (named ? 40 : 20);
    if (fits) said.setY(named ? cy + 6 : cy);
    else {
      said.destroy();
      scene.add.text(cx, cy, String(panels.length), style(surface.paper.hex)).setOrigin(0.5);
    }
  } else {
    const lines = [
      scene.add.text(cx - 9, cy + caret / 2, name.toUpperCase(), style(surface.paper.hex)),
      scene.add.text(cx + 9, cy + caret / 2, readyWords(ready), style(signal.caution.hex)),
    ];
    for (const line of lines) {
      line.setOrigin(0.5).setAngle(-90);
      fitText(line, rect.height - 10 - caret, typeRole.label.size);
    }
  }
  const zone = scene.add.zone(rect.x, rect.y, rect.width, rect.height).setOrigin(0, 0);
  zone.setInteractive({ useHandCursor: true });
  onTap(zone, () => pressGroup(ctx, kind, () => ctx.openPlaySheet?.(kind)), `playGroup:${kind}`);
  ctx.frame.focusRects.set(focusKey({ kind: "playGroup", group: kind }), rect);
}

/** One lane's cards, each where the layout put it or on its way there. */
function drawLane(
  ctx: BoardDrawContext,
  lane: LooseLane,
  groups: Groups,
  places: Map<string, number>,
  paying: ReadonlyMap<InstanceId, PaymentSourceView>,
): void {
  const now = ctx.scene.time.now;
  for (const entry of lane.entries) {
    const stack = stackOf(ctx, groups.get(entry.kind)!, entry.members);
    const id = stack.front.instanceId;
    const x = ctx.playAreaShuffle.xFor(id, entry.slot.x, now);
    places.set(id, x);
    const at = { ...entry.slot, x };
    const from = ctx.scene.children.list.length;
    drawStackBacks(ctx, at, stack);
    const front = ctx.scene.children.list.length;
    drawPlayCard(ctx, at, stack, entry, at.x - entry.slot.x);
    const under = stack.under.map((panel) => panel.instanceId);
    strikeStack(ctx, id, under, at, from);
    slidesAs(ctx.scene, from, id);
    const pays = paying.get(id);
    if (pays) {
      // Clear of the health strip along a character's foot.
      drawPayMark(ctx, at, pays, stack.front.hp === null ? 0 : HP_STRIP);
      ctx.frame.paysInRow.add(pays.instanceId);
    }
    ownArt(ctx.frame, ctx.scene, id, front);
    if (stack.under.length === 0) ctx.frame.inPlay.set(id, ctx.scene.children.list.slice(from));
    // A copy under the top card is found where its stack lies.
    for (const panel of stack.under) {
      ctx.frame.hitRects.set(panel.instanceId, at);
      ctx.frame.stackedUnder.set(panel.instanceId, id);
    }
  }
}

/** The edges of the copies under a card, showing above and to the right of it. */
function drawStackBacks(ctx: BoardDrawContext, card: Rect, stack: Stack): void {
  const backs = Math.min(2, stack.under.length);
  const g = ctx.scene.add.graphics();
  for (let step = backs; step >= 1; step -= 1) {
    const at = { x: card.x + step * 3, y: card.y - step * 2, width: card.width, height: card.height };
    g.fillStyle(surface.parchment.hex, 1).fillRoundedRect(at.x, at.y, at.width, at.height, 8);
    g.lineStyle(2, surface.ink.hex, 1).strokeRoundedRect(at.x, at.y, at.width, at.height, 8);
  }
}

/**
 * The form cards and second decks in their column at the left end, beside the hero; returns the room left for the
 * cards, and the rect the line over them is placed in.
 */
function drawSideColumn(
  ctx: BoardDrawContext,
  rect: Rect,
  model: BoardModel,
  /** How tall a card in play lies with the cards' room starting at `x`. */
  inPlay: (x: number, width: number) => number,
): { inner: Rect; head: Rect } {
  const groups = model.formCards;
  const hasDecks = model.separateDecks.length > 0;
  const rows = model.separateDecks.length + groups.length;
  if (rows === 0)
    return { inner: { x: rect.x + 4, y: rect.y, width: rect.width - 8, height: rect.height }, head: rect };
  const height = rect.height - LOOSE_PLAY_HEADER - 2;
  const widest = Math.max(0, ...groups.map((group) => group.cards.length));
  const wanted =
    groups.length > 0
      ? formColumnWidth(rect.width, height, widest, rows, ctx.tableScale, ctx.formFan.t)
      : separateColumnWidth(rect.width, height, ctx.tableScale);
  const gap = 10;
  const widthFor = (most: number): number => looseSideColumnWidth(rect.width, Math.min(wanted, most), gap);
  // The column's own headings read on one line with the play area's.
  const top = rect.y + 4;
  const hand = ctx.standardZones.hand;
  const sink = hand ? handSink(ctx.settledZones.hand.height, hand.height, ctx.cardScale) : 1;
  const clear = hand ? raisedHandTop(hand, ctx.scene.scale.gameSize.height, sink) - 4 : rect.y + rect.height;
  const left = rect.x + 4 + widthFor(wanted) + gap;
  // Two decks with no discard of their own (Labor and Gift) stand side by side, or each would be half the size.
  const decks = model.separateDecks;
  const across = groups.length === 0 && decks.every((deck) => !deck.hasDiscard) ? Math.max(1, decks.length) : 1;
  const cardHeight = looseColumnCardHeight({
    inPlay: inPlay(left, rect.x + rect.width - 4 - left),
    top,
    bottom: Math.min(rect.y + rect.height - 2, clear),
    rows: [
      ...groups.map((group) => FORM_ROW_HEADER + (group.cards.length > 1 ? FORM_ROW_FOOTER : 0)),
      ...decks.slice(across - 1).map(() => DECK_HEADING),
    ],
    gap: 8,
  });
  const cardWidth = cardHeight * CARD_ASPECT;
  // A form stack shows an edge of each card behind the front one; a deck with a discard stands beside it.
  const widestHeld = Math.max(
    decks.some((deck) => deck.hasDiscard)
      ? cardWidth * 2 + PILE_GAP
      : hasDecks
        ? across * (cardWidth + PILE_GAP) - PILE_GAP
        : 0,
    groups.length > 0 ? cardWidth * (1 + FORM_PEEK * (widest - 1)) : 0,
  );
  const fanned = widest * cardWidth + (widest - 1) * PILE_GAP;
  const width = widthFor(ctx.formFan.t > 0 && widest > 1 ? Math.max(widestHeld, fanned) : Math.ceil(widestHeld));
  const column: Rect = { x: rect.x + 4, y: top, width, height: rect.height - 6 };
  const inner: Rect = {
    x: column.x + width + gap,
    y: rect.y,
    width: rect.width - 8 - width - gap,
    height: rect.height,
  };
  // Each row is only as tall as its cards are in this width, so they stay at the top of the column.
  const within = (most: number): number => Math.min(cardHeight, Math.floor(most / CARD_ASPECT));
  const formHeight = ctx.formFan.t > 0 ? cardHeight : within(width / (1 + FORM_PEEK * Math.max(0, widest - 1)));
  const deckWidth = (width - (across - 1) * PILE_GAP) / across;
  const deckHeight = within(decks.some((deck) => deck.hasDiscard) ? (width - PILE_GAP) / 2 : deckWidth);
  let y = column.y;
  for (const group of groups) {
    const rowHeight = FORM_ROW_HEADER + formHeight + (group.cards.length > 1 ? FORM_ROW_FOOTER : 0);
    drawFormCards(ctx, { ...column, y, height: rowHeight }, group, surface.paper.hex);
    y += rowHeight + 8;
  }
  // One call a column of decks, so each column's piles are its own.
  for (let at = 0; at < across && hasDecks; at += 1) {
    const held = across > 1 ? decks.slice(at, at + 1) : decks;
    const place: Rect = {
      x: column.x + at * (deckWidth + PILE_GAP),
      y,
      width: deckWidth,
      height: held.length * (DECK_HEADING + deckHeight) + (held.length - 1) * 8,
    };
    drawSeparateDecks(ctx, place, held, model.perspectiveId, surface.paper.hex, {
      pile: drawBarePile,
      discardName: t("board.pile.loose.used"),
    });
  }
  return { inner, head: { ...rect, x: inner.x - 4, width: inner.width + 8 } };
}

/** One card in play: its attachments as edges where the layout made room, and its counters on a badge at its corner. */
function drawPlayCard(
  ctx: BoardDrawContext,
  slot: Rect,
  stack: Stack,
  entry: LooseEntry,
  /** How far the card is drawn from where the layout put it. */
  moved: number,
): void {
  const panel = stack.front;
  const id = panel.instanceId;
  // The badge says the counters, so the card draws no strip for them.
  const bare: CharacterPanel = { ...panel, counters: [] };
  const room = entry.edgeRoom && { ...entry.edgeRoom, x: entry.edgeRoom.x + moved };
  const tucked = room !== null && drawAttachmentEdges(ctx, slot, panel.attachments, room, id);
  drawCharacter(ctx, slot, bare, { shape: "card", attachmentsElsewhere: tucked, exhaustTilt: true });
  drawCounterBadges(ctx, slot, panel);
  const copies = 1 + stack.under.length;
  if (copies === 1) return;
  // With nothing to use on it a press fans the group out, where every copy lies on its own, rather than the top card alone.
  if (!ctx.marks?.usableAbilities.has(id)) {
    const sheet = (): void => ctx.openPlaySheet?.(entry.kind);
    ctx.frame.cardActivate.set(id, () => pressGroup(ctx, entry.kind, sheet));
  }
  const dim = looseDimAlpha(ctx.controller.selection, id);
  drawPlate(ctx, slot.x + 2, slot.y + 2, `×${copies}`, surface.ink.hex, surface.paper.hex, dim);
  if (stack.ready > 0 && stack.ready < copies) {
    const words = `${stack.ready} ${tPlural("board.playArea.ready", stack.ready)}`;
    drawPlate(ctx, slot.x + 2, slot.y + 28, words, surface.paper.hex, surface.ink.hex, dim, slot.width - 4);
  }
}

/** A small plate of words on a card. */
function drawPlate(
  ctx: BoardDrawContext,
  x: number,
  y: number,
  words: string,
  fill: number,
  color: number,
  dim: number,
  maxWidth = 200,
): void {
  const { scene } = ctx;
  const g = scene.add.graphics();
  const text = scene.add.text(0, 0, words, { ...textStyle(typeRole.label, color, dim), fontStyle: "bold" });
  fitText(text, maxWidth - 10, typeRole.label.size);
  const width = Math.ceil(text.width) + 10;
  g.fillStyle(fill, dim).fillRoundedRect(x, y, width, 22, 6);
  g.lineStyle(2, color, dim).strokeRoundedRect(x, y, width, 22, 6);
  scene.children.bringToTop(text);
  text.setPosition(x + 5, y + (22 - text.height) / 2);
}

/**
 * Counters as a small number badge inside the card's top right, one per kind: what the card (each card of a stack)
 * holds. The kind is named by the card's hover and Inspect. Under the status marks where the card has any.
 */
export function drawCounterBadges(ctx: BoardDrawContext, card: Rect, panel: CharacterPanel): void {
  const { scene } = ctx;
  const dim = looseDimAlpha(ctx.controller.selection, panel.instanceId);
  const marked = panel.statuses.length > 0 || (panel.retaliate ?? 0) > 0;
  let y = card.y + (marked ? 36 : 3);
  for (const counter of panel.counters) {
    const number = scene.add
      .text(0, 0, String(counter.count), textStyle(typeRole.stat, surface.ink.hex, dim))
      .setOrigin(0.5);
    const badge: Rect = { x: card.x + card.width - 33, y, width: 30, height: 28 };
    const g = scene.add.graphics();
    g.fillStyle(signal.caution.hex, dim).fillRoundedRect(badge.x, badge.y, badge.width, badge.height, 14);
    g.lineStyle(2, surface.ink.hex, dim).strokeRoundedRect(badge.x, badge.y, badge.width, badge.height, 14);
    fitText(number, badge.width - 6, typeRole.stat.size);
    scene.children.bringToTop(number);
    number.setPosition(badge.x + badge.width / 2, badge.y + badge.height / 2);
    y += badge.height + 3;
  }
}
