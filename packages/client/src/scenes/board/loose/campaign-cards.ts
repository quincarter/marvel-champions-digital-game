/**
 * The cards a campaign gave the player, apart from the ones they played (#659): tiles in a row under those on a mat
 * (`play-area.ts`), and small whole cards over the hero's name where the hero is a side of the table
 * (`../side-panel.ts`). Without the room for either they are one more group of the play area.
 */
import { drawArt } from "../../../art/card-art.js";
import type { InstanceId } from "@mc/engine";
import type { CharacterPanel } from "../../../view/board-model.js";
import type { CountedCard } from "../../../view/counted-cards.js";
import { campaignAside } from "../../../view/campaign-row.js";
import { characterCardSpot } from "../../../view/character-card.js";
import type { Rect, TableSide } from "../../../view/layout.js";
import { payingCards } from "../../../view/pay-on-table.js";
import type { PaymentSourceView } from "../../../view/payment-model.js";
import { turnSideways } from "../character-panel.js";
import type { BoardDrawContext } from "../context.js";
import { drawPayMark } from "../hand.js";
import { tileDim } from "../selection.js";
import { slidesAs } from "../slide-tag.js";
import { playItem } from "./group-items.js";
import { paintStrip } from "./stacks.js";
import { drawTileCounter, drawTileName, drawTilePlate } from "./tiles/tile-parts.js";

type Pays = PaymentSourceView | undefined;

function drawEach(
  ctx: BoardDrawContext,
  places: readonly Rect[],
  panels: readonly CharacterPanel[],
  draw: (panel: CharacterPanel, at: Rect, pays: Pays) => void,
): void {
  const { list } = ctx.scene.children;
  const paying = payingCards(ctx.controller.paymentView()?.tableSources ?? []);
  panels.forEach((panel, index) => {
    const id = panel.instanceId;
    const at = places[index]!;
    const from = list.length;
    draw(panel, at, paying.get(id));
    slidesAs(ctx.scene, from, id);
    ctx.frame.inPlay.set(id, list.slice(from));
  });
}

export const drawCampaignTiles = (
  ctx: BoardDrawContext,
  tiles: readonly Rect[],
  panels: readonly CharacterPanel[],
): void => drawEach(ctx, tiles, panels, (panel, at, pays) => playItem(panel, pays).tile(ctx, at, at));

const COUNTER = 20;

/** The whole card, too small for words: gold while it can be used, dark and leaning once exhausted, its uses in a badge. */
function drawSmallCard(ctx: BoardDrawContext, panel: CharacterPanel, at: Rect, pays: Pays): void {
  const { scene } = ctx;
  const id = panel.instanceId;
  const from = scene.children.list.length;
  const usable = ctx.controller.selection.kind === "idle" && ctx.controller.abilityLine(id) !== null;
  paintStrip(ctx, at, at, { id, art: panel.art, dark: panel.exhausted, usable }, (dim) => {
    if (drawArt(scene, ctx.art.request(scene, panel.art), at, { fit: "cover", alpha: dim })) return;
    const words = { x: at.x + 3, y: at.y, width: at.width - 6, height: at.height - 4 };
    drawTileName(scene, { rect: words, lines: 2 }, panel.name, false, dim);
  });
  const uses = ctx.tableMarks?.byCard.get(id)?.find((mark) => mark.kind === "campaign")?.left;
  if (uses !== undefined) {
    const badge = { x: at.x + at.width - COUNTER + 4, y: at.y - 4, width: COUNTER, height: COUNTER };
    drawTileCounter(scene, badge, uses, tileDim(ctx.controller.selection, id));
  }
  if (pays) {
    drawPayMark(ctx, at, pays, 0);
    ctx.frame.paysInRow.add(pays.instanceId);
  }
  const turning = ctx.motion.exhaustMotion(id);
  if (panel.exhausted || turning)
    turnSideways(scene, at, scene.children.list.slice(from), panel.exhausted, turning, true);
}

const COUNT_HEIGHT = 15;

/** A card attached to `host` that counts toward something, its count along its foot. */
function drawCountedCard(ctx: BoardDrawContext, { chip, mark }: CountedCard, at: Rect, host: InstanceId): void {
  const { scene } = ctx;
  const { instanceId: id, art } = chip;
  paintStrip(ctx, at, at, { id, art, dark: false, usable: false, host }, (dim) => {
    drawArt(scene, ctx.art.request(scene, art), at, { fit: "cover", alpha: dim });
    const plate = { x: at.x + 3, y: at.y + at.height - COUNT_HEIGHT - 4, width: at.width - 6, height: COUNT_HEIGHT };
    drawTilePlate(scene, plate, mark.words, mark.tone === "danger" ? "danger" : "ability", dim);
  });
}

export interface CampaignAside {
  /** Where what lies over the side's words ends now. */
  readonly top: number;
  readonly draw: () => void;
}

/**
 * The campaign's cards on `side` over its words, or null where its own card or its face would lose its place to them,
 * or where one of them holds a card, which has no place so small. Those attached to the hero that count lie after them.
 */
export function campaignAsideOf(
  ctx: BoardDrawContext,
  side: TableSide,
  panels: readonly CharacterPanel[],
  room: { readonly stackTop: number; readonly tagFoot: number },
  counted: { readonly host: InstanceId; readonly cards: readonly CountedCard[] },
): CampaignAside | null {
  if (panels.some((panel) => panel.attachments.length > 0)) return null;
  const aside = campaignAside(side, panels.length + counted.cards.length, room.stackTop);
  if (!aside) return null;
  const { card } = side;
  const lies = (stackTop: number) => card && characterCardSpot(side, card, { ...room, stackTop }).mode;
  if (lies(aside.top) !== lies(room.stackTop)) return null;
  return {
    top: aside.top,
    draw: () => {
      for (const panel of panels) ctx.frame.laidAside.add(panel.instanceId);
      drawEach(ctx, aside.cards, panels, (panel, at, pays) => drawSmallCard(ctx, panel, at, pays));
      counted.cards.forEach((card, index) =>
        drawCountedCard(ctx, card, aside.cards[panels.length + index]!, counted.host),
      );
    },
  };
}
