/**
 * The player's side in picture tiles: the hero, framed apart from the cards in play, which lie as groups that fan out
 * (`../card-group.ts`) under their headings.
 */

import { t, tPlural } from "../../../../i18n/translate.js";
import { teamUpNeedText } from "../../../../view/team-up-model.js";
import { surface, typeRole } from "../../../../tokens.js";
import type { BoardModel } from "../../../../view/board-model.js";
import {
  closedPlayLie,
  headingBeside,
  PLAY_READ,
  smallPlayLie,
  smallPlayRects,
  sortPlace,
  type GearPlace,
} from "../../../../view/card-group.js";
import type { CountedCard } from "../../../../view/counted-cards.js";
import { dealtPileParts } from "../../../../view/dealt-pile.js";
import { onIdentity } from "../../../../view/hero-side-cards.js";
import { foldedOwnCards, ownCards } from "../../../../view/own-cards.js";
import { countedFit, HEADING_WORDS, ownTiles } from "../../../../view/own-tiles.js";
import { CARD_ASPECT, type Rect } from "../../../../view/layout.js";
import { faceCardIn, faceTagRoom } from "../../../../view/low-table.js";
import { payingCards } from "../../../../view/pay-on-table.js";
import { playGroupFor } from "../../../../view/play-sheet-cards.js";
import { PLAY_GROUPS, type PlayGroup } from "../../../../view/play-sheet.js";
import type { BoardDrawContext } from "../../context.js";
import { ownArt } from "../../card-lift.js";
import { drawDealtPile } from "../../dealt-pile.js";
import { drawPlayAreaHint } from "../../play-area-hint.js";
import { drawTeamUpRing } from "../../team-up-badge.js";
import { drawPlayAreaSort } from "../../zones.js";
import { readyCount } from "../../../../view/ready-count.js";
import { drawCountedTiles } from "../campaign-cards.js";
import { drawCardGroup, drawGroupHeading } from "../card-group.js";
import { countedLaid, countedOnHero } from "../counted.js";
import { playItem } from "../group-items.js";
import { drawLooseIdentity } from "../identity.js";
import { drawOwnCards } from "../own-cards.js";
import { HEADING } from "../stacks.js";
import { drawPictureTile } from "./picture-tile.js";

/** The first player token lies over the hero's top right corner, clear of the numbers at the left. */
const TOKEN = 30;

