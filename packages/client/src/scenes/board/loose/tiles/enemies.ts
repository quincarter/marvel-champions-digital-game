/**
 * The villain's side in picture tiles: the villain in his own spot, and beside him what is with him. His minions and the
 * other villains are one group (`../card-group.ts`), a grid of tiles with every health in sight, or the player's Row or
 * Stack. What is his but no enemy (environments, what is attached to him) stands small at the left, or in a closed stack
 * a group when there is too much of it (`view/villain-extras.ts`). Where he is a whole side of the table, all of it may
 * stand in a column instead, his own cards under the enemies.
 */

import type { InstanceId } from "@mc/engine";
import { withoutGoalTiles } from "../goal-tile.js";
import { t, tPlural } from "../../../../i18n/translate.js";
import { surface, typeRole } from "../../../../tokens.js";
import { textStyle } from "../../../../ui/theme.js";
import { shownName } from "../../../../view/shown-name.js";
import { appSession } from "../../../../session.js";
import type { BoardModel, CharacterPanel, VillainPanel } from "../../../../view/board-model.js";
import { GROUP_GAP, lieOfRects, smallTableLie } from "../../../../view/card-group.js";
import { CARD_ASPECT, rectsOverlap, type Rect } from "../../../../view/layout.js";
import { withoutCaptivesShown } from "../../../../view/loose-captives.js";
import { minionRects } from "../../../../view/minion-layout.js";
import { hostOfGroup } from "../../../../view/stack-state.js";
import { attachmentPanel, environmentPanel, type TilePanel } from "../../../../view/tile-panels.js";
import { villainExtras, type ExtraGroup, type ExtraPlace } from "../../../../view/villain-extras.js";
import { isOwed } from "../../character-panel.js";
import { ATTACHED_READ, MINION_READ } from "../../../../view/villain-row.js";
import type { BoardDrawContext } from "../../context.js";
import { tileDim } from "../../selection.js";
import { openTuckedCards } from "../../tucked-row.js";
import type { VillainSpot } from "../../zone-drawers.js";
import { drawCompactVillain } from "../../zones.js";
import { drawCardGroup, drawLoneCard, type GroupItem } from "../card-group.js";
import { attackOf, drawAttachedFan } from "../enemies.js";
import { attachmentItem, minionItem } from "../group-items.js";
import { HEADING, paintStrip } from "../stacks.js";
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
  const model = withoutGoalTiles(withoutCaptivesShown(all, ctx.frame.captivesShown), ctx.frame.goalTiled);
  const active = villainAside ? null : model.villain;
  const seatOf = (id: InstanceId): VillainPanel | undefined =>
    model.villains.length > 1 ? model.villains.find((one) => one.panel.instanceId === id) : undefined;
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
      const entry = tile(one.panel, { lead: leadOf(one) });
      return one.defeated ? { ...entry, paint: (rowCtx, at) => drawCompactVillain(rowCtx, at, one) } : entry;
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
    const seat = seatOf(active.instanceId);
    const at = spot ?? { ...rect, width: Math.round(rect.width * 0.3) };
    drawPictureTile(ctx, at, { ...active, attachments: [] }, seat ? { lead: leadOf(seat) } : {});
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
    },
  );
  const chips = model.villain?.attachments ?? [];
  const { minions: field, others: beside } = apartFromMinions(rect, layout.enemies, places);
  // One that is out lies in the table's opened row, not where it came from.
  const fanned = ctx.opened?.group;
  /** Both groups lie in the one stack, where there is no height for two: the whole of it fans out. */
  const shared = beside.some(({ group, count }) => group === "attached" && count > attached.length);
  for (const { group, first, count, rect: at } of beside) {
    const left = shared && fanned === "environments" ? attached.length : count;
    if (fanned !== group && left > 0) drawExtras(ctx, at, group, extras.slice(first, first + left), chips);
  }
  if (ctx.opened && (fanned === "attached" || fanned === "environments")) {
    const theirs = fanned === "attached" ? extras.slice(0, attached.length) : extras.slice(attached.length);
    const own = shared && fanned === "attached" ? extras : theirs;
    drawExtras(ctx, ctx.opened.rect, fanned, own, chips);
  }
  drawEnemyGroup(ctx, field, model, enemies);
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

