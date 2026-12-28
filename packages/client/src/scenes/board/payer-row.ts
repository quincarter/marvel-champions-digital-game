/**
 * Every card that can pay, as small pictures in the payment's box: the resources each gives as their shapes, a check on
 * the picked ones. A press is the press of the card itself.
 */

import { cardOf, identityFace, type InstanceId } from "@mc/engine";
import { artFor } from "../../art/art-source.js";
import { drawArt } from "../../art/card-art.js";
import { appSession } from "../../session.js";
import { accent, hit, signal, surface, typeRole } from "../../tokens.js";
import { textStyle } from "../../ui/theme.js";
import { fitText } from "../../ui/widgets.js";
import { faceOf } from "../../view/board-model.js";
import { hoverSlotOf } from "../../view/card-hover.js";
import { CARD_ASPECT, type Rect } from "../../view/layout.js";
import {
  fromHand,
  GAP,
  LEAST_TILE,
  payerOrder,
  payerRow,
  payerNote,
  payersBesideWords,
  payersInRow,
  payersOf,
} from "../../view/payer-row.js";
import { payerKey, tileCardOf, type PaymentSourceView, type PaymentView } from "../../view/payment-model.js";
import { stripRowOf } from "../../view/prompt-box-layout.js";
import { resourceGlyph, resourceGlyphSpec } from "../../view/resource-glyphs.js";
import { addBarStop } from "./bar-stops.js";
import type { BoardDrawContext } from "./context.js";
import type { BoxPrompt } from "./prompt-box.js";
import { addTapTarget } from "./tap-target.js";

const BAND = 16;
const CHECK = 8;
/** A box's two edges, beside its row. */
const EDGES = 24;

/** The row's height in a box whose words are `width` wide. */
export const payerRowHeight = (width: number, payment: PaymentView): number =>
  payerRow(width, payersInRow(width, payersOf(payment)).length).height;

/** Whether the box has rows of its own (an X, a cost reduction): with the payers' row too it would reach the piles. */
export const hasRows = (payment: PaymentView): boolean =>
  payment.xPicker !== null || payment.costReductionOptions.length > 0;

/** Where a payment's box reaches to once its row is in it, over the layout's own `box`. */
export function payingRoom(box: Rect, payment: PaymentView): Rect {
  if (hasRows(payment)) return box;
  const by = stripRowOf(payerRowHeight(box.width - EDGES, payment));
  return { ...box, y: box.y - by, height: box.height + by };
}

/** The most a payment's own rows add to a box at a phone's foot, whatever is picked: its hand rises by them. */
export function rowsRise(box: Rect, payment: PaymentView): number {
  if (!hasRows(payment)) return stripRowOf(payerRowHeight(box.width - EDGES, payment));
  return ((payment.xPicker ? 1 : 0) + payment.costReductionOptions.length) * stripRowOf(hit.target);
}

function ordered(payment: PaymentView): readonly PaymentSourceView[] {
  const { game } = appSession().store.state;
  const identities = new Set<InstanceId>(game?.players.map((player) => player.identity.instanceId));
  return payerOrder(payersOf(payment), (source) => identities.has(tileCardOf(source)));
}

/**
 * What can pay from outside the hand, at the end of a box with no height for the row: as many as leave the rest of it
 * `keep`, the identity first. The others glow where they lie. Null with none.
 */
export function payersBeside(
  ctx: BoardDrawContext,
  box: Rect,
  payment: PaymentView,
  keep?: number,
): BoxPrompt["aside"] | null {
  const outside = ordered(payment).filter((source) => !fromHand(source));
  const count = Math.min(outside.length, payersBesideWords(box.width, keep));
  if (count === 0) return null;
  return {
    width: count * (LEAST_TILE + GAP) + GAP,
    draw: (at) => {
      ctx.frame.payersShown = true;
      const height = Math.min(Math.round(LEAST_TILE / CARD_ASPECT), at.height - GAP * 2);
      const y = at.y + (at.height - height) / 2;
      outside
        .slice(0, count)
        .forEach((source, index) =>
          drawPayer(ctx, { x: at.x + index * (LEAST_TILE + GAP), y, width: LEAST_TILE, height }, source, index),
        );
    },
  };
}

export function drawPayerRow(ctx: BoardDrawContext, at: Rect, payment: PaymentView): void {
  ctx.frame.payersShown = true;
  const sources = payersInRow(at.width, ordered(payment));
  const { slots } = payerRow(at.width, sources.length);
  sources.forEach((source, index) => {
    const slot = slots[index]!;
    drawPayer(ctx, { ...slot, x: at.x + slot.x, y: at.y + slot.y }, source, index);
  });
}

