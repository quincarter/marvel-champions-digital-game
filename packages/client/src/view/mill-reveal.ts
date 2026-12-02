/**
 * "Discard the top N of your deck, add some of them to your hand" (Black Cat and any card like it; player decks only)
 * resolves in one command, so the table only ever showed the result. This groups the command's events into one reveal
 * per resolution: the cards that left the top of a player's deck for their discard pile, and which of those went on to
 * their hand, with the card whose ability it was when the events name it. Nothing here names a card: it reads the
 * moves (`cardMoved`: deck to discard, then discard to hand) and the `abilityResolved` that closes the resolution.
 *
 * Pure: `scenes/board/motion.ts` draws the strip and times it.
 */
import type { CardId } from "@mc/content";
import type { GameEvent, InstanceId, PlayerId } from "@mc/engine";
import type { Rect } from "./layout.js";

/** One card in a reveal. */
export interface MillCard {
  readonly instanceId: InstanceId;
  readonly cardId: CardId;
}

/** One resolution's cards. */
export interface MillReveal {
  readonly playerId: PlayerId;
  /** The card whose ability did it, when the events name one. */
  readonly sourceInstanceId: InstanceId | null;
  /** Every card discarded from the top of the deck, in the order they went. */
  readonly discarded: readonly MillCard[];
  /** The discarded cards that then went to the same player's hand, in the order they went. */
  readonly toHand: readonly MillCard[];
}

/** How long a reveal holds on the table before it closes itself. A tap closes it sooner. */
export const MILL_REVEAL_HOLD_MS = 6000;

/** A reveal still collecting cards: its mill has happened and its ability has not finished resolving. */
export interface OpenMill {
  readonly playerId: PlayerId;
  readonly discarded: MillCard[];
  readonly toHand: MillCard[];
}

/**
 * Folds one command's events into reveals. `carried` is the reveal the last command left open: a mill followed by a
 * choice (Domino's Luck Be a Lady) ends its command at the choice, with the cards still to go to hand in the next, so a
 * reveal is held (`open`) while a `choiceRequested` came after its mill and no `abilityResolved` has closed it. One
 * held across a whole command with no choice, or one with no ability to name, is shown without a source rather than
 * held for good. Limit: an `abilityResolved` of an ability nested inside the resolution (a trigger it sets off) closes
 * the reveal early, and names that inner card as the source.
 */
export function advanceMills(
  events: readonly GameEvent[],
  carried: OpenMill | null,
): { readonly reveals: readonly MillReveal[]; readonly open: OpenMill | null } {
  if (events.some((event) => event.type === "gameCreated")) return { reveals: [], open: null };
  const reveals: MillReveal[] = [];
  let open: OpenMill | null = carried;
  let waiting = false;
  const close = (sourceInstanceId: InstanceId | null): void => {
    if (open && open.discarded.length > 0) reveals.push({ ...open, sourceInstanceId });
    open = null;
    waiting = false;
  };
  for (const event of events) {
    if (event.type === "abilityResolved") {
      close(event.instanceId);
      continue;
    }
    if (event.type === "choiceRequested") {
      waiting = open !== null;
      continue;
    }
    if (event.type !== "cardMoved" || event.why) continue;
    const { from, to } = event;
    if (from.kind === "deck" && to.kind === "discard" && from.playerId === to.playerId) {
      // A different player's deck is a different resolution.
      if (open && open.playerId !== from.playerId) close(null);
      open ??= { playerId: from.playerId, discarded: [], toHand: [] };
      open.discarded.push({ instanceId: event.instanceId, cardId: event.cardId });
    } else if (
      open &&
      from.kind === "discard" &&
      to.kind === "hand" &&
      from.playerId === open.playerId &&
      open.discarded.some((card) => card.instanceId === event.instanceId)
    ) {
      open.toHand.push({ instanceId: event.instanceId, cardId: event.cardId });
    }
  }
  if (waiting) return { reveals, open };
  close(null);
  return { reveals, open: null };
}

