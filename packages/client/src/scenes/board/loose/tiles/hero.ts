/**
 * The player's side in picture tiles: the hero, framed apart from the allies beside it, and under them the rest in play,
 * a tile a card while they fit and a tile a group (`../group-tile.ts`) once they do not.
 */

import { t } from "../../../../i18n/translate.js";
import { appSession } from "../../../../session.js";
import { ink, surface, typeRole } from "../../../../tokens.js";
import { textStyle } from "../../../../ui/theme.js";
import { fitWrapped, McButton } from "../../../../ui/widgets.js";
import type { BoardModel, CharacterPanel } from "../../../../view/board-model.js";
import { dealtPileParts } from "../../../../view/dealt-pile.js";
import type { Rect } from "../../../../view/layout.js";
import { copyStackKey } from "../../../../view/loose-play-stacks.js";
import { lerp } from "../../../../view/motion-math.js";
import { playGroupFor } from "../../../../view/play-sheet-cards.js";
import { PLAY_GROUPS, type PlayGroup } from "../../../../view/play-sheet.js";
import { ringDiameterFor } from "../../../../view/team-up-layout.js";
import { TEAM_UP_BLURB_SHORT } from "../../../../view/team-up-model.js";
import { ALLY_TILE, playPlaces, restTiles, tileRows, TILE_GAP } from "../../../../view/tile-rows.js";
import { openCardStrip } from "../../card-strip.js";
import type { BoardDrawContext } from "../../context.js";
import { drawDealtPile } from "../../dealt-pile.js";
import { drawTeamUpRing } from "../../team-up-badge.js";
import { focusKey } from "../../selection.js";
import { drawFormCards, drawPlayAreaSort, drawSeparateDecks } from "../../zones.js";
import { drawGroupTile } from "../group-tile.js";
import { drawBarePile } from "../piles.js";
import { choosingAmong, GROUP_NAMES, noteTab, scrollOf, stackOf, type Stack } from "../play-area.js";
import { drawPictureTile } from "./picture-tile.js";

/** The first player token lies over the hero's top right corner, clear of the numbers at the left. */
const TOKEN = 30;
const LEAST_RING = 26;
const CONTROLS = 46;
/** Under this the two controls stand side by side. */
const LEAST_CONTROL = 28;
const RING_CLEAR = { top: 24, foot: 42 } as const;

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
  const { allies: allyArea, rest } = playPlaces(rect, me, myPiles);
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
  drawRow(ctx, "ally", allyArea, allies, tileRows(allyArea, allies.length, ALLY_TILE).slots, tabs);

  const room = drawOwnDecks(ctx, drawControls(ctx, rest, model.myPlayArea.length), model);
  const kinds = PLAY_GROUPS.filter((kind) => kind !== "ally" && stacks.get(kind)!.length > 0);
  const others = kinds.flatMap((kind) => stacks.get(kind)!);
  if (others.length === 0) {
    if (model.myPlayArea.length === 0) drawEmpty(ctx, room);
    return;
  }
  const cards = others.flatMap((stack) => [stack.front, ...stack.under]);
  const layout = restTiles(
    room,
    kinds.map((kind) => ({ kind, count: stacks.get(kind)!.length })),
    !choosingAmong(ctx, cards),
  );
  if (layout.mode === "cards") drawRow(ctx, kinds[0]!, room, others, layout.rows.slots, tabs);
  else
    for (const { kind, rect: at } of layout.groups)
      drawGroupTile(ctx, at, kind, t(GROUP_NAMES[kind]), stacks.get(kind)!);
}

/** Sort, and every card in play on one sheet, in a column at the right end; returns the room they leave. */
function drawControls(ctx: BoardDrawContext, rest: Rect, cards: number): Rect {
  if (cards < 2) return rest;
  const stackedHeight = Math.floor((rest.height - TILE_GAP) / 2);
  const stacked = stackedHeight >= LEAST_CONTROL;
  const height = stacked ? stackedHeight : rest.height;
  const taken = stacked ? CONTROLS : CONTROLS * 2 + TILE_GAP;
  const all: Rect = { x: rest.x + rest.width - taken, y: rest.y, width: CONTROLS, height };
  const button = new McButton(ctx.scene, {
    kind: "secondary",
    label: t("board.playArea.allShort", { count: cards }),
    type: typeRole.label,
    rect: all,
    onClick: () => ctx.openPlaySheet?.("ally"),
  });
  ctx.frame.buttons.push(button);
  ctx.frame.focusRects.set(focusKey({ kind: "playGroup", group: "ally" }), all);
  const sort: Rect = stacked ? { ...all, y: rest.y + height + TILE_GAP } : { ...all, x: all.x + CONTROLS + TILE_GAP };
  // Its press area runs from the first rect's top to the second's: its own.
  drawPlayAreaSort(ctx, sort, { ...sort, y: sort.y + height }, sort, t("board.hand.sortShort"), null);
  return { ...rest, width: rest.width - taken - TILE_GAP };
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

/** One row of tiles on the shared strip, which adds its drag, wheel, mask and counted arrows. */
function drawRow(
  ctx: BoardDrawContext,
  kind: PlayGroup,
  area: Rect,
  stacks: readonly Stack[],
  slots: readonly Rect[],
  tabs: Map<string, string>,
): void {
  if (stacks.length === 0) return;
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
  const scrolls = strip.draw(
    items,
    (rowCtx, at, index) => {
      const { front, under } = stacks[index]!;
      drawPictureTile(rowCtx, at, front, { stack: { copies: 1 + under.length, ready: ready[index]! } });
      for (const panel of under) {
        rowCtx.frame.hitRects.set(panel.instanceId, at);
        rowCtx.frame.stackedUnder.set(panel.instanceId, front.instanceId);
      }
    },
    {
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
    },
  );
  if (!scrolls) scroll.trackReady(0);
}

/** The hero's form cards and second decks at the left of the rest; returns the room they leave. */
function drawOwnDecks(ctx: BoardDrawContext, rest: Rect, model: BoardModel): Rect {
  const forms = model.formCards;
  const decks = model.separateDecks;
  const parts = forms.length + (decks.length > 0 ? 1 : 0);
  if (parts === 0) return rest;
  const card = (rest.height - 28) / 1.4;
  const each = Math.min(
    (rest.width * 0.55) / parts,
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
