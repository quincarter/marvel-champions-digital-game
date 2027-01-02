/**
 * The payment bar that sits over the hand while a card is being paid for.
 */

import type Phaser from "phaser";
import { cardOf, type InstanceId } from "@mc/engine";
import { drawArt } from "../../art/card-art.js";
import { appSession } from "../../session.js";
import { artFor } from "../../art/art-source.js";
import { faceOf } from "../../view/board-model.js";
import { t } from "../../i18n/translate.js";
import { accent, surface, typeRole } from "../../tokens.js";
import { textStyle } from "../../ui/theme.js";
import { fitText, fitWrapped, McButton } from "../../ui/widgets.js";
import type { Rect } from "../../view/layout.js";
import { BAR_EDGE, BAR_ROW, paymentBarLayout } from "../../view/payment-bar-layout.js";
import { ICON_ROOM, iconSpots, type OwedResource } from "../../view/owed-resources-text.js";
import {
  closedPaymentBoxLines,
  overpayLines,
  paymentBoxLines,
  stillNeeds,
  type PaymentBoxLine,
} from "../../view/payment-box-lines.js";
import type { PaymentView } from "../../view/payment-model.js";
import { resourceGlyph, resourceGlyphSpec } from "../../view/resource-glyphs.js";
import type { BoardDrawContext } from "./context.js";
import { addBarButton, addBarCancel } from "./bar-stops.js";
import { drawPayerRow, hasRows, payerRowHeight, payerRowWanted, payersBeside } from "./payer-row.js";
import { focusKey } from "./selection.js";
import type { TableAsk } from "./table-targeting.js";
import { drawPromptBox, type BarTone, type BoxButton, type BoxPrompt } from "./prompt-box.js";
import { promptPips } from "../../view/prompt-box-layout.js";

/**
 * "PAYING 1 / 3 — Photon Blast → Klaw. Tap cards to spend." on Hero Red, with
 * Pay and Cancel, exactly as `Board - Phone` frames the mode.
 *
 * The mock's bar carries only Cancel, and commits the moment the count fills.
 * This one has an explicit Pay because a payment can legitimately exceed the
 * printed cost — "spend X [energy]" counts every resource beyond the fixed
 * cost, so auto-committing at the first sufficient selection would take that
 * choice away (docs/phase2-core-set.md §3, "Spend X").
 */
/** The bar's lines start here and shrink only as far as they must to fit their rect. */
const WORDS_SIZE = 13;