/** The reveals a command's events made on their own (nothing carried in, nothing held over). */
export function millRevealsFrom(events: readonly GameEvent[]): readonly MillReveal[] {
  return advanceMills(events, null).reveals;
}

/** "Discarded: A, B · To hand: B" (or "To hand: none"): the strip's title line. */
export function millSummary(
  reveal: MillReveal,
  nameOf: (card: MillCard) => string,
  words: { readonly discarded: string; readonly toHand: string; readonly none: string },
): string {
  const names = (cards: readonly MillCard[]): string => (cards.length > 0 ? cards.map(nameOf).join(", ") : words.none);
  return `${words.discarded}: ${names(reveal.discarded)} · ${words.toHand}: ${names(reveal.toHand)}`;
}

/** A scan's shape (width over height), as the table's own cards. */
const CARD_ASPECT = 0.716;
const PAD = 6;
const TITLE_H = 18;
const LABEL_H = 14;
const CARD_GAP = 4;
const GROUP_GAP = 14;

export interface MillStripLayout {
  readonly panel: Rect;
  readonly title: Rect;
  /** The group captions ("Discarded", "To hand"), over their first card. */
  readonly discardedLabel: Rect;
  readonly toHandLabel: Rect | null;
  /** One rect per card, in the reveal's order; a card that went to hand is in both lists. */
  readonly discarded: readonly Rect[];
  readonly toHand: readonly Rect[];
}

/**
 * The strip along the top of `area` (under whatever `topClear` leaves, the title bar and a phone's tab rail), centered,
 * one row of "Discarded" cards then "To hand" cards, shrinking the cards so any number fit the width.
 */
export function millStripLayout(
  area: Rect,
  topClear: number,
  discardedCount: number,
  toHandCount: number,
  phone: boolean,
): MillStripLayout {
  const margin = phone ? 6 : 12;
  const panelWidth = Math.min(area.width - 2 * margin, 680);
  const total = Math.max(1, discardedCount + toHandCount);
  const groups = toHandCount > 0 ? 2 : 1;
  const room = panelWidth - 2 * PAD - (groups - 1) * GROUP_GAP - (total - groups) * CARD_GAP;
  const baseHeight = phone ? 60 : 88;
  const cardWidth = Math.max(16, Math.min(Math.round(baseHeight * CARD_ASPECT), Math.floor(room / total)));
  const cardHeight = Math.round(cardWidth / CARD_ASPECT);
  const groupWidth = (count: number): number => count * cardWidth + Math.max(0, count - 1) * CARD_GAP;
  const content = groupWidth(discardedCount) + (toHandCount > 0 ? GROUP_GAP + groupWidth(toHandCount) : 0);
  const panelHeight = PAD * 2 + TITLE_H + LABEL_H + cardHeight;
  const panelX = Math.round(area.x + (area.width - panelWidth) / 2);
  const panelY = Math.round(area.y + topClear);
  const panel = { x: panelX, y: panelY, width: panelWidth, height: panelHeight };
  const startX = Math.round(panelX + (panelWidth - content) / 2);
  const cardsY = panelY + PAD + TITLE_H + LABEL_H;
  const row = (count: number, x0: number): Rect[] =>
    Array.from({ length: count }, (_, index) => ({
      x: x0 + index * (cardWidth + CARD_GAP),
      y: cardsY,
      width: cardWidth,
      height: cardHeight,
    }));
  const handX = startX + groupWidth(discardedCount) + GROUP_GAP;
  const labelOf = (x: number, count: number): Rect => ({
    x,
    y: cardsY - LABEL_H,
    width: Math.max(groupWidth(count), 64),
    height: LABEL_H,
  });
  return {
    panel,
    title: { x: panelX + PAD, y: panelY + PAD, width: panelWidth - 2 * PAD, height: TITLE_H },
    discardedLabel: labelOf(startX, discardedCount),
    toHandLabel: toHandCount > 0 ? labelOf(handX, toHandCount) : null,
    discarded: row(discardedCount, startX),
    toHand: row(toHandCount, handX),
  };
}
