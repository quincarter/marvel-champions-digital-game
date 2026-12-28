/**
 * The villain's side in picture tiles: the villain in his own spot, and one row of what is with him. What is his but no
 * enemy (environments, what is attached to him) stands small at the left, or in a closed stack a group when there is too
 * much of it (`view/villain-extras.ts`); the other villains and the minions take the rest, and scroll once they no longer
 * fit. Where he is a whole side of the
 * table, all of it may stand in a column instead, his own cards under the enemies.
 */

import type { InstanceId } from "@mc/engine";
import { t } from "../../../../i18n/translate.js";
import { surface, typeRole } from "../../../../tokens.js";
import { textStyle } from "../../../../ui/theme.js";
import { shownName } from "../../../../view/shown-name.js";
import { appSession } from "../../../../session.js";
import type { BoardModel, CharacterPanel, VillainPanel } from "../../../../view/board-model.js";
import { CARD_ASPECT, type Rect } from "../../../../view/layout.js";
import { withoutCaptivesShown } from "../../../../view/loose-captives.js";
import { attachmentPanel, environmentPanel, type TilePanel } from "../../../../view/tile-panels.js";
import { everyTile } from "../../../../view/stack-fan.js";
import { MINION_TILE, tileGrid, tileRows } from "../../../../view/tile-rows.js";
import { villainExtras, type ExtraGroup } from "../../../../view/villain-extras.js";
import { isOwed } from "../../character-panel.js";
import { openTuckedCards } from "../../tucked-row.js";
import { openCardStrip } from "../../card-strip.js";
import type { BoardDrawContext } from "../../context.js";
import { tileDim } from "../../selection.js";
import type { VillainSpot } from "../../zone-drawers.js";
import { drawCompactVillain } from "../../zones.js";
import { drawChosenMinions } from "../minion-choice.js";
import { choosingAmong } from "../play-area.js";
import { drawOpened, drawStack, paintStrip, type StackedCard } from "../stacks.js";
import { wholeCard } from "./whole-card.js";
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
  const model = withoutCaptivesShown(all, ctx.frame.captivesShown);
  const active = villainAside ? null : model.villain;
  const seatOf = (id: InstanceId): VillainPanel | undefined =>
    model.villains.length > 1 ? model.villains.find((one) => one.panel.instanceId === id) : undefined;
  const tile = (panel: CharacterPanel, options: PictureTileOptions = {}): Entry => ({
    id: panel.instanceId,
    panel,
    paint: (rowCtx, at) => drawPictureTile(rowCtx, at, panel, options),
  });
  const told = ({ panel, lead }: TilePanel, host?: InstanceId): Entry => ({
    ...tile(panel, { lead, ...(host ? { host } : {}) }),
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
  // A stack answers no question about a card behind its front one, so those lie out in the row while there is one.
  const spread =
    (places.some((place) => place.count > 1) || (layout.extras !== null && layout.extraTiles.length === 0)) &&
    choosingAmong(
      ctx,
      extras.map((entry) => entry.panel),
    );
  const entries = spread ? [...enemies, ...extras] : enemies;
  const area = spread ? rect : layout.enemies;
  const slots = spread
    ? (villainAside ? tileGrid : tileRows)(rect, entries.length, MINION_TILE).slots
    : layout.rows.slots;
  if (!spread)
    for (const { group, first, count, rect: at } of places)
      drawExtras(ctx, at, group, extras.slice(first, first + count));
  if (ctx.opened?.group === "enemies") {
    drawOpened(
      ctx,
      "enemies",
      enemies.map((entry) => wholeCard(entry.panel)),
      CARD_ASPECT,
    );
    return;
  }
  // Where the player chooses how the minions lie, their choice draws them (`../minion-choice.ts`).
  if (ctx.minions && !spread) {
    const minions = new Set(model.minions.map((minion) => minion.instanceId));
    const chosen = enemies.map((entry) =>
      minions.has(entry.id) ? { panel: entry.panel, engaged: entry.panel } : { panel: entry.panel, paint: entry.paint },
    );
    // Room over each row of whole cards for whom they are engaged with, at a table of several.
    drawChosenMinions(ctx, area, chosen, { headroom: ctx.zones.team ? 24 : 0 });
    return;
  }
  const asked = choosingAmong(
    ctx,
    enemies.map((entry) => entry.panel),
  );
  const stack = { group: "enemies", kind: "numbered", tiles: layout.rows } as const;
  if (!spread && !asked && drawStack(ctx, area, enemies, stack)) return;
  const strip = openCardStrip(ctx, ctx.environmentScroll, area);
  const items = entries.map((entry, index) => ({ id: entry.id, slot: slots[index]! }));
  strip.settle(area, items);
  strip.draw(items, (rowCtx, at, index) => entries[index]!.paint(rowCtx, at), {
    chevrons: { key: "minionChevron", look: "fade", outOfSight: { ready: [] } },
  });
}

function leadOf(villain: VillainPanel): NonNullable<PictureTileOptions["lead"]> {
  return [
    ...(villain.active ? [{ words: t("board.chip.active"), tone: "good" as const }] : []),
    ...(villain.activationOrder !== null ? [{ words: t("board.chip.order", { order: villain.activationOrder }) }] : []),
    ...(villain.areaLabel ? [{ words: villain.areaLabel.toUpperCase() }] : []),
  ];
}

/**
 * One card as its tile, or several as a closed stack: a swipe thumbs through it, and a press on the front card opens
 * them all. It says how many there are, and that one behind must be used.
 */
function drawExtras(ctx: BoardDrawContext, rect: Rect, group: ExtraGroup, cards: readonly Entry[]): void {
  if (cards.length === 1) return cards[0]!.paint(ctx, rect);
  const { scene } = ctx;
  const ids = cards.map((entry) => entry.id);
  const heldBy = (entry: Entry): readonly InstanceId[] => [
    entry.id,
    ...entry.panel.attachments.map((one) => one.instanceId),
  ];
  const owes = (entry: Entry): boolean => heldBy(entry).some((id) => ctx.marks?.owed?.has(id) ?? false);
  const stacked = cards.map((entry): StackedCard => ({
    id: entry.id,
    paint: entry.paint,
    paintStrip: (stripCtx, at, shown) =>
      paintStrip(stripCtx, at, shown, {
        id: entry.id,
        art: entry.panel.art,
        dark: entry.panel.exhausted,
        ...(entry.host ? { host: entry.host } : {}),
        usable: owes(entry) || heldBy(entry).some((id) => ctx.marks?.usableAbilities.has(id) ?? false),
      }),
  }));
  const drawn = drawStack(ctx, rect, stacked, {
    group,
    kind: "attached",
    tiles: { slots: [], rows: 1, scrolls: true },
    open: () => openTuckedCards(ctx, ids, t("board.tile.villainCardsTitle")),
  });
  // Too small even for a stack: every card as a small tile.
  if (!drawn) return everyTile(rect, cards.length).forEach((at, index) => cards[index]!.paint(ctx, at));
  const dim = Math.max(...ids.map((id) => tileDim(ctx.controller.selection, id)));
  const plate: Rect = { x: rect.x, y: rect.y + rect.height - 16, width: rect.width, height: 16 };
  // Too narrow for a heading or the front card's name: how many there are stands along the foot.
  drawTilePlate(scene, plate, t("board.tile.villainCards", { count: cards.length }), "note", dim);
  if (cards.some(owes)) drawTilePlate(scene, { ...rect, height: 16 }, t("attached.owed"), "danger", dim);
}
