/**
 * The villain's side in picture tiles: the villain in his own spot, and one row of what is with him. What is his but no
 * enemy (environments, what is attached to him) stands small at the left, or on one pile when there is too much of it;
 * the other villains and the minions take the rest, and scroll once they no longer fit. Where he is a whole side of the
 * table, all of it may stand in a column instead, his own cards under the enemies.
 */

import type { InstanceId } from "@mc/engine";
import { t } from "../../../../i18n/translate.js";
import { signal, surface, typeRole } from "../../../../tokens.js";
import { fillCardShape, strokeCardShape } from "../../../../ui/card-frame.js";
import { textStyle } from "../../../../ui/theme.js";
import { shownName } from "../../../../view/shown-name.js";
import { appSession } from "../../../../session.js";
import type { ArtSource } from "../../../../art/art-source.js";
import type { BoardModel, CharacterPanel, VillainPanel } from "../../../../view/board-model.js";
import { CARD_ASPECT, type Rect } from "../../../../view/layout.js";
import { withoutCaptivesShown } from "../../../../view/loose-captives.js";
import { attachmentPanel, environmentPanel, type TilePanel } from "../../../../view/tile-panels.js";
import { enemyTiles, MINION_TILE, tileGrid, tileRows } from "../../../../view/tile-rows.js";
import { isOwed, openTucked } from "../../character-panel.js";
import { openCardStrip } from "../../card-strip.js";
import type { BoardDrawContext } from "../../context.js";
import { tileDim } from "../../selection.js";
import type { VillainSpot } from "../../zone-drawers.js";
import { drawCompactVillain } from "../../zones.js";
import { drawChosenMinions } from "../minion-choice.js";
import { choosingAmong } from "../play-area.js";
import { drawOpened, drawStack } from "../stacks.js";
import { wholeCard } from "./whole-card.js";
import { drawPictureTile, type PictureTileOptions } from "./picture-tile.js";
import { drawTileArt, drawTilePlate } from "./tile-parts.js";

/** One thing in the row, drawn at whatever slot it is given. */
interface Entry {
  readonly id: InstanceId;
  readonly panel: CharacterPanel;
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
  const told = ({ panel, lead }: TilePanel, host?: InstanceId): Entry =>
    tile(panel, { lead, ...(host ? { host } : {}) });

  const others = model.villains
    .filter((one) => one.panel.instanceId !== model.villain?.instanceId)
    .sort((a, b) => (a.activationOrder ?? 0) - (b.activationOrder ?? 0))
    .map((one): Entry => {
      const entry = tile(one.panel, { lead: leadOf(one) });
      return one.defeated ? { ...entry, paint: (rowCtx, at) => drawCompactVillain(rowCtx, at, one) } : entry;
    });
  const enemies = [...others, ...model.minions.map((minion) => tile(minion))];
  const game = appSession().store.state.game;
  const extras = [
    // Those on a villain who is a side of the table lie here too: his side draws none (`side-panel.ts`).
    ...(model.villain?.attachments ?? []).map((chip) =>
      told(attachmentPanel(chip, isOwed(ctx, chip)), model.villain!.instanceId),
    ),
    ...model.environments.map((one) => told(environmentPanel(one, shownName(game, one.instanceId, one.name)))),
  ];

  if (active) {
    const seat = seatOf(active.instanceId);
    const at = spot ?? { ...rect, width: Math.round(rect.width * 0.3) };
    drawPictureTile(ctx, at, { ...active, attachments: [] }, seat ? { lead: leadOf(seat) } : {});
  } else if (!villainAside && spot)
    ctx.scene.add.text(spot.x + 4, spot.y + 4, t("board.noVillain"), textStyle(typeRole.label, surface.paper.hex, 0.8));

  const layout = enemyTiles(rect, enemies.length, extras.length, villainAside);
  const folded = layout.extras !== null && layout.extraTiles.length === 0;
  // A pile answers no question about one card in it, so those lie out in the row while there is one.
  const spread =
    folded &&
    choosingAmong(
      ctx,
      extras.map((entry) => entry.panel),
    );
  const entries = spread ? [...enemies, ...extras] : enemies;
  const area = spread ? rect : layout.enemies;
  const slots = spread
    ? (villainAside ? tileGrid : tileRows)(rect, entries.length, MINION_TILE).slots
    : layout.rows.slots;
  if (folded && !spread) drawPile(ctx, layout.extras!, extras);
  layout.extraTiles.forEach((at, index) => extras[index]!.paint(ctx, at));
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

/** Several cards on one pile, the edges of those under it showing, with how many there are: a press opens them all. */
function drawPile(ctx: BoardDrawContext, rect: Rect, cards: readonly Entry[]): void {
  const { scene } = ctx;
  const ids = cards.map((entry) => entry.id);
  const dim = Math.max(...ids.map((id) => tileDim(ctx.controller.selection, id)));
  const held = cards.flatMap((entry) => [entry.id, ...entry.panel.attachments.map((one) => one.instanceId)]);
  const owed = held.some((id) => ctx.marks?.owed?.has(id) ?? false);
  const usable = owed || held.some((id) => ctx.marks?.usableAbilities.has(id) ?? false);
  const g = scene.add.graphics();
  const step = 4;
  const shown = Math.min(3, cards.length);
  const card: Rect = { ...rect, width: rect.width - step * (shown - 1), height: rect.height - step * (shown - 1) };
  for (let back = shown - 1; back >= 0; back -= 1) {
    const at: Rect = { ...card, x: card.x + back * step, y: card.y + (shown - 1 - back) * step };
    fillCardShape(g.fillStyle(back === 0 ? surface.ink.hex : surface.parchment.hex, 1), at);
    strokeCardShape(g.lineStyle(1.5, surface.ink.hex, 1), at);
  }
  const front: Rect = { ...card, y: card.y + (shown - 1) * step };
  const art: ArtSource | null = cards[0]!.panel.art;
  drawTileArt(ctx, front, art, dim);
  strokeCardShape(scene.add.graphics().lineStyle(2.5, usable ? signal.caution.hex : surface.ink.hex, 1), front);
  const words = t("board.tile.villainCards", { count: cards.length });
  drawTilePlate(
    scene,
    { x: front.x, y: front.y + front.height - 16, width: front.width, height: 16 },
    words,
    "note",
    dim,
  );
  if (owed) drawTilePlate(scene, { ...front, height: 16 }, t("attached.owed"), "danger", dim);
  for (const id of ids) ctx.frame.hitRects.set(id, front);
  openTucked(ctx, rect, ids, ids[0]!, t("board.tile.villainCardsTitle"));
}