function leadOf(villain: VillainPanel): NonNullable<PictureTileOptions["lead"]> {
  return [
    ...(villain.active ? [{ words: t("board.chip.active"), tone: "good" as const }] : []),
    ...(villain.activationOrder !== null ? [{ words: t("board.chip.order", { order: villain.activationOrder }) }] : []),
    ...(villain.areaLabel ? [{ words: villain.areaLabel.toUpperCase() }] : []),
  ];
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
    const whole = chip && host ? attachmentItem(chip, host).whole : entry.paint;
    return {
      id: entry.id,
      whole,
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
    // The words read upward only where the place is too low for them over the cards.
    heading: { words, ...(!out && rect.height < HEADING + LOWEST_TILE ? { beside: true } : {}) },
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
  const dim = Math.max(...ids.map((id) => tileDim(ctx.controller.selection, id)));
  drawTilePlate(ctx.scene, { ...rect, height: 16 }, t("attached.owed"), "danger", dim);
}

/**
 * The minions and other villains as one group. The minion whose attachments are out stands with them in the table's
 * opened row, and the others keep together where they lie.
 */
function drawEnemyGroup(ctx: BoardDrawContext, area: Rect, model: BoardModel, enemies: readonly Entry[]): void {
  const host = model.minions.find((minion) => minion.instanceId === hostOfGroup(ctx.stacks.opened));
  const row = ctx.opened?.rect ?? null;
  if (host && row) drawHostOut(ctx, row, host);
  const others = enemies.filter((entry) => entry.id !== host?.instanceId);
  if (others.length === 0) return;
  const minions = model.minions.filter((minion) => minion !== host);
  const items = others.map((entry): GroupItem => {
    const minion = minions.find((one) => one.instanceId === entry.id);
    return minion
      ? minionItem(ctx, minion)
      : { id: entry.id, whole: entry.paint, tile: entry.paint, strip: entry.paint };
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
    inSight: true,
    stacked: choice === "stack",
    heading: {
      words,
      ...(together && attack > 0 ? { note: t("board.group.attack", { count: attack }) } : {}),
      beside: !out && place.height < HEADING + LOWEST_TILE,
    },
    sheet: () =>
      ctx.openPile(
        words,
        items.map((item) => item.id),
      ),
    ...(choice === "stack" ? {} : { lie: (at: Rect) => lieOfRects(minionRects(choice, at, count, { compact: true })) }),
  });
}

/** `host` whole at the left of the opened row, and what is attached to it fanned beside it. */
function drawHostOut(ctx: BoardDrawContext, row: Rect, host: CharacterPanel): void {
  const height = row.height - HEADING;
  const each = (row.width - GROUP_GAP * host.attachments.length) / (host.attachments.length + 1);
  const width = Math.floor(Math.min(height * CARD_ASPECT, each));
  const tall = Math.floor(width / CARD_ASPECT);
  const set = width * (host.attachments.length + 1) + GROUP_GAP * host.attachments.length;
  const left = row.x + Math.floor((row.width - set) / 2);
  const card = { x: left, y: row.y + HEADING + Math.floor((height - tall) / 2), width, height: tall };
  const x = card.x + card.width + GROUP_GAP;
  // The heading and its Close keep the row's whole width.
  drawAttachedFan(ctx, { ...row, x, width: left + set - x }, host, row);
  drawLoneCard(ctx, minionItem(ctx, host, { bare: true }), card);
}

/** Lower than this, the heading is read upward beside the tiles. */
const LOWEST_TILE = 40;