export function drawPaymentBar(ctx: BoardDrawContext, rect: Rect, payment: PaymentView, tone: BarTone = "strip"): void {
  if (tone === "box") return drawPaymentBox(ctx, rect, payment);
  const { scene, controller } = ctx;
  // Where each part sits is `view/payment-bar-layout.ts`'s decision. The bar's bottom row stays where the one-row bar
  // sits; a bar with more rows (a phone's X stepper, the lock note) grows upward over the table above the hand.
  const reductions = payment.costReductionOptions;
  const picker = payment.xPicker;
  // The order note is the touch path to what a hover shows on a mouse: the small-screen board has no hover.
  const orderNote = ctx.smallScreen ? payment.orderNote : null;
  // A card's whole sentence about overpaying: wrapped first, so its row is as tall as its words.
  const hint = payment.overpayHint
    ? scene.add
        .text(0, 0, payment.overpayHint.text, textStyle(typeRole.emphasis, surface.paper.hex))
        .setWordWrapWidth(rect.width - 2 * BAR_EDGE)
    : null;
  const layout = paymentBarLayout(rect.width, {
    stepper: picker !== null,
    reductions: reductions.length,
    payLabel: payment.payLabel !== null,
    overpaid: payment.overpaidNote !== null,
    lock: payment.lockedNote !== null,
    helperLines: payment.helperLines.length,
    orderNote: orderNote !== null,
    hint: hint ? Math.ceil(hint.height) + 4 : 0,
  });
  const originX = rect.x;
  const originY = rect.y + BAR_ROW - layout.height;
  ctx.frame.askStrip = { x: originX, y: originY, width: rect.width, height: layout.height };
  const at = (r: Rect): Rect => ({ x: originX + r.x, y: originY + r.y, width: r.width, height: r.height });
  const g = scene.add.graphics();
  g.fillStyle(accent.heroRed.hex, 1).fillRect(originX, originY, rect.width, layout.height);
  g.fillStyle(surface.ink.hex, 1).fillRect(originX, originY, rect.width, 3);

  const count = at(layout.count);
  fitText(
    scene.add
      .text(
        count.x,
        count.y + count.height / 2,
        t("board.bar.paying", { paid: payment.paid, required: payment.requiredLabel }),
        textStyle(typeRole.barTitle, surface.paper.hex),
      )
      .setOrigin(0, 0.5)
      .setLetterSpacing(1),
    count.width,
    typeRole.barTitle.size,
  );

  // A line of the bar's words in its own rect, shrunk to fit and never past `lines` lines.
  const words = (r: Rect, text: string, lines: number): Phaser.GameObjects.Text => {
    const box = at(r);
    const t = scene.add
      .text(box.x, box.y + box.height / 2, text, textStyle(typeRole.emphasis, surface.paper.hex))
      .setOrigin(0, 0.5);
    fitWrapped(t, box.width, lines, WORDS_SIZE);
    return t;
  };

  // A `playCostReduction` ability (docs/phase7-wave3.md §3.20; Star-Lord's "What could go wrong?") is never
  // guessed for the player — it costs its own price (dealing yourself a facedown encounter card, here), so it
  // sits beside Pay/Cancel as its own toggle, not folded into "tap cards to spend" the way an ordinary source is.
  reductions.forEach((option, index) => {
    const chip = layout.reductions[index];
    if (!chip) return;
    const active = payment.reductions.some(
      (r) => r.instanceId === option.instanceId && r.abilityId === option.abilityId,
    );
    addBarButton(ctx, {
      kind: active ? "primary" : "secondary",
      label: t(active ? "board.bar.using" : "board.bar.use", { option: option.label }),
      type: typeRole.label,
      rect: at(chip),
      onClick: () => controller.toggleCostReduction(option),
    });
  });

  // The X picker (a card printed with an X cost): minus, "X 2", plus.
  if (picker && layout.stepper) {
    const lessRect = at(layout.stepper.less);
    const moreRect = at(layout.stepper.more);
    const labelRect = at(layout.stepper.label);
    ctx.frame.buttons.push(
      new McButton(scene, {
        kind: "secondary",
        label: "-",
        type: typeRole.label,
        rect: lessRect,
        enabled: picker.value > picker.min,
        reason: t("board.bar.xMin", { min: picker.min }),
        onClick: () => controller.stepX(-1),
      }),
      new McButton(scene, {
        kind: "secondary",
        label: "+",
        type: typeRole.label,
        rect: moreRect,
        enabled: picker.value < picker.max,
        reason: t("board.bar.xMax", { max: picker.max }),
        onClick: () => controller.stepX(1),
      }),
    );
    fitText(
      scene.add
        .text(
          labelRect.x + labelRect.width / 2,
          labelRect.y + labelRect.height / 2,
          `X ${picker.value}`,
          textStyle(typeRole.barTitle, surface.paper.hex),
        )
        .setOrigin(0.5, 0.5),
      labelRect.width - 4,
      typeRole.barTitle.size,
    );
    ctx.frame.focusRects.set(focusKey({ kind: "xLess" }), lessRect);
    ctx.frame.focusRects.set(focusKey({ kind: "xMore" }), moreRect);
  }

  // What the picks add beyond the cost, and who helped pay: counted from the engine's own query, never worked out here.
  const over = payment.overpaidNote ? ` ${payment.overpaidNote}.` : "";
  const held = payment.lockedNote ? ` ${payment.lockedNote}.` : "";
  const helped = payment.helperLines.map((line) => ` ${line}.`).join("");
  const prose = `${payment.headline}.${whatToSpend(payment)}`;
  const line = words(layout.prose, layout.inlineNotes ? `${prose}${over}${held}${helped}` : prose, 2);
  drawOwedIcons(scene, line, payment.outstanding);
  if (layout.over && payment.overpaidNote) words(layout.over, `${payment.overpaidNote}.`, 1);
  if (layout.lock && payment.lockedNote) words(layout.lock, `${payment.lockedNote}.`, 2);
  layout.helpers.forEach((row, index) => words(row, `${payment.helperLines[index] ?? ""}.`, 1));
  if (layout.order && orderNote) words(layout.order, orderNote, 3);
  if (layout.hint && hint) {
    const row = at(layout.hint);
    // Made before the bar's ground was painted: back over it.
    scene.children.bringToTop(hint.setPosition(row.x, row.y + 2));
    if (payment.overpayHint?.met) lightUp(scene, hint);
  }

  const payRect = at(layout.pay);
  // Pay and Cancel are focus stops (a pad's D-pad reaches them, A presses) and Start pays: `bar-stops.ts`.
  addBarButton(
    ctx,
    {
      kind: "secondary",
      label: payment.payLabel ?? t("choice.pay"),
      type: typeRole.label,
      rect: payRect,
      enabled: payment.payReady,
      ...(payment.blockedBy ? { reason: payment.blockedBy } : {}),
      onClick: () => void controller.commitPayment(),
    },
    { primary: true },
  );
  const cancelRect = at(layout.cancel);
  addBarCancel(ctx, {
    kind: "quiet",
    label: t("common.cancel"),
    type: typeRole.label,
    rect: cancelRect,
    onClick: () => controller.cancel(),
  });
  // Also registered under their own names so a headless click-through can find a real screen coordinate
  // (`scenes/board.ts`'s own `__mcBoardDebug`) instead of a hardcoded pixel guess.
  ctx.frame.focusRects.set("payment:pay", payRect);
  ctx.frame.focusRects.set("payment:cancel", cancelRect);
}

