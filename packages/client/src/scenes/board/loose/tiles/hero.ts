/**
 * The player's side in picture tiles: the hero, framed apart from the allies beside it, and under them the rest in play,
 * a tile a card while they fit and a stack a group (`../stacks.ts`) once they do not.
 */

import { t } from "../../../../i18n/translate.js";
import { appSession } from "../../../../session.js";
import { ink, signal, surface, typeRole } from "../../../../tokens.js";
import { textStyle } from "../../../../ui/theme.js";
import { fitWrapped, McButton } from "../../../../ui/widgets.js";
import type { BoardModel, CharacterPanel } from "../../../../view/board-model.js";
import { dealtPileParts } from "../../../../view/dealt-pile.js";
import { CARD_ASPECT, isShortTable, rectsOverlap, type Rect } from "../../../../view/layout.js";
import { copyStackKey } from "../../../../view/loose-play-stacks.js";
import { lerp } from "../../../../view/motion-math.js";
import { playGroupFor } from "../../../../view/play-sheet-cards.js";
import { PLAY_GROUPS, type PlayGroup } from "../../../../view/play-sheet.js";
import type { StackGroup } from "../../../../view/stack-state.js";
import { ringDiameterFor } from "../../../../view/team-up-layout.js";
import { TEAM_UP_BLURB_SHORT } from "../../../../view/team-up-model.js";
import {
  ALLY_TILE,
  apartPlaces,
  CONTROLS,
  controlsRoom,
  groupsLeast,
  playPlaces,
  restTiles,
  SMALL_TILE,
  TABLET_REST_TILE,
  tileGrid,
  tileRows,
  TILE_GAP,
  type TileRows,
  type TileSize,
} from "../../../../view/tile-rows.js";
import { openCardStrip } from "../../card-strip.js";
import type { BoardDrawContext } from "../../context.js";
import { drawDealtPile } from "../../dealt-pile.js";
import { drawTeamUpRing } from "../../team-up-badge.js";
import { focusKey } from "../../selection.js";
import { drawFormCards, drawPlayAreaSort, drawSeparateDecks } from "../../zones.js";
import { drawGroupTile, usableNow } from "../group-tile.js";
import { drawBarePile } from "../piles.js";
import { choosingAmong, GROUP_NAMES, noteTab, scrollOf, stackOf, type Stack } from "../play-area.js";
import { drawGroupHeading, drawOpened, drawStack, HEADING, paintStrip, type StackedCard } from "../stacks.js";
import { drawPictureTile } from "./picture-tile.js";
import { wholeCard } from "./whole-card.js";

/** The first player token lies over the hero's top right corner, clear of the numbers at the left. */
const TOKEN = 30;
const LEAST_RING = 26;
/** The least a second deck, or a form card, is drawn in. */
const OWN_DECKS_LEAST = 64;
/** The least height of a stack under its heading: a lower place has a tile for the group. */
const LEAST_STACK = 34;
/** The narrowest its cards stand side by side; under this they fold into a stack. */
const GROUP_TILE: TileSize = { minWidth: 58, minHeight: LEAST_STACK, maxWidth: 400 };
const RING_CLEAR = { top: 24, foot: 42 } as const;

const TABLET_CONTROLS = 112;

/** A tablet's table, which has more room than the short ones that share these tiles. */
const isTablet = (ctx: BoardDrawContext): boolean =>
  (ctx.formFactor === "tabletPortrait" || ctx.formFactor === "tabletLandscape") &&
  !isShortTable(ctx.scene.scale.gameSize);

export function drawTileIdentity(ctx: BoardDrawContext, rect: Rect, model: BoardModel): void {
  const { me } = model;
  const seat = model.perspectiveId;
  // What the player put on the identity lies with the cards in play.
  const inRow = new Set(model.myPlayArea.map((panel) => panel.instanceId));
  const panel: CharacterPanel = { ...me, attachments: me.attachments.filter((one) => !inRow.has(one.instanceId)) };
  const token: Rect = { x: rect.x + rect.width - TOKEN + 6, y: rect.y - 6, width: TOKEN, height: TOKEN };
  const dealt = model.myDealt.length > 0 ? (dealtPileParts(rect, "card")?.rect ?? null) : null;
  const rings = ctx.teamUpRings;
  const worn = rings?.byPlayer.get(seat) ?? [];
  // Between the numbers along the top and the name plate.
  const diameter = Math.min(
    ringDiameterFor(true),
    rect.height - RING_CLEAR.top - RING_CLEAR.foot,
    (rect.width - 10) / Math.max(1, worn.length) - 3,
  );
  // On a tile too low for a ring, words stand for it.
  const badges = diameter >= LEAST_RING ? worn : [];
  const spots = badges.map((_badge, index): Rect => ({
    x: rect.x + 5 + index * (diameter + 3),
    y: rect.y + rect.height - RING_CLEAR.foot - diameter,
    width: diameter,
    height: diameter,
  }));
  drawPictureTile(ctx, rect, panel, {
    hero: true,
    keep: [...(model.firstPlayerId === seat ? [token] : []), ...(dealt ? [dealt] : []), ...spots],
    notes: [
      ...(rings?.waiting.has(seat) ? [TEAM_UP_BLURB_SHORT] : []),
      ...(badges.length < worn.length ? [t("controls.shortcut.teamUp")] : []),
      me.subtitle,
    ],
  });
  ctx.frame.tokenSpots.set(me.instanceId, token);
  // After the tile, so the pile and the ring take their own press.
  drawDealtPile(ctx, rect, "card", seat, model.myDealt);
  if (!rings) return;
  const radius = diameter / 2;
  spots.forEach((at, index) => {
    const badge = badges[index]!;
    const slot = { key: `${badge.key}@${me.instanceId}`, cx: at.x + radius, cy: at.y + radius, radius };
    drawTeamUpRing(ctx.scene, slot, badge, rings);
  });
}

