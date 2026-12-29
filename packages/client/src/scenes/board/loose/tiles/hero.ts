/**
 * The player's side in picture tiles: the hero, framed apart from the cards in play, which lie as groups that fan out
 * (`../card-group.ts`) under their headings.
 */

import { t, tPlural } from "../../../../i18n/translate.js";
import { appSession } from "../../../../session.js";
import { ink, surface, typeRole } from "../../../../tokens.js";
import { textStyle } from "../../../../ui/theme.js";
import { fitWrapped } from "../../../../ui/widgets.js";
import type { BoardModel, CharacterPanel } from "../../../../view/board-model.js";
import { smallPlayLie, smallPlayRects, smallTableLie } from "../../../../view/card-group.js";
import { dealtPileParts } from "../../../../view/dealt-pile.js";
import { deckTilePlaces } from "../../../../view/own-deck-tile.js";
import { CARD_ASPECT, type Rect } from "../../../../view/layout.js";
import { lerp } from "../../../../view/motion-math.js";
import { payingCards } from "../../../../view/pay-on-table.js";
import { playGroupFor } from "../../../../view/play-sheet-cards.js";
import { PLAY_GROUPS, type PlayGroup } from "../../../../view/play-sheet.js";
import { ringDiameterFor } from "../../../../view/team-up-layout.js";
import { TILE_GAP } from "../../../../view/tile-rows.js";
import type { BoardDrawContext } from "../../context.js";
import { ownArt } from "../../card-lift.js";
import { drawDealtPile } from "../../dealt-pile.js";
import { drawTeamUpRing } from "../../team-up-badge.js";
import { drawFormCards, drawPlayAreaSort, drawSeparateDecks } from "../../zones.js";
import { readyCount } from "../../../../view/ready-count.js";
import { drawCardGroup, drawGroupHeading } from "../card-group.js";
import { playItem } from "../group-items.js";
import { drawBarePile } from "../piles.js";
import { HEADING } from "../stacks.js";
import { drawPictureTile } from "./picture-tile.js";

/** The first player token lies over the hero's top right corner, clear of the numbers at the left. */
const TOKEN = 30;
const LEAST_RING = 26;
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
      ...(rings?.waiting.has(seat) ? [t("teamUp.needsHeroShort")] : []),
      ...(badges.length < worn.length ? [t("controls.shortcut.teamUp")] : []),
      me.subtitle,
    ],
  });
  ctx.frame.tokenSpots.set(me.instanceId, token);
  // After the tile, so the pile and the ring take their own press. They lie on the hero, and go where it goes.
  const over = ctx.scene.children.list.length;
  drawDealtPile(ctx, rect, "card", seat, model.myDealt);
  const radius = diameter / 2;
  for (const [index, at] of (rings ? spots : []).entries()) {
    const badge = badges[index]!;
    const slot = { key: `${badge.key}@${me.instanceId}`, cx: at.x + radius, cy: at.y + radius, radius };
    drawTeamUpRing(ctx.scene, slot, badge, rings!);
  }
  ownArt(ctx.frame, ctx.scene, me.instanceId, over);
}

/**
 * The player's cards as groups under their headings, which open the sheet of every card: the allies first, then
 * upgrades and supports, each closed where it lies; the one that is out fans in the table's opened row.
 */