/** What follows the headline: the price, the instruction, what is still owed and what a counter cost leaves. */
function whatToSpend(payment: PaymentView, instruction = t("board.bar.tapToSpend")): string {
  const owed = stillNeeds(payment);
  const outstanding = owed ? ` ${owed}` : "";
  // The price note comes before the instruction: a denominator that isn't the number printed on the card is
  // the first thing a player will question, and "tap cards to spend" can wait behind the answer.
  const note = payment.priceNote ? ` ${payment.priceNote}.` : "";
  // A search that finds nothing unless a card in hand pays for it says which card, ahead of the instruction (#966).
  const search = payment.searchNote ? ` ${payment.searchNote}.` : "";
  // A counter spent as a cost, before and after ("Web-Shooter 2 → 1"): after the instruction and the still-needs note, which the 2-line box must not clamp off.
  const counters = payment.counterNotes.map((line) => ` ${line}.`).join("");
  return `${note}${search} ${instruction}${outstanding}${counters}`;
}

/**
 * The same payment in a low box at a phone's foot: a small picture of the card, how much is paid, and Pay once it can
 * be pressed. What each card on the table and in the hand can do is said on the card.
 */
export function drawPaymentFoot(
  ctx: BoardDrawContext,
  box: Rect,
  payment: PaymentView,
  /** A payment the game asks for as a decision: its words, and its own ways to answer. */
  ask: Pick<TableAsk, "question" | "buttons"> | null = null,
  /** Where the buttons stand when the words and they are two boxes, one at each side of the hand. */
  buttonsAt: Rect | null = null,
): void {
  const { scene, controller } = ctx;
  const full = payment.paid >= payment.required || payment.payReady;
  const owed = whatToSpend(payment, "").trim();
  // What the mark on the last card picked says, once there is an order to change.
  const under = payment.sources.find((source) => source.underSubject !== null)?.underSubject;
  const order = under ? t("board.bar.markUnder", { name: under }) : t("board.bar.markOnTop");
  const ordered = payment.spent.size > 1 && payment.orderNote !== null ? ` ${order}` : "";
  const notes = paymentNotes(ctx, payment, null);
  const overpaying = overpayLines(payment).map(boxLine(scene, payment));
  const sentence = (said: string): string => (/[.?!]$/.test(said) ? said : `${said}.`);
  const asked = [payment.headline, ask?.question].flatMap((said) => (said ? [sentence(said)] : [])).join(" ");
  const what = payment.payReady && !ask ? t("board.bar.readyFor", { what: payment.headline }) : asked;
  // Beside the hand there is no height for the row: what can pay stands at the end of the words.
  const aside = buttonsAt ? payersBeside(ctx, box, payment) : null;
  const instruction = aside || (payment.payReady && !ask) ? "" : ` ${t("board.bar.tapGlowing")}`;
  const words: BoxPrompt = {
    title: t("board.bar.paidOf", { paid: payment.paid, total: payment.requiredLabel }),
    lines: [
      // The order takes the instruction's place: it matters from the second card on, when that has been read.
      { text: `${what}${ordered || instruction}` },
      ...(owed
        ? [
            {
              text: owed,
              drawn: (line: Phaser.GameObjects.Text) =>
                drawOwedIcons(scene, line, payment.outstanding, surface.inkOnHue.hex),
            },
          ]
        : []),
      ...notes.map((text) => ({ text })),
      ...overpaying,
    ],
    beside: true,
    ...(aside ? { aside } : buttonsAt ? {} : paymentStrip(ctx, payment)),
    ...paymentRows(ctx, payment),
    progress: { text: "", paid: payment.paid, pips: promptPips(payment.required, payment.requiredLabel) },
  };
  const buttons: Partial<BoxPrompt> = {
    // Until the cost is met there is nothing to press but the cards.
    ...(ask ? footButtons(ask.buttons) : null),
    ...(full && !ask
      ? { primary: { ...payButton(controller, payment), width: FOOT_PAY, wrap: true, wrapFit: true } }
      : {}),
    ...(ask ? {} : { cancel: { label: t("common.cancel"), onClick: () => controller.cancel(), width: FOOT_CANCEL } }),
    placed: ({ primary, cancel }) => {
      if (ask) return ask.buttons.placed?.({ primary, cancel });
      if (primary) ctx.frame.focusRects.set("payment:pay", primary);
      ctx.frame.focusRects.set("payment:cancel", cancel!);
    },
  };
  if (buttonsAt) {
    // A press on the words reads the card that asks, wherever they are.
    const { onTitle, ...pressed } = buttons;
    drawPromptBox(ctx, buttonsAt, { title: "", beside: true, ...pressed });
    drawPromptBox(ctx, box, { ...words, ...(onTitle ? { onTitle } : {}) });
  } else drawPromptBox(ctx, box, { ...words, ...costPicture(ctx, payment.subject), ...buttons });
}