export function drawTilePlayArea(ctx: BoardDrawContext, rect: Rect, model: BoardModel): void {
  const { me, myPiles } = ctx.zones;
  const stacks = new Map<PlayGroup, readonly Stack[]>(
    PLAY_GROUPS.map((kind) => [
      kind,
      stacksOf(
        ctx,
        model.myPlayArea.filter((panel) => playGroupFor(panel.cardType, panel.hp) === kind),
      ),
    ]),
  );
  // One arrow count at a time is spoken for the row the pad reads.
  ctx.frame.playAreaHeader.right = rect.x + rect.width;
  const tabs = new Map<string, string>();
  const allies = stacks.get("ally")!;
  const opened = ctx.opened?.group;
  const kinds = PLAY_GROUPS.filter((kind) => kind !== "ally" && kind !== opened && stacks.get(kind)!.length > 0);
  const others = kinds.flatMap((kind) => stacks.get(kind)!);
  // A hero who is a whole side of the table leaves the area to the cards.
  const apart = me !== null && !rectsOverlap(rect, me);
  const ownParts = model.formCards.length + (model.separateDecks.length > 0 ? 2 : 0);
  const controls = controlsRoom(rect, apart && allies.length > 0);
  const buttons = model.myPlayArea.length < 2 ? 0 : controls.width;
  // A second deck or a form card is on no sheet, so it keeps its place.
  const groupsWidth = groupsLeast(kinds.length);
  const needs = { width: ownParts > 0 ? OWN_DECKS_LEAST : groupsWidth, keep: ownParts > 0 };
  const places = apart ? apartPlaces(rect, myPiles, allies.length, others.length + ownParts, buttons, needs) : null;
  const { allies: allyArea, rest: under } = places ?? playPlaces(rect, me, myPiles);
  // The opened cards lie between the hero's row and the rest, or in the rest's place.
  const rest =
    opened === "ally" && myPiles ? { ...under, y: myPiles.y, height: rect.y + rect.height - myPiles.y } : under;
  if (opened) drawOpenedCards(ctx, model, opened);
  if (opened && rectsOverlap(rest, ctx.opened!.rect)) {
    drawRow(ctx, "ally", allyArea, allies, tileRows(allyArea, allies.length, ALLY_TILE), tabs);
    return;
  }
  if (opened !== "ally")
    drawRow(ctx, "ally", allyArea, allies, (apart ? tileGrid : tileRows)(allyArea, allies.length, ALLY_TILE), tabs);

  const own = drawControls(ctx, rest, places?.controls ?? null, model.myPlayArea.length, controls.sort);
  const room = drawOwnDecks(ctx, own, model, apart, groupsWidth);
  if (others.length === 0) {
    if (model.myPlayArea.length === 0) drawEmpty(ctx, room);
    return;
  }
  const cards = others.flatMap((stack) => [stack.front, ...stack.under]);
  // No room beside the allies or a second deck: they are on the "All" sheet.
  if (apart && room.width < Math.min(groupsWidth, own.width || 1)) {
    if (cards.some((panel) => usableNow(ctx, panel))) markUsable(ctx);
    return;
  }
  const layout = restTiles(
    room,
    kinds.map((kind) => ({ kind, count: stacks.get(kind)!.length })),
    !choosingAmong(ctx, cards),
    apart,
    isTablet(ctx) ? TABLET_REST_TILE : SMALL_TILE,
  );
  if (layout.mode === "cards") drawRow(ctx, kinds[0]!, room, others, layout.rows, tabs);
  else for (const { kind, rect: at } of layout.groups) drawFoldedGroup(ctx, at, kind, stacks.get(kind)!);
}

