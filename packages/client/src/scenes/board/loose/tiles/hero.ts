/**
 * The player's side in picture tiles: the hero, framed apart from the cards in play, which lie as groups that fan out
 * (`../card-group.ts`) under their headings.
 */

import { t, tPlural } from "../../../../i18n/translate.js";
import { appSession } from "../../../../session.js";
import { ink, surface, typeRole } from "../../../../tokens.js";
import { textStyle } from "../../../../ui/theme.js";
import { fitWrapped } from "../../../../ui/widgets.js";
import { ownDecksPlace } from "../../../../view/own-decks.js";
import type { BoardModel, CharacterPanel } from "../../../../view/board-model.js";
import {
  closedPlayLie,
  headingBeside,
  PLAY_READ,
  smallPlayLie,
  smallPlayRects,
  sortPlace,
  type GearPlace,
} from "../../../../view/card-group.js";
import { dealtPileParts } from "../../../../view/dealt-pile.js";
import { deckTilePlaces } from "../../../../view/own-deck-tile.js";
import { CARD_ASPECT, type Rect } from "../../../../view/layout.js";
import { payingCards } from "../../../../view/pay-on-table.js";
import { playGroupFor } from "../../../../view/play-sheet-cards.js";
import { PLAY_GROUPS, type PlayGroup } from "../../../../view/play-sheet.js";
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
  const spots = drawPictureTile(ctx, rect, panel, {
    hero: true,
    keep: [...(model.firstPlayerId === seat ? [token] : []), ...(dealt ? [dealt] : [])],
    notes: rings?.waiting.has(seat) ? [t("teamUp.needsHeroShort")] : [],
    form: me.subtitle,
    ...(worn.length > 0 ? { rings: { count: worn.length, words: t("controls.shortcut.teamUp") } } : {}),
  });
  ctx.frame.tokenSpots.set(me.instanceId, token);
  // After the tile, so the pile and the ring take their own press. They lie on the hero, and go where it goes.
  const over = ctx.scene.children.list.length;
  drawDealtPile(ctx, rect, "card", seat, model.myDealt);
  for (const [index, at] of (rings ? spots : []).entries()) {
    const badge = worn[index]!;
    const radius = at.width / 2;
    const slot = { key: `${badge.key}@${me.instanceId}`, cx: at.x + radius, cy: at.y + radius, radius };
    drawTeamUpRing(ctx.scene, slot, badge, rings!);
  }
  ownArt(ctx.frame, ctx.scene, me.instanceId, over);
}

/**
 * The player's cards as groups under their headings, which fan them out: the allies first, then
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
  if (!inRow) rest = drawOwnDecks(ctx, rest, model, apart);
  if (apart) allies = rest;
  const paying = payingCards(ctx.controller.paymentView()?.tableSources ?? []);
  const draw = (place: GearPlace<PlayGroup>, heading?: Rect): void => {
    const { group, rect: area } = place;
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
        tilesFan: !numbered,
        heading: {
          words: tPlural(GROUP_COUNTS[group], panels.length),
          ready: readyCount(panels),
          beside: group !== opened && headingBeside(area),
          ...(heading ? { over: heading } : {}),
        },
        sheet: () => ctx.openPlaySheet?.(group),
        lie: (_at, front) => closedPlayLie(place, panels.length, numbered, front),
      },
    );
  };
  if (opened) draw({ group: opened, rect: ctx.opened!.rect });
  if (model.myPlayArea.length === 0) return drawEmpty(ctx, rest);
  const laid = inRow ? column! : lay(allies, rest);
  const { headings } = laid;
  const places = inRow?.places ?? laid.places;
  if (inRow) drawDecksInRow(ctx, inRow.tiles, model);
  // Sort goes by the row as it lies without the decks' tiles, which take of its left end alone.
  const sort = model.myPlayArea.length > 1 && laid.places.length > 0 ? sortPlace(laid.places) : null;
  for (const place of places) {
    const end = sort?.group === place.group ? sort.heading.x + sort.heading.width : null;
    draw(place, end === null ? undefined : { ...sort!.heading, x: place.rect.x, width: end - place.rect.x });
  }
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
  if (sort) drawSort(ctx, sort.chip);
}

/** Sort, at the end of the first row's line of headings. */
function drawSort(ctx: BoardDrawContext, at: Rect): void {
  const chip = { ...at, height: HEADING - 2 };
  // Its press area reaches over the gap above, for a thumb.
  const top = { ...chip, y: chip.y - 10, height: chip.height };
  drawPlayAreaSort(ctx, top, { ...chip, y: chip.y + chip.height }, chip, t("board.hand.sortShort"), null);
}

/** Narrower than this, a heading with no cards under it says its count alone. */
const HEADING_NARROW = 70;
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
    }),
  );
}

/**
 * The hero's form cards and second decks at the left of the rest, or over it in a tall place; returns the room they
 * leave.
 */
function drawOwnDecks(ctx: BoardDrawContext, whole: Rect, model: BoardModel, apart: boolean): Rect {
  const forms = model.formCards;
  const decks = model.separateDecks;
  const own = {
    forms: forms.length,
    decks: decks.length,
    discards: decks.some((deck) => deck.hasDiscard),
    allies: model.myPlayArea.filter((panel) => playGroupFor(panel) === "ally").length,
  };
  const { parts, rest } = ownDecksPlace(whole, apart, own, ctx.formFan.t);
  forms.forEach((group, index) => drawFormCards(ctx, parts[index]!, group, surface.paper.hex));
  if (decks.length > 0)
    drawSeparateDecks(ctx, parts.at(-1)!, decks, model.perspectiveId, surface.paper.hex, {
      pile: drawBarePile,
      discardName: t("board.pile.loose.used"),
    });
  return rest;
}

function drawEmpty(ctx: BoardDrawContext, room: Rect): void {
  const theirs = appSession().store.state.peekSeat !== null;
  if (theirs || room.width < 80 || room.height < typeRole.body.size) return;
  const hint = ctx.scene.add
    .text(room.x + room.width / 2, room.y + room.height / 2, t("board.playArea.empty"), {
      ...textStyle(typeRole.body, surface.paper.hex, ink.meta),
      align: "center",
    })
    .setOrigin(0.5);
  fitWrapped(hint, room.width - 12, 3, typeRole.body.size);
}