/** A decision's own buttons, as wide as a payment's. */
const footButtons = ({ primary, cancel, onTitle }: TableAsk["buttons"]): Partial<BoxPrompt> => ({
  ...(primary ? { primary: { ...primary, width: FOOT_PAY, wrap: true, wrapFit: true } } : {}),
  ...(cancel ? { cancel: { ...cancel, width: FOOT_CANCEL, wrap: true, wrapFit: true } } : {}),
  ...(onTitle ? { onTitle } : {}),
});

/** A small picture of the card a cost is for, at the head of its box. */
export function costPicture(ctx: BoardDrawContext, id: InstanceId | null): Pick<BoxPrompt, "picture"> {
  const { scene } = ctx;
  const { game } = appSession().store.state;
  const card = id !== null && game ? cardOf(game, id) : undefined;
  if (id === null || !game) return {};
  const art = card ? ctx.art.request(scene, artFor(card, faceOf(game, id))) : null;
  return {
    picture: (at: Rect) => {
      if (!drawArt(scene, art, at, { fit: "contain" }))
        scene.add.graphics().fillStyle(surface.parchment.hex, 1).fillRect(at.x, at.y, at.width, at.height);
      scene.add.graphics().lineStyle(2, surface.inkOnHue.hex, 1).strokeRect(at.x, at.y, at.width, at.height);
    },
  };
}

