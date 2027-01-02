/**
 * The villain's side in picture tiles: the villain in his own spot, and beside him what is with him. His minions and the
 * other villains are one group (`../card-group.ts`), a grid of tiles with every health in sight, or the player's Row or
 * Stack. What is his but no enemy (environments, what is attached to him) stands small at the left, or in a closed stack
 * a group when there is too much of it (`view/villain-extras.ts`). Where he is a whole side of the table, all of it may
 * stand in a column instead, his own cards under the enemies.
 */

import type { InstanceId } from "@mc/engine";
import { ownArt } from "../../card-lift.js";
import { withoutSchemesOwn } from "../beside-schemes.js";
import { t, tPlural } from "../../../../i18n/translate.js";
import { surface, typeRole } from "../../../../tokens.js";
import { textStyle } from "../../../../ui/theme.js";
import { shownName } from "../../../../view/shown-name.js";
import { appSession } from "../../../../session.js";
import type { BoardModel, CharacterPanel } from "../../../../view/board-model.js";
import { GROUP_GAP, headingBeside, hostOutPlaces, smallTableLie } from "../../../../view/card-group.js";
import { CARD_ASPECT, rectsOverlap, type Rect } from "../../../../view/layout.js";
import { faceCardIn, faceTagRoom } from "../../../../view/low-table.js";
import { ATTACHED_READ, MINION_READ } from "../../../../view/minions-lie.js";
import { mirrored } from "../../../../view/mirror.js";
import { hostOfGroup } from "../../../../view/stack-state.js";
import { attachmentPanel, environmentPanel, type TilePanel } from "../../../../view/tile-panels.js";
import { villainLead } from "../../../../view/tile-plates.js";
import { villainAtEnd } from "../../../../view/loose-enemies.js";
import {
  closedExtras,
  extrasAtEnd,
  villainExtras,
  type ExtraGroup,
  type ExtraPlace,
} from "../../../../view/villain-extras.js";
import { isOwed } from "../../character-panel.js";
import { smallMinionsLie } from "../../../../view/villain-row.js";
import type { BoardDrawContext } from "../../context.js";
import { openTuckedCards } from "../../tucked-row.js";
import type { VillainSpot } from "../../zone-drawers.js";
import { drawDefeatedVillain } from "../../zones.js";
import { drawCardGroup, drawLoneCard, type GroupItem } from "../card-group.js";
import {
  attackOf,
  drawActiveVillain,
  drawActiveVillainTile,
  drawAttachedFan,
  fanAtEndBy,
  placeLabels,
} from "../enemies.js";
import { attachmentItem, minionItem } from "../group-items.js";
import { paintStrip } from "../stacks.js";
import { drawPictureTile, type PictureTileOptions } from "./picture-tile.js";
import { drawTilePlate } from "./tile-parts.js";

/** One thing in the row, drawn at whatever slot it is given. */
interface Entry {
  readonly id: InstanceId;
  readonly panel: CharacterPanel;
  /** The card it hangs on. */
  readonly host?: InstanceId;
  readonly paint: (ctx: BoardDrawContext, at: Rect) => void;
}

