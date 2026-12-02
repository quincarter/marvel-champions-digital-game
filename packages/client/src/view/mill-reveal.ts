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

/** The narrowest a card in the strip gets before the rest fold into the "+N more" tile (still a tappable target). */
const MIN_CARD_W = 24;
/** The "+N more" tile's width. */
const MORE_W = 44;

export interface MillStripLayout {
  readonly panel: Rect;
  readonly title: Rect;
  /** The group captions ("Discarded", "To hand"), over their first card. */
  readonly discardedLabel: Rect;
  readonly toHandLabel: Rect | null;
  /** One rect per card shown, in the reveal's order; a card that went to hand is in both lists. */
  readonly discarded: readonly Rect[];
  readonly toHand: readonly Rect[];
  /** The "+N more" tile after the discarded cards, when not every card fits; it opens the full list. It reads "+N more" while `millHiddenCount` is above 0, else "View all" (every card shows but a row is capped). */
  readonly more: Rect | null;
}

/**
 * The strip along the top of `area` (under whatever `topClear` leaves, the title bar and a phone's tab rail), centered,
 * one row of "Discarded" cards then "To hand" cards, shrinking the cards so the row fits the width. Past `MIN_CARD_W`
 * the cards stop shrinking: the discarded group shows as many as fit and ends in a "+N more" tile, and the cards that
 * went to hand keep their own rects (capped only when even they cannot all fit), so no rect leaves the panel; the
 * tile counts whatever either group left without a rect.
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
  const budget = panelWidth - 2 * PAD;
  const baseHeight = phone ? 60 : 88;
  const baseWidth = Math.round(baseHeight * CARD_ASPECT);
  const groupWidthAt = (width: number, count: number): number => count * width + Math.max(0, count - 1) * CARD_GAP;
  const total = Math.max(1, discardedCount + toHandCount);
  const groups = toHandCount > 0 ? 2 : 1;
  const room = budget - (groups - 1) * GROUP_GAP - (total - groups) * CARD_GAP;
  let cardWidth = Math.min(baseWidth, Math.floor(room / total));
  let shownDiscarded = discardedCount;
  let shownToHand = toHandCount;
  let more = false;
  if (cardWidth < MIN_CARD_W) {
    cardWidth = MIN_CARD_W;
    more = true;
    const fits = (width: number): number => Math.max(0, Math.floor((width + CARD_GAP) / (cardWidth + CARD_GAP)));
    // The hand cards first (at most what leaves the tile and one discarded card room), then the discarded ones.
    shownToHand = Math.min(toHandCount, fits(budget - MORE_W - CARD_GAP - GROUP_GAP - (cardWidth + CARD_GAP)));
    const handWidth = (hand: number): number => (hand > 0 ? GROUP_GAP + hand * cardWidth + (hand - 1) * CARD_GAP : 0);
    shownDiscarded = Math.min(discardedCount, fits(budget - handWidth(shownToHand) - MORE_W - CARD_GAP));
    if (shownDiscarded === discardedCount) {
      // Every discarded card fits once the tile is gone: give its room back, but only if that room lets every
      // hand card in too. A hand run still capped keeps the tile, so the cards it hides stay reachable.
      const reclaimed = Math.min(toHandCount, fits(budget - GROUP_GAP - groupWidthAt(cardWidth, discardedCount)));
      if (reclaimed === toHandCount) {
        more = false;
        shownToHand = reclaimed;
      }
    }
  }
  const cardHeight = Math.round(cardWidth / CARD_ASPECT);
  const groupWidth = (count: number): number => count * cardWidth + Math.max(0, count - 1) * CARD_GAP;
  const discardedWidth = groupWidth(shownDiscarded) + (more ? (shownDiscarded > 0 ? CARD_GAP : 0) + MORE_W : 0);
  const content = discardedWidth + (shownToHand > 0 ? GROUP_GAP + groupWidth(shownToHand) : 0);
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
  const handX = startX + discardedWidth + GROUP_GAP;
  const panelRight = panelX + panelWidth - PAD;
  const labelOf = (x: number, width: number): Rect => ({
    x,
    y: cardsY - LABEL_H,
    width: Math.max(1, Math.min(Math.max(width, 64), panelRight - x)),
    height: LABEL_H,
  });
  const moreX = startX + groupWidth(shownDiscarded) + (shownDiscarded > 0 ? CARD_GAP : 0);
  return {
    panel,
    title: { x: panelX + PAD, y: panelY + PAD, width: panelWidth - 2 * PAD, height: TITLE_H },
    discardedLabel: labelOf(startX, discardedWidth),
    toHandLabel: shownToHand > 0 ? labelOf(handX, groupWidth(shownToHand)) : null,
    discarded: row(shownDiscarded, startX),
    toHand: row(shownToHand, handX),
    more: more ? { x: moreX, y: cardsY, width: MORE_W, height: cardHeight } : null,
  };
}

/** One row of the overflow view: a card of the reveal and whether it went on to the hand. */
export interface MillOverflowEntry {
  readonly instanceId: InstanceId;
  readonly toHand: boolean;
}

/**
 * Every card of the reveal for the "+N more" view, in the order they were discarded, each marked when it went to
 * hand (a returned card is one of the discarded cards, listed once). Nothing is dropped, so every returned card can
 * be told apart from the ones that stayed in the discard pile.
 */
export function millOverflowEntries(reveal: MillReveal): readonly MillOverflowEntry[] {
  const returned = new Set<InstanceId>(reveal.toHand.map((card) => card.instanceId));
  return reveal.discarded.map((card) => ({ instanceId: card.instanceId, toHand: returned.has(card.instanceId) }));
}

/**
 * The N of "+N more": the cards the overflow view lists that the strip showed in neither row. A card shown in the
 * to-hand row counts as shown even when it fell off the discarded row; no card is counted twice.
 */
export function millHiddenCount(reveal: MillReveal, layout: MillStripLayout): number {
  const shown = new Set<InstanceId>([
    ...reveal.discarded.slice(0, layout.discarded.length).map((card) => card.instanceId),
    ...reveal.toHand.slice(0, layout.toHand.length).map((card) => card.instanceId),
  ]);
  return millOverflowEntries(reveal).filter((entry) => !shown.has(entry.instanceId)).length;
}

/** What the "+N more" view opens: every card of the reveal, with the ones that went to hand tagged. */
export function millOverflowView(
  reveal: MillReveal,
  toHandTag: string,
): { readonly ids: readonly InstanceId[]; readonly tags: Readonly<Record<string, string>> } {
  const entries = millOverflowEntries(reveal);
  return {
    ids: entries.map((entry) => entry.instanceId),
    tags: Object.fromEntries(entries.filter((entry) => entry.toHand).map((entry) => [entry.instanceId, toHandTag])),
  };
}