export function drawTilePlayArea(ctx: BoardDrawContext, rect: Rect, model: BoardModel): void {
  const { me, myPiles } = ctx.zones;
  ctx.frame.playAreaHeader.right = rect.x + rect.width;
  const groups = new Map(
    PLAY_GROUPS.map((kind) => [kind, model.myPlayArea.filter((panel) => playGroupFor(panel) === kind)]),
  );
  const opened = PLAY_GROUPS.find((kind) => kind === ctx.opened?.group);
  const closed = PLAY_GROUPS.filter((kind) => kind !== opened && groups.get(kind)!.length > 0).map((group) => ({
    group,
    count: groups.get(group)!.length,
  }));
  const lie = smallPlayRects(rect, me, myPiles, ctx.opened?.rect ?? null);
  const { apart } = lie;
  let { allies, rest } = lie;
  const lay = (first: Rect, under: Rect) => smallPlayLie(first, under, closed, "ally", HEADING);
  // In the hero's own column a second deck is a tile among the cards; elsewhere it stands beside them (below).
  const column = apart && model.formCards.length === 0 && model.separateDecks.length > 0 ? lay(rest, rest) : null;
  const inRow = column && deckTilePlaces(column.places, DECK_HOSTS, model.separateDecks, HEADING);
  if (!inRow) rest = drawOwnDecks(ctx, rest, model, apart, GROUPS_LEAST_WIDTH);
  if (apart) allies = rest;
  const paying = payingCards(ctx.controller.paymentView()?.tableSources ?? []);
  const draw = (group: PlayGroup, area: Rect): void => {
    const panels = groups.get(group)!;
    const numbered = group === "ally";
    drawCardGroup(
      ctx,
      panels.map((panel) => playItem(panel, paying.get(panel.instanceId))),
      {
        group,
        area,
        aspect: CARD_ASPECT,
        numbered,
        readable: PLAY_READ,
        broad: true,
        inSight: true,
        heading: {
          words: tPlural(GROUP_COUNTS[group], panels.length),
          ready: readyCount(panels),
          beside: group !== opened && area.height < HEADING + LEAST_CARD,
        },
        sheet: () => ctx.openPlaySheet?.(group),
        lie: (at, front) =>
          smallTableLie(at, {
            count: panels.length,
            front,
            aspect: CARD_ASPECT,
            numbered,
            readable: PLAY_READ,
            opened: false,
          }),
      },
    );
  };
  if (opened) draw(opened, ctx.opened!.rect);
  if (model.myPlayArea.length === 0) return drawEmpty(ctx, rest);
  const laid = inRow ? column! : lay(allies, rest);
  const { headings } = laid;
  const places = inRow?.places ?? laid.places;
  if (inRow) drawDecksInRow(ctx, inRow.tiles, model);
  for (const { group, rect: area } of places) draw(group, area);
  // Held sideways, the row under your hero leaves no height for the groups under it: their headings stay.
  for (const { group, rect: area } of headings) {
    const panels = groups.get(group)!;
    const words = tPlural(GROUP_COUNTS[group], panels.length);
    drawGroupHeading(
      ctx,
      // With what is attached to them: a question about that has to find them hidden too.
      panels.flatMap((panel) => [panel.instanceId, ...panel.attachments.map((each) => each.instanceId)]),
      {
        group,
        area,
        words: area.width < HEADING_NARROW ? String(panels.length) : words,
        sheet: () => ctx.openPlaySheet?.(group),
      },
    );
  }
  const first = inRow?.first ?? places[0]?.rect;
  if (model.myPlayArea.length > 1 && first) drawSort(ctx, first);
}

/** Sort, at the end of the first group's heading line, where there is the width for it after the words. */
function drawSort(ctx: BoardDrawContext, first: Rect): void {
  if (first.width < SORT_FROM || first.height < HEADING + LEAST_CARD) return;
  const chip: Rect = { x: first.x + first.width - SORT_WIDTH, y: first.y, width: SORT_WIDTH, height: HEADING - 2 };
  // Its press area reaches over the gap above, for a thumb.
  const top = { ...chip, y: chip.y - 10, height: chip.height };
  drawPlayAreaSort(ctx, top, { ...chip, y: chip.y + chip.height }, chip, t("board.hand.sortShort"), null);
}

const PLAY_READ = 76;
/** Narrower than this, a heading with no cards under it says its count alone. */
const HEADING_NARROW = 70;
const GROUPS_LEAST_WIDTH = 113;
const SORT_WIDTH = 44;
const SORT_FROM = 130;
const LEAST_CARD = 40;
const GROUP_COUNTS = {
  ally: "board.group.allies",
  support: "board.group.supports",
  upgrade: "board.group.upgrades",
  campaign: "board.group.campaign",
  other: "board.group.others",
} as const;

/** The groups a second deck's tile lies with, the first that has room. */
const DECK_HOSTS: readonly PlayGroup[] = ["support", "upgrade", "other", "campaign", "ally"];

/** Each second deck in its own tile. */
function drawDecksInRow(ctx: BoardDrawContext, tiles: readonly Rect[], model: BoardModel): void {
  model.separateDecks.forEach((deck, index) =>
    drawSeparateDecks(ctx, tiles[index]!, [deck], model.perspectiveId, surface.paper.hex, {
      pile: drawBarePile,
      discardName: t("board.pile.loose.used"),
      fitName: true,
    }),
  );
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
