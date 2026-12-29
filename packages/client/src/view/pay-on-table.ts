/** Which cards in play pay for a card where they lie on a table of loose cards, and which are shown as tiles beside the hand. */

import type { InstanceId } from "@mc/engine";
import type { PaymentSourceView } from "./payment-model.js";
import type { Rect } from "./layout.js";

/** The least of a card a finger can press, across and down. */
export const TABLE_PRESS = 36;

/** The most a phone's hand is expected to rise to stand on the words of the payment's box. */
export const HAND_RISE = 80;

/** The least room at each side of the hand for a payment's words, and for its buttons. */
const FLANK_WIDTH = 140;

/**
 * Where a payment's words and buttons go on a phone held sideways: left and right of the hand, in the row the powers
 * and End turn leave. A box across the foot would lift the hand onto the cards that can pay. Null without that room.
 * `table`: how far the table goes left and right, short of a log or a guide that stands beside it.
 * `sidesFoot`: characters drawn as whole sides of the table have their numbers down to here, left and right of the hand.
 */
export function payFlanks(
  hand: Rect,
  table: { readonly x: number; readonly width: number },
  sidesFoot = -Infinity,
): { readonly words: Rect; readonly buttons: Rect } | null {
  const right = hand.x + hand.width;
  const before = hand.x - table.x;
  const after = table.x + table.width - right;
  if (before < FLANK_WIDTH || after < FLANK_WIDTH) return null;
  const y = Math.max(hand.y, sidesFoot);
  if (hand.y + hand.height - y < TABLE_PRESS) return null;
  const at = { y, height: hand.y + hand.height - y };
  return { words: { ...at, x: table.x, width: before }, buttons: { ...at, x: right, width: after } };
}

export interface PayRoom {
  /** Where the cards stand on the table. */
  readonly rectOf: (source: PaymentSourceView) => Rect | undefined;
  /** True for a card whose row or table can be scrolled: what is lit there would have to move with it. */
  readonly scrolls: (source: PaymentSourceView) => boolean;
  /** The foot of the title bar. */
  readonly top: number;
  /** The hand's top before it rises (Infinity for one that stays where it is), and where it is now. */
  readonly handRest: number;
  readonly handTop: number;
  /** How far it may rise in this payment: `HAND_RISE` and what the box's own rows take. */
  readonly handRise: number;
}

/**
 * Whether `source` can be pressed to pay on the table itself: it lies there large enough, clear of the hand, and a press
 * on it can only mean one thing. It is the same answer for the whole payment, so no card moves under the finger while
 * the box over the hand grows a line, or when a source that was held back can be picked.
 */
export function paysOnTable(source: PaymentSourceView, all: readonly PaymentSourceView[], room: PayRoom): boolean {
  if (!pressPays(source, all) || room.scrolls(source)) return false;
  const at = room.rectOf(source);
  if (!at || at.width < TABLE_PRESS || at.y < room.top) return false;
  const floor = Math.min(room.handTop, room.handRest - room.handRise);
  return Math.min(at.y + at.height, floor) - at.y >= TABLE_PRESS;
}

/** Whether a press on the card of `source` can only mean paying with it that one way, with nothing more to say. */
function pressPays(source: PaymentSourceView, all: readonly PaymentSourceView[]): boolean {
  const special =
    source.pickedCard ??
    source.exhaustFor ??
    source.notFor ??
    source.helperName ??
    source.lockedReason ??
    source.amountNote;
  if (special || source.overpayOnly) return false;
  return !all.some((other) => other !== source && other.instanceId === source.instanceId);
}

/** The sources whose card a press pays with, by card: a row of cards in play lights its own as it draws them. */
export function payingCards(all: readonly PaymentSourceView[]): ReadonlyMap<InstanceId, PaymentSourceView> {
  return new Map(all.filter((source) => pressPays(source, all)).map((source) => [source.instanceId, source]));
}