export function drawTileEnemies(
  ctx: BoardDrawContext,
  rect: Rect,
  all: BoardModel,
  { villain: spot, villainAside }: VillainSpot,
): void {
  const model = withoutSchemesOwn(all, ctx.frame.drawnBySchemes);
  const active = villainAside ? null : model.villain;
  const tile = (panel: CharacterPanel, options: PictureTileOptions = {}): Entry => ({
    id: panel.instanceId,
    panel,
    paint: (rowCtx, at) => drawPictureTile(rowCtx, at, panel, options),
  });
  const told = ({ panel, lead, losing }: TilePanel, host?: InstanceId): Entry => ({
    ...tile(panel, { lead, ...(losing ? { losing } : {}), ...(host ? { host } : {}) }),
    ...(host ? { host } : {}),
  });

  const others = model.villains
    .filter((one) => one.panel.instanceId !== model.villain?.instanceId)
    .sort((a, b) => (a.activationOrder ?? 0) - (b.activationOrder ?? 0))
    .map((one): Entry => {
      const entry = tile(one.panel, { lead: villainLead(one) });
      return one.defeated ? { ...entry, paint: (rowCtx, at) => drawDefeatedVillain(rowCtx, at, one.panel) } : entry;
    });
  const enemies = [...others, ...model.minions.map((minion) => tile(minion))];
  const game = appSession().store.state.game;
  // Those on a villain who is a side of the table lie here too: his side draws none (`side-panel.ts`).
  const attached = (model.villain?.attachments ?? []).map((chip) =>
    told(attachmentPanel(chip, isOwed(ctx, chip)), model.villain!.instanceId),
  );
  const extras = [
    ...attached,
    ...model.environments.map((one) => told(environmentPanel(one, shownName(game, one.instanceId, one.name)))),
  ];

  if (active) {
    const at = spot ?? { ...rect, width: Math.round(rect.width * 0.3) };
    const face = faceCardIn(ctx, at);
    if (face) {
      const { card, labels } = placeLabels(ctx, face, active, model, { shape: "card" });
      const from = ctx.scene.children?.list.length ?? 0;
      const said = drawActiveVillain(ctx, card, { ...active, attachments: [] }, model, labels);
      ownArt(ctx.frame, ctx.scene, active.instanceId, from);
      const onCard = said.map((at) => ({ ...at, x: at.x - card.x, y: at.y - card.y }));
      ctx.frame.tagRooms.set(active.instanceId, faceTagRoom(card, onCard));
    } else drawActiveVillainTile(ctx, at, { ...active, attachments: [] }, model);
  } else if (!villainAside && spot)
    ctx.scene.add.text(spot.x + 4, spot.y + 4, t("board.noVillain"), textStyle(typeRole.label, surface.paper.hex, 0.8));

  const { tiles: layout, places } = villainExtras(
    rect,
    enemies.length,
    attached.length,
    extras.length - attached.length,
    {
      apart: villainAside,
      phone: ctx.formFactor === "phone" || ctx.formFactor === "phoneLandscape",
      lowTable: ctx.lowTable,
    },
  );
  const chips = model.villain?.attachments ?? [];
  const atEnd = villainAtEnd(ctx.standardZones, villainAside);
  const parted = apartFromMinions(rect, layout.enemies, places);
  const beside = atEnd ? extrasAtEnd(rect, parted.others) : parted.others;
  const field = atEnd ? mirrored([parted.minions], rect)[0]! : parted.minions;
  // One that is out lies in the table's opened row, not where it came from.
  const fanned = ctx.opened?.group === "attached" || ctx.opened?.group === "environments" ? ctx.opened.group : null;
  for (const { group, first, count, rect: at } of closedExtras(beside, attached.length, fanned))
    drawExtras(ctx, at, group, extras.slice(first, first + count), chips, atEnd);
  if (ctx.opened && fanned) {
    const own = fanned === "attached" ? extras.slice(0, attached.length) : extras.slice(attached.length);
    drawExtras(ctx, ctx.opened.rect, fanned, own, chips, atEnd);
  }
  drawEnemyGroup(ctx, field, model, enemies, atEnd);
}

/** The most of the field the villain's other cards take under the minions, where no column beside them holds them. */
const FOOT_SHARE = 0.35;

/**
 * The field parted between the minions' group and the villain's other cards. Where those were given a slot of the
 * minions' own grid, they take a strip along the foot instead: the group lays its own grid over the whole field.
 */
function apartFromMinions(
  rect: Rect,
  minions: Rect,
  places: readonly ExtraPlace[],
): { readonly minions: Rect; readonly others: readonly ExtraPlace[] } {
  const [lead] = places;
  if (!lead || !places.some((place) => rectsOverlap(place.rect, minions))) return { minions, others: places };
  const foot = Math.min(lead.rect.height, Math.floor(rect.height * FOOT_SHARE));
  const y = rect.y + rect.height - foot;
  const others = places.map((place, index) => ({
    ...place,
    rect: { x: rect.x + index * (lead.rect.width + GROUP_GAP), y, width: lead.rect.width, height: foot },
  }));
  return { minions: { ...minions, height: Math.max(0, y - GROUP_GAP - minions.y) }, others };
}

/**
 * One card as its tile, or several as a group: a closed stack that a swipe thumbs through, fanned in the table's opened
 * row while it is out. It says how many there are, and that one behind must be used.
 */
