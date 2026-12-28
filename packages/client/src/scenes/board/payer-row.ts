/**
 * Every card that can pay, as small pictures in the payment's box: the resources each gives as their shapes, a check on
 * the picked ones. A press is the press of the card itself.
 */

import { cardOf, identityFace, type InstanceId } from "@mc/engine";
import type Phaser from "phaser";
import { artFor } from "../../art/art-source.js";
import { drawArt } from "../../art/card-art.js";
import { t } from "../../i18n/translate.js";
import { appSession } from "../../session.js";
import { accent, hit, signal, surface, typeRole } from "../../tokens.js";
import { textStyle } from "../../ui/theme.js";
import { fitText } from "../../ui/widgets.js";
import { faceOf } from "../../view/board-model.js";
import { hoverSlotOf } from "../../view/card-hover.js";
import { CARD_ASPECT, type Rect } from "../../view/layout.js";
import {
  columnsIn,
  fromHand,
  GAP,
  LEAST_TILE,
  payerOrder,
  payerPage,
  payerRow,
  payerRowWidth,
  payerNote,
  payersBesideWords,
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

/**
 * What a box's row holds: every payer. A box with rows of its own has one only where something outside the hand can
 * pay, since the hand's cards glow right beside it.
 */
function inRow(payment: PaymentView): readonly PaymentSourceView[] {
  const payers = payersOf(payment);
  return hasRows(payment) && payers.every(fromHand) ? [] : payers;
}

/** The row's height in a box whose words are `width` wide: one line however many can pay, 0 with none. */
export const payerRowHeight = (width: number, payment: PaymentView): number =>
  payerRow(width, Math.min(inRow(payment).length, columnsIn(width))).height;

/** The width the row would like, for a box that stands it beside its stepper or its one choice. */
export const payerRowWanted = (payment: PaymentView): number => payerRowWidth(inRow(payment).length);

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
  const payers = payerRowHeight(box.width - EDGES, payment);
  if (!hasRows(payment)) return stripRowOf(payers);
  const choices = payment.costReductionOptions.length;
  const rows = (payment.xPicker ? 1 : 0) + choices;
  // The payers stand beside the stepper or the one choice (`promptBoxLayout`), else on a row of their own.
  const beside = payment.xPicker !== null || choices === 1;
  return rows * stripRowOf(hit.target) + (beside ? Math.max(0, payers - hit.target) : stripRowOf(payers));
}

/** Every payer, the identity first, then what else lies in play, then the hand. */
function ordered(payment: PaymentView) {
  const { game } = appSession().store.state;
  const identities = new Set<InstanceId>(game?.players.map((player) => player.identity.instanceId));
  const isIdentity = (source: PaymentSourceView): boolean => identities.has(tileCardOf(source));
  return { sources: payerOrder(payersOf(payment), isIdentity), isIdentity };
}

/** Which page of its payers each board's box is on, for one payment. */
const PAGES = new WeakMap<Phaser.Scene, { readonly payment: string; readonly page: number }>();

/** The box closed: the next one opens on its first page. */
export const forgetPayerPage = (scene: Phaser.Scene): void => void PAGES.delete(scene);

const paymentKey = (payment: PaymentView): string => `${payment.subject}|${payment.headline}`;

/** The row in `slots`: the cards of this page, then the "+N" tile that brings the next where some are left out. */
function drawPage(
  ctx: BoardDrawContext,
  payment: PaymentView,
  columns: number,
  slots: (count: number) => Rect[],
  holds: (source: PaymentSourceView) => boolean = () => true,
) {
  const { sources: every, isIdentity } = ordered(payment);
  const sources = every.filter(holds);
  const held = PAGES.get(ctx.scene);
  const page = held?.payment === paymentKey(payment) ? held.page : 0;
  const { shown, more } = payerPage(columns, sources, isIdentity, page);
  // A cut row's "+N" keeps the last place on every page, however many the page holds: a second tap picks no card.
  const count = more > 0 ? Math.max(columns, shown.length + 1) : shown.length;
  const places = slots(count);
  shown.forEach((source, index) => drawPayer(ctx, places[index]!, source, index));
  if (more === 0) return;
  drawMore(ctx, places[count - 1]!, more, () => {
    PAGES.set(ctx.scene, { payment: paymentKey(payment), page: page + 1 });
    ctx.requestDraw();
  });
}

/** The tile at the end of a cut row: how many more can pay, in words and a number; a press shows the next of them. */
function drawMore(ctx: BoardDrawContext, rect: Rect, more: number, press: () => void): void {
  const { scene } = ctx;
  const ground = scene.add.graphics();
  ground.fillStyle(surface.ink.hex, 1).fillRect(rect.x, rect.y, rect.width, rect.height);
  ground.lineStyle(1, surface.paper.hex, 1).strokeRect(rect.x + 1, rect.y + 1, rect.width - 2, rect.height - 2);
  const count = scene.add
    .text(
      rect.x + rect.width / 2,
      rect.y + rect.height / 2,
      `+${more}`,
      textStyle(typeRole.barTitle, surface.paper.hex),
    )
    .setOrigin(0.5, 0.8);
  fitText(count, rect.width - 4, typeRole.barTitle.size);
  const word = scene.add
    .text(
      rect.x + rect.width / 2,
      rect.y + rect.height / 2 + 4,
      t("board.bar.morePayers"),
      textStyle(typeRole.label, surface.paper.hex),
    )
    .setLetterSpacing(0)
    .setOrigin(0.5, 0);
  fitText(word, rect.width - 4, typeRole.label.size);
  addTapTarget(scene, rect, { onTap: press, onInspect: press });
  addBarStop(ctx, rect, press, { key: "payer:more" });
  ctx.frame.focusRects.set("payer:more", rect);
}

/**
 * What can pay from outside the hand, at the end of a box with no height for a row (the hand's cards glow right beside
 * it): as many as leave the rest of it `keep`, the identity first, and a "+N" tile for the others. Null with none.
 */
export function payersBeside(
  ctx: BoardDrawContext,
  box: Rect,
  payment: PaymentView,
  keep?: number,
): BoxPrompt["aside"] | null {
  const outside = payersOf(payment).filter((source) => !fromHand(source));
  if (outside.length === 0) return null;
  const columns = Math.min(outside.length, Math.max(2, payersBesideWords(box.width, keep)));
  return {
    width: columns * (LEAST_TILE + GAP) + GAP,
    draw: (at) => {
      ctx.frame.payersShown = true;
      const height = Math.min(Math.round(LEAST_TILE / CARD_ASPECT), at.height - GAP * 2);
      const y = at.y + (at.height - height) / 2;
      drawPage(
        ctx,
        payment,
        columns,
        (count) =>
          Array.from({ length: count }, (_, index) => ({
            x: at.x + index * (LEAST_TILE + GAP),
            y,
            width: LEAST_TILE,
            height,
          })),
        (source) => !fromHand(source),
      );
    },
  };
}

export function drawPayerRow(ctx: BoardDrawContext, at: Rect, payment: PaymentView): void {
  ctx.frame.payersShown = true;
  drawPage(ctx, payment, columnsIn(at.width), (count) =>
    payerRow(at.width, count).slots.map((slot) => ({ ...slot, x: at.x + slot.x, y: at.y + slot.y })),
  );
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