/** What a corner box keeps for its count, Pay and Cancel side by side. */
const BUTTONS_LEAST = 288;
const FOOT_PAY = 72;
const FOOT_CANCEL = 84;

const payButton = (controller: BoardDrawContext["controller"], payment: PaymentView): BoxButton => ({
  label: payment.payLabel ?? t("choice.pay"),
  enabled: payment.payReady,
  ...(payment.blockedBy ? { reason: payment.blockedBy } : {}),
  onClick: () => void controller.commitPayment(),
});

const paymentNotes = (ctx: BoardDrawContext, payment: PaymentView, order = payment.orderNote): string[] =>
  [
    payment.overpaidNote ? `${payment.overpaidNote}.` : null,
    payment.lockedNote ? `${payment.lockedNote}.` : null,
    ...payment.helperLines.map((line) => `${line}.`),
    ctx.smallScreen && payment.orderNote ? order : null,
  ].filter((text): text is string => text !== null);

/** Every card that can pay, as a row in the box. */
const paymentStrip = (ctx: BoardDrawContext, payment: PaymentView): Pick<BoxPrompt, "strip"> =>
  payerRowWanted(payment) === 0
    ? {}
    : {
        strip: {
          height: (width: number) => payerRowHeight(width, payment),
          wanted: payerRowWanted(payment),
          draw: (at) => drawPayerRow(ctx, at, payment),
        },
      };

/** The X stepper and the cost reductions, where this payment has them. */
function paymentRows(ctx: BoardDrawContext, payment: PaymentView): Pick<BoxPrompt, "stepper" | "choices"> {
  const { scene, controller } = ctx;
  const picker = payment.xPicker;
  const step = (by: number, label: string, enabled: boolean, reason: string) => ({
    label,
    enabled,
    reason,
    onClick: () => controller.stepX(by),
  });
  return {
    ...(picker
      ? {
          stepper: {
            value: `X ${picker.value}`,
            less: step(-1, "-", picker.value > picker.min, t("board.bar.xMin", { min: picker.min })),
            more: step(1, "+", picker.value < picker.max, t("board.bar.xMax", { max: picker.max })),
            place: (less, more) => {
              ctx.frame.buttons.push(new McButton(scene, less), new McButton(scene, more));
              ctx.frame.focusRects.set(focusKey({ kind: "xLess" }), less.rect);
              ctx.frame.focusRects.set(focusKey({ kind: "xMore" }), more.rect);
            },
          },
        }
      : {}),
    choices: payment.costReductionOptions.map((option) => {
      const active = payment.reductions.some(
        (r) => r.instanceId === option.instanceId && r.abilityId === option.abilityId,
      );
      return {
        button: {
          label: t(active ? "board.bar.usingSized" : "board.bar.useSized", {
            option: option.label,
            n: option.amount,
          }),
          selected: active,
          onClick: () => controller.toggleCostReduction(option),
        },
      };
    }),
  };
}

/** A payment line as a prompt box takes it: the owed resources' icons drawn over it, a met overpay line lit. */
const boxLine =
  (scene: Phaser.Scene, payment: PaymentView) =>
  ({ text, optional, owed, lit, short }: PaymentBoxLine) => ({
    text,
    ...(short === undefined ? {} : { short }),
    ...(optional === undefined ? {} : { optional }),
    ...(owed
      ? {
          drawn: (line: Phaser.GameObjects.Text) =>
            drawOwedIcons(scene, line, payment.outstanding, surface.inkOnHue.hex),
        }
      : {}),
    ...(lit ? { drawn: (line: Phaser.GameObjects.Text) => lightUp(scene, line) } : {}),
  });