/** Every card of the opened group whole, copies too. */
function drawOpenedCards(ctx: BoardDrawContext, model: BoardModel, group: StackGroup): void {
  const cards = model.myPlayArea.filter((panel) => playGroupFor(panel.cardType, panel.hp) === group);
  drawOpened(ctx, group, cards.map(wholeCard), CARD_ASPECT);
}

/** The gold edge a group's tile has while a card in it can be used, on the button that stands for them all. */
function markUsable(ctx: BoardDrawContext): void {
  const all = ctx.frame.focusRects.get(focusKey({ kind: "playGroup", group: "ally" }));
  if (all) ctx.scene.add.graphics().lineStyle(2, signal.caution.hex, 1).strokeRect(all.x, all.y, all.width, all.height);
}

/**
 * Sort, and every card in play on one sheet: in `spot`, side by side or one over the other by its shape, or in a
 * column at the right end. Returns the room they leave.
 */
function drawControls(ctx: BoardDrawContext, rest: Rect, spot: Rect | null, cards: number, both: boolean): Rect {
  if (cards < 2) return rest;
  const { width } = controlsRoom(rest, false);
  const room = spot ?? { ...rest, x: rest.x + rest.width - width, width };
  // Two buttons in a tablet's tall row stay buttons, not columns as high as the mat.
  const place = isTablet(ctx) ? { ...room, height: Math.min(room.height, TABLET_CONTROLS) } : room;
  const across = place.width > CONTROLS;
  const all: Rect = !both
    ? place
    : across
      ? { ...place, width: Math.floor((place.width - TILE_GAP) / 2) }
      : { ...place, height: Math.floor((place.height - TILE_GAP) / 2) };
  const button = new McButton(ctx.scene, {
    kind: "secondary",
    label: t("board.playArea.allShort", { count: cards }),
    type: typeRole.label,
    rect: all,
    onClick: () => ctx.openPlaySheet?.("ally"),
  });
  ctx.frame.buttons.push(button);
  ctx.frame.focusRects.set(focusKey({ kind: "playGroup", group: "ally" }), all);
  if (!both) return rest;
  const sort: Rect = across
    ? { ...all, x: all.x + all.width + TILE_GAP }
    : { ...all, y: all.y + all.height + TILE_GAP };
  // Its press area runs from the first rect's top to the second's: its own.
  drawPlayAreaSort(ctx, sort, { ...sort, y: sort.y + sort.height }, sort, t("board.hand.sortShort"), null);
  return spot ? rest : { ...rest, width: rest.width - width - TILE_GAP };
}

/** The copies of one card lie together, wherever the Sort order put them; while the game asks among them, apart. */
function stacksOf(ctx: BoardDrawContext, panels: readonly CharacterPanel[]): readonly Stack[] {
  const apart = choosingAmong(ctx, panels);
  const byKey = new Map<string, number[]>();
  panels.forEach((panel, index) => {
    const key = (apart ? null : copyStackKey(panel)) ?? `one:${panel.instanceId}`;
    byKey.set(key, [...(byKey.get(key) ?? []), index]);
  });
  return [...byKey.values()].map((members) => stackOf(ctx, panels, members));
}

/** A card and its copies under it, on one tile. */
const paintCopies =
  ({ front, under, ready }: Stack) =>
  (ctx: BoardDrawContext, at: Rect): void => {
    drawPictureTile(ctx, at, front, { stack: { copies: 1 + under.length, ready } });
    coverCopies(ctx, at, front, under);
  };

function coverCopies(ctx: BoardDrawContext, at: Rect, front: CharacterPanel, under: readonly CharacterPanel[]): void {
  for (const { instanceId } of under) {
    ctx.frame.hitRects.set(instanceId, at);
    ctx.frame.stackedUnder.set(instanceId, front.instanceId);
  }
}

/** One group of the cards that are no allies: its heading, which opens the group, over its cards in a stack. */
function drawFoldedGroup(ctx: BoardDrawContext, rect: Rect, kind: PlayGroup, stacks: readonly Stack[]): void {
  const head: Rect = { ...rect, height: HEADING };
  const area: Rect = { ...rect, y: rect.y + HEADING, height: rect.height - HEADING };
  const cards = stacks.map((stack): StackedCard => ({
    id: stack.front.instanceId,
    paint: paintCopies(stack),
    paintStrip: (stackCtx, at, shown) => {
      const { front, under } = stack;
      const usable = [front, ...under].some((panel) => usableNow(ctx, panel));
      paintStrip(stackCtx, at, shown, { id: front.instanceId, art: front.art, dark: stack.ready === 0, usable });
      coverCopies(stackCtx, shown, front, under);
    },
  }));
  const tiles = tileRows(area, cards.length, GROUP_TILE, 1);
  if (
    area.height < LEAST_STACK ||
    (!drawStack(ctx, area, cards, { group: kind, kind: "plain", tiles }) && tiles.scrolls)
  )
    return drawGroupTile(ctx, rect, kind, t(GROUP_NAMES[kind]), stacks);
  if (tiles.rows === 1 && !tiles.scrolls) cards.forEach((card, index) => card.paint(ctx, tiles.slots[index]!));
  const count = stacks.reduce((sum, stack) => sum + 1 + stack.under.length, 0);
  drawGroupHeading(ctx, head, kind, count, false);
}