export function drawTileIdentity(ctx: BoardDrawContext, rect: Rect, model: BoardModel): void {
  const card = faceCardIn(ctx, rect);
  if (card) {
    drawLooseIdentity(ctx, card, model);
    ctx.frame.tagRooms.set(model.me.instanceId, faceTagRoom(card));
    return;
  }
  const { me } = model;
  const seat = model.perspectiveId;
  // What the player put on the identity lies with the cards in play.
  const panel = onIdentity(model, ctx.frame.countedInPlay);
  const token: Rect = { x: rect.x + rect.width - TOKEN + 6, y: rect.y - 6, width: TOKEN, height: TOKEN };
  const dealt = model.myDealt.length > 0 ? (dealtPileParts(rect, "card")?.rect ?? null) : null;
  const rings = ctx.teamUpRings;
  const waiting = rings?.waiting.get(seat);
  const worn = rings?.byPlayer.get(seat) ?? [];
  const spots = drawPictureTile(ctx, rect, panel, {
    hero: true,
    keep: [...(model.firstPlayerId === seat ? [token] : []), ...(dealt ? [dealt] : [])],
    notes: waiting ? [teamUpNeedText(waiting, "needsShort")] : [],
    ...(ctx.cardLabels ? { form: me.subtitle } : {}),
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

/** What lies where, with `counted` tiles for the hero's counted cards after the hero's own. */
function planTilePlay(ctx: BoardDrawContext, rect: Rect, model: BoardModel, counted: number) {
  const { me, myPiles } = ctx.zones;
  const groups = new Map(
    PLAY_GROUPS.map((kind) => [kind, model.myPlayArea.filter((panel) => playGroupFor(panel) === kind)]),
  );
  const opened = PLAY_GROUPS.find((kind) => kind === ctx.opened?.group);
  const closed = PLAY_GROUPS.filter((kind) => kind !== opened && groups.get(kind)!.length > 0).map((group) => ({
    group,
    count: groups.get(group)!.length,
    words: HEADING_WORDS[group],
  }));
  const { allies, rest, apart } = smallPlayRects(rect, me, myPiles, ctx.opened?.rect ?? null);
  const own = ownCards(model);
  const folded = foldedOwnCards(model);
  const column = ctx.formFactor === "tabletPortrait";
  const { lowTable } = ctx;
  const beside = ownTiles({
    ...{ allies, rest, apart, groups: closed, ally: "ally", hosts: OWN_HOSTS, heading: HEADING, column },
    ...{
      tiles: own.length + counted,
      folded: folded.length + counted,
      opened: opened ? ctx.opened!.rect : null,
      lowTable,
    },
  });
  const cards = beside?.tiles.length === own.length + counted ? own : folded;
  const lie = beside ?? smallPlayLie(allies, rest, closed, "ally", HEADING, { lowTable });
  const sort = model.myPlayArea.length > 1 ? (beside ? beside.sort : sortPlace(lie.places)) : null;
  return {
    groups,
    opened,
    rest,
    beside,
    lie,
    sort,
    cards,
    look: column && !apart ? ("card" as const) : ("tile" as const),
  };
}

/** All of them or none, where each finds a tile that can be read, and no group folds and Sort does not go for it. */
export function countedInTilePlay(ctx: BoardDrawContext, rect: Rect, model: BoardModel): readonly CountedCard[] {
  const counted = countedOnHero(ctx, model);
  if (counted.length === 0) return counted;
  const { beside, sort } = planTilePlay(ctx, rect, model, counted.length);
  const without = planTilePlay(ctx, rect, model, 0);
  const fits = countedFit(beside && { ...beside, sort }, { ...without.lie, sort: without.sort }, counted.length);
  return fits ? counted : [];
}

/**
 * The player's cards as groups under their headings, which fan them out: the allies first, then
 * upgrades and supports, each closed where it lies; the one that is out fans in the table's opened row. The hero's form
 * cards and second decks are tiles in their row, or small cards beside the hero on an upright tablet; the cards on the
 * hero that only count toward something are tiles after them.
 */
export function drawTilePlayArea(ctx: BoardDrawContext, rect: Rect, model: BoardModel): void {
  ctx.frame.playAreaHeader.right = rect.x + rect.width;
  const counted = countedLaid(ctx, model);
  const { groups, opened, rest, beside, lie, sort, cards, look } = planTilePlay(ctx, rect, model, counted.length);
  if (beside) {
    drawOwnCards(ctx, cards, beside.tiles.slice(0, cards.length), look, model.perspectiveId);
    drawCountedTiles(ctx, beside.tiles.slice(cards.length), counted);
  }
  const paying = payingCards((ctx.handAsk?.hand?.payment ?? ctx.controller.paymentView())?.tableSources ?? []);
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
  if (opened) draw({ group: opened, rect: beside?.opened ?? ctx.opened!.rect });
  if (model.myPlayArea.length === 0) return drawEmpty(ctx, beside?.room ?? rest);
  const { places, headings } = lie;
  for (const place of places) draw(place, sort?.group === place.group ? sort.heading : undefined);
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

/** The groups the hero's own tiles lie with, the first that has room. */
const OWN_HOSTS: readonly PlayGroup[] = ["support", "upgrade", "other", "campaign", "ally"];

function drawEmpty(ctx: BoardDrawContext, room: Rect): void {
  if (room.width < 80 || room.height < typeRole.body.size) return;
  drawPlayAreaHint(ctx, room, surface.paper.hex);
}
