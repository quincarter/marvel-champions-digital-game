/**
 * What a payment says in the prompt box, line by line. A box that has to close up (`view/prompt-box-layout.ts`,
 * `lineSteps`) says each thing on a line of its own and leaves out the ones the player can do without, never what is
 * still owed, what bars Pay, why a card is held or that the picks overpay.
 */
import { t } from "../i18n/translate.js";
import { owedProse } from "./owed-resources-text.js";
import { resourceCount, type PaymentView } from "./payment-model.js";

export interface PaymentBoxLine {
  readonly text: string;
  /** Left out when the box lacks room, the lowest first; absent: always said. */
  readonly optional?: number;
  /** The line names what is owed, over which the resource icons are drawn. */
  readonly owed?: true;
  /** The overpaying line once its condition is met, drawn lit. */
  readonly lit?: true;
  /** Said instead where `text` would wrap into a tall, narrow column. */
  readonly short?: string;
}

const DROP = { instruction: 0, order: 1, counters: 2, helpers: 3, overpay: 4 } as const;

const sentence = (text: string): string => (/[.!?]$/.test(text) ? text : `${text}.`);

/** "Still needs 1 physical.", or nothing when no typed requirement is open. */
export function stillNeeds(payment: Pick<PaymentView, "outstanding">): string {
  const owed = owedProse(payment.outstanding, ({ type, count }) => resourceCount(count, type));
  return owed ? t("board.bar.stillNeeds", { what: owed }) : "";
}

/** The engine's reason Pay is shut with the count full, where no other line says why. */
function barred(payment: PaymentView): string | null {
  const unexplained =
    !payment.payReady &&
    !payment.judging &&
    payment.paid >= payment.required &&
    payment.outstanding.length === 0 &&
    payment.lockedNote === null;
  return unexplained && payment.blockedBy ? sentence(payment.blockedBy) : null;
}

/** The box's lines while it has room: `spend` (the price, the instruction and what is owed as one) and the notes. */
export function paymentBoxLines(payment: PaymentView, spend: string, smallScreen: boolean): readonly PaymentBoxLine[] {
  const always = notes(payment, smallScreen).map(({ optional: _, ...line }) => line);
  return [{ text: spend, owed: true }, ...always];
}

/** The same, one thing a line, for a box that has to close up. */
export function closedPaymentBoxLines(payment: PaymentView, smallScreen: boolean): readonly PaymentBoxLine[] {
  const owed = stillNeeds(payment);
  return [
    ...(payment.priceNote ? [{ text: sentence(payment.priceNote) }] : []),
    ...(payment.searchNote ? [{ text: sentence(payment.searchNote) }] : []),
    { text: t("board.bar.tapToSpend"), optional: DROP.instruction },
    ...(owed ? [{ text: owed, owed: true as const }] : []),
    ...payment.counterNotes.map((note) => ({ text: sentence(note), optional: DROP.counters })),
    ...notes(payment, smallScreen),
  ];
}

/**
 * What overpaying does for the card: until met it goes after every word the payment itself needs. Met, it is the line
 * that says the picks overpay, so it stays.
 */
export const overpayLines = (payment: Pick<PaymentView, "overpayHint">): PaymentBoxLine[] =>
  payment.overpayHint
    ? [
        {
          text: payment.overpayHint.text,
          ...(payment.overpayHint.met
            ? {
                lit: true as const,
                ...(payment.overpayHint.short === undefined ? {} : { short: payment.overpayHint.short }),
              }
            : { optional: DROP.overpay }),
        },
      ]
    : [];

function notes(payment: PaymentView, smallScreen: boolean): PaymentBoxLine[] {
  const barredBy = barred(payment);
  return [
    ...(payment.overpaidNote ? [{ text: sentence(payment.overpaidNote) }] : []),
    ...(payment.lockedNote ? [{ text: sentence(payment.lockedNote) }] : []),
    ...(barredBy ? [{ text: barredBy }] : []),
    ...overpayLines(payment),
    ...payment.helperLines.map((line) => ({ text: sentence(line), optional: DROP.helpers })),
    ...(smallScreen && payment.orderNote ? [{ text: payment.orderNote, optional: DROP.order }] : []),
  ];
}