/** One row of tiles on the shared strip, which adds its drag, wheel, mask and counted arrows. */
function drawRow(
  ctx: BoardDrawContext,
  kind: PlayGroup,
  area: Rect,
  stacks: readonly Stack[],
  tiles: TileRows,
  tabs: Map<string, string>,
): void {
  if (stacks.length === 0) return;
  const asked = choosingAmong(
    ctx,
    stacks.flatMap(({ front, under }) => [front, ...under]),
  );
  if (kind === "ally" && !asked) {
    const cards = stacks.map((stack) => ({
      id: stack.front.instanceId,
      paint: paintCopies(stack),
    }));
    if (drawStack(ctx, area, cards, { group: kind, kind: "numbered", tiles })) return;
  }
  const { slots } = tiles;
  const scroll = scrollOf(ctx, kind);
  const strip = openCardStrip(ctx, scroll, area);
  const items = stacks.map(({ front, under }, index) => ({
    id: front.instanceId,
    slot: slots[index]!,
    under: under.map((panel) => panel.instanceId),
  }));
  strip.settle(area, items);
  const ready = stacks.map((stack) => stack.ready);
  scroll.setReady(ready);
  const scrolls = strip.draw(items, (rowCtx, at, index) => paintCopies(stacks[index]!)(rowCtx, at), {
    clip: { x: area.x - 3, y: area.y - 4, width: area.width + 6, height: area.height + 8 },
    chevrons: {
      key: kind === "ally" ? "playAreaChevron" : `playAreaChevron:${kind}`,
      look: "fade",
      outOfSight: {
        ready,
        cards: stacks.map((stack) => 1 + stack.under.length),
        drawn: (side, text) => {
          scroll.trackReady();
          noteTab(ctx, tabs, kind, side, text);
        },
      },
    },
  });
  if (!scrolls) scroll.trackReady(0);
}

/**
 * The hero's form cards and second decks at the left of the rest, or over it in a tall place; returns the room they
 * leave.
 */
function drawOwnDecks(ctx: BoardDrawContext, whole: Rect, model: BoardModel, apart: boolean, groups: number): Rect {
  const forms = model.formCards;
  const decks = model.separateDecks;
  const parts = forms.length + (decks.length > 0 ? 1 : 0);
  if (parts === 0) return whole;
  const over = apart && whole.height > 130 && whole.height > whole.width * 0.7;
  const rest = over ? { ...whole, height: Math.min(130, Math.round(whole.height * 0.48)) } : whole;
  const card = (rest.height - 28) / 1.4;
  const each = Math.min(
    // All of a place too narrow for the cards beside them too.
    (rest.width * (apart && rest.width * 0.45 < groups ? 1 : 0.55)) / parts,
    Math.max(56, decks.some((deck) => deck.hasDiscard) ? card * 2 + 6 : card * 1.4),
  );
  const width = Math.round(lerp(each * parts + TILE_GAP * (parts - 1), rest.width, ctx.formFan.t));
  const column = (width - TILE_GAP * (parts - 1)) / parts;
  const at = (index: number): Rect => ({ ...rest, x: rest.x + index * (column + TILE_GAP), width: column });
  forms.forEach((group, index) => drawFormCards(ctx, at(index), group, surface.paper.hex));
  if (decks.length > 0)
    drawSeparateDecks(ctx, at(forms.length), decks, model.perspectiveId, surface.paper.hex, {
      pile: drawBarePile,
      discardName: t("board.pile.loose.used"),
    });
  if (over) {
    const y = rest.y + rest.height + TILE_GAP;
    return { ...whole, y, height: whole.y + whole.height - y };
  }
  const x = rest.x + width + TILE_GAP;
  return { ...rest, x, width: Math.max(0, rest.x + rest.width - x) };
}

function drawEmpty(ctx: BoardDrawContext, room: Rect): void {
  const theirs = appSession().store.state.peekSeat !== null;
  if (theirs || room.width < 80) return;
  const hint = ctx.scene.add
    .text(room.x + room.width / 2, room.y + room.height / 2, t("board.playArea.empty"), {
      ...textStyle(typeRole.body, surface.paper.hex, ink.meta),
      align: "center",
    })
    .setOrigin(0.5);
  fitWrapped(hint, room.width - 12, 3, typeRole.body.size);
}