function drawExtras(
  ctx: BoardDrawContext,
  rect: Rect,
  group: ExtraGroup,
  cards: readonly Entry[],
  /** What is attached to the villain: opened, each shows its whole card. */
  chips: CharacterPanel["attachments"],
  /** `GroupPlace.atEnd`. */
  atEnd: boolean,
): void {
  const out = ctx.opened?.group === group;
  if (cards.length === 1 && !out) return cards[0]!.paint(ctx, rect);
  const ids = cards.map((entry) => entry.id);
  const heldBy = (entry: Entry): readonly InstanceId[] => [
    entry.id,
    ...entry.panel.attachments.map((one) => one.instanceId),
  ];
  const owes = (entry: Entry): boolean => heldBy(entry).some((id) => ctx.marks?.owed?.has(id) ?? false);
  const host = cards.find((entry) => entry.host)?.host;
  const items = cards.map((entry): GroupItem => {
    const chip = chips.find((one) => one.instanceId === entry.id);
    const attached = chip && host ? attachmentItem(chip, host) : null;
    return {
      id: entry.id,
      // A stack both groups share: what is attached to the villain has him as its host.
      ...(group === "attached" && !entry.host ? { group: "environments" as const } : {}),
      whole: attached?.whole ?? entry.paint,
      hasCard: () => attached !== null,
      ...(attached?.cramped ? { cramped: attached.cramped } : {}),
      tile: entry.paint,
      strip: (stripCtx, at, shown) =>
        paintStrip(stripCtx, at, shown, {
          id: entry.id,
          art: entry.panel.art,
          dark: entry.panel.exhausted,
          ...(entry.host ? { host: entry.host } : {}),
          usable: owes(entry) || heldBy(entry).some((id) => ctx.marks?.usableAbilities.has(id) ?? false),
        }),
    };
  });
  const words = t("board.tile.villainCards", { count: cards.length });
  drawCardGroup(ctx, items, {
    group,
    area: rect,
    aspect: CARD_ASPECT,
    numbered: false,
    readable: ATTACHED_READ,
    broad: true,
    atEnd,
    // The words read upward only where the place is too low for them over the cards.
    heading: { words, ...(!out && headingBeside(rect) ? { beside: true } : {}) },
    sheet: () => openTuckedCards(ctx, ids, t("board.tile.villainCardsTitle")),
    ...(out
      ? {}
      : {
          lie: (at: Rect, front: number) =>
            smallTableLie(at, {
              count: items.length,
              front,
              aspect: CARD_ASPECT,
              numbered: false,
              readable: ATTACHED_READ,
              opened: false,
            }),
        }),
  });
  if (out || !cards.some(owes)) return;
  drawTilePlate(ctx.scene, { ...rect, height: 16 }, t("attached.owed"), "danger");
}

/**
 * The minions and other villains as one group. The minion whose attachments are out stands with them in the table's
 * opened row, and the others keep together where they lie.
 */
function drawEnemyGroup(
  ctx: BoardDrawContext,
  area: Rect,
  model: BoardModel,
  enemies: readonly Entry[],
  atEnd: boolean,
): void {
  const host = model.minions.find((minion) => minion.instanceId === hostOfGroup(ctx.stacks.opened));
  const row = ctx.opened?.rect ?? null;
  if (host && row) drawHostOut(ctx, row, host, atEnd);
  const others = enemies.filter((entry) => entry.id !== host?.instanceId);
  if (others.length === 0) return;
  const minions = model.minions.filter((minion) => minion !== host);
  const items = others.map((entry): GroupItem => {
    const minion = minions.find((one) => one.instanceId === entry.id);
    return minion
      ? minionItem(ctx, minion)
      : { id: entry.id, hasCard: () => false, whole: entry.paint, tile: entry.paint, strip: entry.paint };
  });
  const count = items.length;
  const out = !host && ctx.opened?.group === "enemies" ? row : null;
  // The heading counts the minions; other villains lying with them are not minions.
  const words = minions.length > 0 ? tPlural("board.group.minions", minions.length) : t("board.playGroup.enemies");
  // Minions on different heroes never strike the same one, so a sum of theirs says nothing.
  const together = new Set(minions.map((minion) => minion.engagedWith)).size === 1;
  const attack = minions.reduce((total, minion) => total + attackOf(minion), 0);
  const choice = ctx.minions?.choice ?? "auto";
  const place = out ?? area;
  drawCardGroup(ctx, items, {
    group: "enemies",
    area: place,
    aspect: CARD_ASPECT,
    numbered: true,
    readable: MINION_READ,
    broad: true,
    atEnd,
    inSight: true,
    stacked: choice === "stack",
    heading: {
      words,
      ...(together && attack > 0 ? { note: t("board.group.attack", { count: attack }) } : {}),
      beside: !out && headingBeside(place),
    },
    sheet: () =>
      ctx.openPile(
        words,
        items.map((item) => item.id),
      ),
    ...(choice === "stack" ? {} : { lie: (at: Rect, front: number) => smallMinionsLie(choice, at, count, front) }),
  });
}

/** `host` at the left of the opened row, and what is attached to it fanned beside it. */
function drawHostOut(ctx: BoardDrawContext, row: Rect, host: CharacterPanel, atEnd: boolean): void {
  const places = hostOutPlaces(row, host.attachments.length);
  const shift = atEnd ? fanAtEndBy(places.attached, host.attachments.length) : 0;
  const own = { ...places.host, x: places.host.x + shift };
  // The heading and its Close keep the row's whole width.
  const tileOf = (chip: CharacterPanel["attachments"][number]): GroupItem["tile"] => {
    const { panel, lead, losing } = attachmentPanel(chip, isOwed(ctx, chip));
    return (rowCtx, at) =>
      drawPictureTile(rowCtx, at, panel, { lead, ...(losing ? { losing } : {}), host: host.instanceId });
  };
  drawAttachedFan(ctx, places.attached, host, { over: row, tileOf, atEnd });
  const item = minionItem(ctx, host, { bare: true });
  if (places.look === "whole") return drawLoneCard(ctx, item, own);
  const alone = { ...host, attachments: [] };
  drawLoneCard(ctx, { ...item, hasCard: () => false, whole: (at, rect) => drawPictureTile(at, rect, alone, {}) }, own);
}