/** A met condition: its words in paper on an ink plate, beside the check mark the text itself carries. */
function lightUp(scene: Phaser.Scene, line: Phaser.GameObjects.Text): void {
  const { x, y, width, height } = line.getBounds();
  const plate = scene.add.graphics().fillStyle(surface.ink.hex, 1);
  plate.fillRect(x - 4, y - 1, width + 8, height + 2);
  scene.children.moveBelow(plate, line);
  line.setColor(surface.paperOnInk.css);
}

/** The same payment in the prompt box: the card for a title, and everything the strip says under it. */
export function drawPaymentBox(
  ctx: BoardDrawContext,
  box: Rect,
  payment: PaymentView,
  /** A payment the game asks for as a decision: its words, and its own ways to answer. */
  ask: Pick<TableAsk, "question" | "buttons"> | null = null,
): void {
  const { scene, controller } = ctx;
  const aside = hasRows(payment) ? payersBeside(ctx, box, payment, BUTTONS_LEAST) : null;
  const asked = ask?.question ? [{ text: ask.question }] : [];
  drawPromptBox(ctx, box, {
    title: payment.headline,
    compacts: true,
    lines: [
      ...asked,
      ...paymentBoxLines(payment, whatToSpend(payment).trim(), ctx.smallScreen).map(boxLine(scene, payment)),
    ],
    closedLines: [...asked, ...closedPaymentBoxLines(payment, ctx.smallScreen).map(boxLine(scene, payment))],
    ...(aside ? { aside } : hasRows(payment) ? {} : paymentStrip(ctx, payment)),
    ...paymentRows(ctx, payment),
    progress: {
      text: t("board.bar.countOf", { count: payment.paid, total: payment.requiredLabel }),
      paid: payment.paid,
      pips: promptPips(payment.required, payment.requiredLabel),
    },
    ...(ask
      ? ask.buttons
      : {
          primary: payButton(controller, payment),
          cancel: { label: t("common.cancel"), onClick: () => controller.cancel() },
        }),
    placed: ({ primary, cancel }) => {
      if (ask) return ask.buttons.placed?.({ primary, cancel });
      ctx.frame.focusRects.set("payment:pay", primary!);
      ctx.frame.focusRects.set("payment:cancel", cancel!);
    },
  });
}

/** Each owed type's icon, over the room `owedProse` left for it, wherever the wrap put it (issue #1655). */
function drawOwedIcons(
  scene: Phaser.Scene,
  line: Phaser.GameObjects.Text,
  owed: readonly OwedResource[],
  color: number = surface.paper.hex,
): void {
  if (owed.length === 0) return;
  const lines = line.getWrappedText();
  const { context, padding, letterSpacing } = line;
  line.style.syncFont(line.canvas, context);
  const widthOf = (text: string): number => context.measureText(text).width + text.length * letterSpacing;
  // From the origin and the size, not `displayOriginY`: `McLazyText` lays out on a size read, so that is stale here.
  const { width, height } = line;
  const top = line.y - line.originY * height + (padding.top ?? 0);
  const lineHeight = (height - (padding.top ?? 0) - (padding.bottom ?? 0)) / lines.length;
  const left = line.x - line.originX * width + (padding.left ?? 0);
  const size = Number.parseFloat(String(line.style.fontSize));
  const room = widthOf(ICON_ROOM);
  for (const spot of iconSpots(lines)) {
    const entry = owed[spot.entry];
    if (!entry) continue;
    const glyph = scene.add
      .text(
        left + widthOf((lines[spot.line] ?? "").slice(0, spot.start)) + room / 2,
        top + lineHeight * (spot.line + 0.5),
        resourceGlyph(entry.type),
        textStyle(resourceGlyphSpec({ ...typeRole.emphasis, size }), color),
      )
      .setOrigin(0.5, 0.5);
    if (glyph.width > room) glyph.setScale(room / glyph.width);
  }
}