function drawPayer(ctx: BoardDrawContext, rect: Rect, source: PaymentSourceView, index: number): void {
  const { scene } = ctx;
  const game = appSession().store.state.game!;
  const id = tileCardOf(source);
  const card = cardOf(game, id);
  const art = card ? ctx.art.request(scene, artFor(card, faceOf(game, id))) : null;
  const ground = scene.add.graphics();
  ground.fillStyle(surface.parchment.hex, 1).fillRect(rect.x, rect.y, rect.width, rect.height);
  if (!drawArt(scene, art, rect, { fit: "cover" })) {
    const player = game.players.find((seat) => seat.identity.instanceId === id);
    const name = player ? identityFace(game, player).face.faceName : (card?.name ?? "");
    const words = scene.add
      .text(rect.x + rect.width / 2, rect.y + 4, name, textStyle(typeRole.label, surface.ink.hex))
      .setOrigin(0.5, 0);
    fitText(words, rect.width - 4, typeRole.label.size);
  }
  const over = scene.add.graphics();
  // Faded where it cannot be spent now; the band below says so without color.
  const blocked = Boolean(source.notFor || source.lockedReason);
  if (blocked) over.fillStyle(surface.ink.hex, 0.45).fillRect(rect.x, rect.y, rect.width, rect.height);
  const band: Rect = { x: rect.x, y: rect.y + rect.height - BAND, width: rect.width, height: BAND };
  over.fillStyle(surface.ink.hex, 0.9).fillRect(band.x, band.y, band.width, band.height);
  const icons = source.notFor
    ? "\u00d7"
    : (Object.entries(source.pool) as [keyof PaymentSourceView["pool"], number][])
        .flatMap(([type, count]) => Array.from({ length: count }, () => resourceGlyph(type)))
        .join("");
  const glyphs = scene.add
    .text(
      band.x + band.width / 2,
      band.y + band.height / 2,
      icons || "0",
      textStyle(resourceGlyphSpec({ ...typeRole.emphasis, size: 12 }), surface.paper.hex),
    )
    .setOrigin(0.5);
  if (glyphs.width > band.width - 2) glyphs.setScale((band.width - 2) / glyphs.width);
  const note = payerNote(source);
  let top = rect.y;
  if (note !== null) {
    const said = scene.add
      .text(rect.x + rect.width / 2, rect.y + 2, note, textStyle(typeRole.label, surface.paper.hex))
      .setLetterSpacing(0)
      .setOrigin(0.5, 0)
      .setAlign("center")
      .setWordWrapWidth(rect.width - 4);
    // A name is never broken: one wider than the card ("Star-Lord") is drawn a little smaller.
    said.setScale(Math.min(1, (rect.width - 4) / said.width));
    top += Math.ceil(said.displayHeight) + 3;
    over.fillStyle(surface.ink.hex, 0.9).fillRect(rect.x, rect.y, rect.width, top - rect.y);
  }
  over
    .lineStyle(source.spent ? 3 : 1, source.spent ? accent.heroRed.hex : surface.ink.hex, 1)
    .strokeRect(rect.x, rect.y, rect.width, rect.height);
  if (source.spent) {
    const x = rect.x + rect.width - CHECK - 1;
    const y = top + CHECK + 1;
    over.fillStyle(signal.heal.hex, 1).fillCircle(x, y, CHECK);
    over.lineStyle(2.5, surface.paper.hex, 1);
    over.lineBetween(x - 4, y, x - 1, y + 3).lineBetween(x - 1, y + 3, x + 4, y - 3);
  }

  // The same press as the card's own, in the hand or as a tile beside it (`hand.ts#drawPaymentTable`): one that cannot
  // pay for this card opens it, and its inspect panel says why.
  const handCard = source.kind === "handCard" && fromHand(source);
  const press = (): void =>
    source.notFor
      ? ctx.inspect(source.instanceId)
      : ctx.handAsk?.hand?.payment
        ? ctx.handAsk.press(source.instanceId)
        : handCard
          ? void ctx.controller.payWithCard(source.instanceId)
          : ctx.controller.togglePaymentOption(source.optionId);
  addTapTarget(scene, rect, { onTap: press, onInspect: () => ctx.inspect(id) });
  addBarStop(ctx, rect, press, { inspect: () => ctx.inspect(id), zoom: { id }, key: `payer:${payerKey(source)}` });
  ctx.frame.focusRects.set(`payer:${source.optionId}`, rect);
  if (card)
    ctx.frame.cardHovers.set(hoverSlotOf(card.id, `payer${index}`), {
      ...rect,
      cardId: card.id,
      face: faceOf(game, id),
    });
}
