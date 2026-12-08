/**
 * Issue #1343: a card that goes toward a loss must not slip by. Some cards lose the game once a pile grows to a size:
 * the allies Operation Zero Tolerance tucks facedown under itself (Project Wideawake), the cards Collector sends to The
 * Collection (Infiltrate the Museum). The table only showed the card sliding away, so a player could be one card from
 * losing before noticing. This turns a command's moves into a callout per pile: the cards that went in, the card whose
 * text loses the game (and the card that sent them there, when that is another card), and how many cards are left.
 *
 * Nothing here names a card: the piles come from the engine's `lossCountdowns` (read off each card's own "the players
 * lose" state check), the moves from `cardMoved`, and the card that sent a discard elsewhere from `discardRedirected`.
 * Pure: `scenes/board/loss-callout.ts` draws the callout and times it.
 */
import type { CardId } from "@mc/content";
import type { GameEvent, InstanceId, LossCountdown, LossPile, ZoneId } from "@mc/engine";
import type { Rect } from "./layout.js";

/** One card that went into a pile. */
export interface LossCalloutCard {
  readonly instanceId: InstanceId;
  readonly cardId: CardId;
  /**
   * Every player saw its face on its way (an ally an enemy defeated goes from play to a discard pile, and Operation
   * Zero Tolerance tucks it from there), so the callout may show it even when it now lies facedown. A card off the
   * top of a deck shows only what the pile shows.
   */
  readonly seen: boolean;
}

/** Zones a card shows its face in to every player: in play, and the faceup piles. */
const PUBLIC_ZONES: ReadonlySet<ZoneId["kind"]> = new Set([
  "playArea",
  "villainArea",
  "attachment",
  "identity",
  "scenarioPlayArea",
  "discard",
  "encounterDiscard",
  "separateDiscard",
  "scenarioDiscard",
  "victoryDisplay",
]);

/** One pile's growth in one command. */
export interface LossCallout {
  /** The card whose text loses the game when the pile reaches `threshold`. */
  readonly countdownInstanceId: InstanceId;
  readonly pile: LossPile;
  /** The cards that went in, in the order they went. */
  readonly moved: readonly LossCalloutCard[];
  /** The card whose rule sent them there, when it is not the countdown card itself (Collector, for The Collection). */
  readonly causeInstanceId: InstanceId | null;
  readonly current: number;
  readonly threshold: number;
  /** Cards still to go before the loss (at least 1: at 0 the game is already over). */
  readonly left: number;
  /** One or two cards from the loss: the callout says so loudly and holds longer. */
  readonly near: boolean;
}

/** How many cards from the loss counts as near: the reporter asked to hear it before the last card, not at it. */
export const NEAR_LOSS_CARDS = 2;
/** How long a callout holds on the table; a tap closes it sooner. Near the loss it holds longer. */
export const LOSS_CALLOUT_HOLD_MS = 7000;
export const LOSS_CALLOUT_NEAR_HOLD_MS = 11000;

export const lossCalloutHoldMs = (callout: LossCallout): number =>
  callout.near ? LOSS_CALLOUT_NEAR_HOLD_MS : LOSS_CALLOUT_HOLD_MS;

const samePile = (zone: ZoneId, pile: LossPile): boolean =>
  pile.kind === "tucked"
    ? zone.kind === "tucked" && zone.hostInstanceId === pile.hostInstanceId
    : zone.kind === "scenarioArea" && zone.name === pile.name;

/**
 * Whether a command's events could feed a callout at all: a card moved under another card or into a scenario area.
 * The board asks this before it works out the countdowns, so an ordinary command costs no more than this scan.
 */
export function mayGrowLossPile(events: readonly GameEvent[]): boolean {
  return events.some(
    (event) => event.type === "cardMoved" && (event.to.kind === "tucked" || event.to.kind === "scenarioArea"),
  );
}

/**
 * The callouts one command's events make, given the countdowns as they stand after it. A setup's moves make none (the
 * game is only starting, and the scenario's own intro says what its piles do), nor does a move within a pile.
 */
export function lossCalloutsFrom(
  events: readonly GameEvent[],
  countdowns: readonly LossCountdown[],
): readonly LossCallout[] {
  if (countdowns.length === 0 || events.some((event) => event.type === "gameCreated")) return [];
  const causes = new Map<InstanceId, InstanceId>();
  for (const event of events)
    if (event.type === "discardRedirected" && event.sourceInstanceId !== null)
      causes.set(event.instanceId, event.sourceInstanceId);
  // A card that left a public zone anywhere in the batch (play, then a discard pile, then the pile) was seen.
  const seen = new Set<InstanceId>();
  for (const event of events)
    if (event.type === "cardMoved" && PUBLIC_ZONES.has(event.from.kind)) seen.add(event.instanceId);
  const callouts: LossCallout[] = [];
  for (const countdown of countdowns) {
    const moved: LossCalloutCard[] = [];
    let cause: InstanceId | null = null;
    for (const event of events) {
      if (event.type !== "cardMoved" || !samePile(event.to, countdown.pile) || samePile(event.from, countdown.pile))
        continue;
      if (moved.some((card) => card.instanceId === event.instanceId)) continue;
      moved.push({ instanceId: event.instanceId, cardId: event.cardId, seen: seen.has(event.instanceId) });
      const source = causes.get(event.instanceId);
      if (source !== undefined && source !== countdown.instanceId) cause ??= source;
    }
    const left = countdown.threshold - countdown.current;
    if (moved.length === 0 || left <= 0) continue;
    callouts.push({
      countdownInstanceId: countdown.instanceId,
      pile: countdown.pile,
      moved,
      causeInstanceId: cause,
      current: countdown.current,
      threshold: countdown.threshold,
      left,
      near: left <= NEAR_LOSS_CARDS,
    });
  }
  return callouts;
}

/** The words a callout is written in, one language's. */
export interface LossCalloutWords {
  /** "{card} went under {host}" / "{count} cards went under {host}". */
  readonly underOne: string;
  readonly underMany: string;
  /** "{card} went into {area}" / "{count} cards went into {area}". */
  readonly intoOne: string;
  readonly intoMany: string;
  /** "{current} of {threshold}: the players lose at {threshold}". */
  readonly count: string;
  /** "One more and you lose!" / "{left} more and you lose!". */
  readonly lastOne: string;
  readonly lastFew: string;
  /** "Sent there by {card}". */
  readonly sentBy: string;
}

const fill = (template: string, values: Readonly<Record<string, string | number>>): string =>
  template.replace(/\{(\w+)\}/g, (whole, key: string) => (key in values ? String(values[key]) : whole));

/** The callout's two lines: what went where, then the count and, near the loss, the warning. */
export function lossCalloutLines(
  callout: LossCallout,
  nameOf: (instanceId: InstanceId) => string,
  words: LossCalloutWords,
): { readonly headline: string; readonly detail: string } {
  const one = callout.moved.length === 1;
  const card = one ? nameOf(callout.moved[0]!.instanceId) : "";
  const where = callout.pile.kind === "tucked" ? nameOf(callout.pile.hostInstanceId) : callout.pile.name;
  const template =
    callout.pile.kind === "tucked" ? (one ? words.underOne : words.underMany) : one ? words.intoOne : words.intoMany;
  const headline = fill(template, { card, count: callout.moved.length, host: where, area: where });
  const parts = [fill(words.count, { current: callout.current, threshold: callout.threshold })];
  if (callout.near) parts.push(callout.left === 1 ? words.lastOne : fill(words.lastFew, { left: callout.left }));
  if (callout.causeInstanceId !== null) parts.push(fill(words.sentBy, { card: nameOf(callout.causeInstanceId) }));
  return { headline, detail: parts.join(" · ") };
}

/** A scan's shape (width over height), as the table's own cards. */
const CARD_ASPECT = 0.716;
const PAD = 6;
const LINE_H = 18;
const CARD_GAP = 4;
const GROUP_GAP = 22;
const MIN_CARD_W = 24;

export interface LossCalloutLayout {
  readonly panel: Rect;
  readonly headline: Rect;
  readonly detail: Rect;
  /** One rect per moved card shown; past the room left, the rest are counted in `moreCount`. */
  readonly moved: readonly Rect[];
  readonly moreCount: number;
  /** Where the "+N" count sits after the moved cards, when some did not fit. */
  readonly more: Rect | null;
  /** The arrow between the moved cards and the countdown card. */
  readonly arrow: Rect;
  /** The countdown card, then the cause card when there is one. */
  readonly why: readonly Rect[];
}

/**
 * The callout along the top of `area` under `topClear` (the title bar and a phone's tab rail), centered: two text
 * lines, then a row of the moved cards, an arrow, and the card that loses the game (and the cause). The cards shrink to
 * fit the width, down to `MIN_CARD_W`; past that the moved cards that do not fit are counted instead.
 */
export function lossCalloutLayout(
  area: Rect,
  topClear: number,
  movedCount: number,
  whyCount: number,
  phone: boolean,
): LossCalloutLayout {
  const margin = phone ? 6 : 12;
  const panelWidth = Math.min(area.width - 2 * margin, 680);
  const budget = panelWidth - 2 * PAD;
  const baseHeight = phone ? 60 : 96;
  const baseWidth = Math.round(baseHeight * CARD_ASPECT);
  const moved = Math.max(1, movedCount);
  const total = moved + whyCount;
  const room = budget - GROUP_GAP - (total - 2) * CARD_GAP;
  let cardWidth = Math.min(baseWidth, Math.floor(room / total));
  let shown = moved;
  const moreWidth = 30;
  if (cardWidth < MIN_CARD_W) {
    cardWidth = MIN_CARD_W;
    const whyWidth = whyCount * cardWidth + Math.max(0, whyCount - 1) * CARD_GAP;
    const left = budget - GROUP_GAP - whyWidth - moreWidth - CARD_GAP;
    shown = Math.max(1, Math.min(moved, Math.floor((left + CARD_GAP) / (cardWidth + CARD_GAP))));
  }
  const moreCount = moved - shown;
  const cardHeight = Math.round(cardWidth / CARD_ASPECT);
  const groupWidth = (count: number): number => count * cardWidth + Math.max(0, count - 1) * CARD_GAP;
  const movedWidth = groupWidth(shown) + (moreCount > 0 ? CARD_GAP + moreWidth : 0);
  const content = movedWidth + GROUP_GAP + groupWidth(whyCount);
  const panelHeight = PAD * 3 + LINE_H * 2 + cardHeight;
  const panelX = Math.round(area.x + (area.width - panelWidth) / 2);
  const panelY = Math.round(area.y + topClear);
  const cardsY = panelY + PAD * 2 + LINE_H * 2;
  const startX = Math.round(panelX + (panelWidth - content) / 2);
  const row = (count: number, x0: number): Rect[] =>
    Array.from({ length: count }, (_, index) => ({
      x: x0 + index * (cardWidth + CARD_GAP),
      y: cardsY,
      width: cardWidth,
      height: cardHeight,
    }));
  const whyX = startX + movedWidth + GROUP_GAP;
  return {
    panel: { x: panelX, y: panelY, width: panelWidth, height: panelHeight },
    headline: { x: panelX + PAD, y: panelY + PAD, width: budget, height: LINE_H },
    detail: { x: panelX + PAD, y: panelY + PAD + LINE_H, width: budget, height: LINE_H },
    moved: row(movedCount > 0 ? shown : 0, startX),
    moreCount,
    more:
      moreCount > 0
        ? { x: startX + groupWidth(shown) + CARD_GAP, y: cardsY, width: moreWidth, height: cardHeight }
        : null,
    arrow: { x: startX + movedWidth, y: cardsY, width: GROUP_GAP, height: cardHeight },
    why: row(whyCount, whyX),
  };
}

/**
 * Whether a command's events should be turned into callouts: the setting is on (`Settings.lossCallouts`), the game
 * is not over, and a card went under another card or into a scenario area.
 */
export function lossCalloutsWanted(on: boolean, gameOver: boolean, events: readonly GameEvent[]): boolean {
  return on && !gameOver && mayGrowLossPile(events);
}

/**
 * A queued callout brought up to date with the countdowns as they stand when it is shown: another card may have gone
 * in or come out of the pile since it was queued (Collector's next discard, The Grand Collection's own action), or
 * its loss condition may have stopped (the stage moved on, the scheme left play). Null when the callout no longer
 * applies: no countdown on that card and pile, or the pile already at its count.
 */
export function reconcileLossCallout(callout: LossCallout, countdowns: readonly LossCountdown[]): LossCallout | null {
  const countdown = countdowns.find(
    (each) =>
      each.instanceId === callout.countdownInstanceId &&
      (each.pile.kind === "tucked"
        ? callout.pile.kind === "tucked" && each.pile.hostInstanceId === callout.pile.hostInstanceId
        : callout.pile.kind === "scenarioArea" && each.pile.name === callout.pile.name),
  );
  if (!countdown) return null;
  const left = countdown.threshold - countdown.current;
  if (left <= 0) return null;
  if (countdown.current === callout.current && countdown.threshold === callout.threshold) return callout;
  return {
    ...callout,
    current: countdown.current,
    threshold: countdown.threshold,
    left,
    near: left <= NEAR_LOSS_CARDS,
  };
}

/** A picture in the callout the popover may show by card id rather than by the card in the game. */
export interface LossCalloutPlainHover extends Rect {
  readonly cardId: CardId;
}

/**
 * What the callout's pictures hover as: a card the game shows now hovers as itself (`hits`); a moved card every
 * player saw but that now lies facedown (an ally tucked under Operation Zero Tolerance) hovers by the card id its
 * move named (`plain`), since the game's own popover keeps a facedown card hidden; a card nobody saw does not hover.
 */
export function lossCalloutHovers(
  callout: LossCallout,
  movedRects: readonly Rect[],
  whyRects: readonly (Rect & { readonly id: InstanceId })[],
  visible: (id: InstanceId) => boolean,
): {
  readonly hits: readonly { readonly id: InstanceId; readonly rect: Rect }[];
  readonly plain: ReadonlyMap<string, LossCalloutPlainHover>;
} {
  const hits: { readonly id: InstanceId; readonly rect: Rect }[] = [];
  const plain = new Map<string, LossCalloutPlainHover>();
  callout.moved.forEach((card, index) => {
    const rect = movedRects[index];
    if (!rect) return;
    if (visible(card.instanceId)) hits.push({ id: card.instanceId, rect });
    else if (card.seen) plain.set(`${card.cardId}@loss-callout-${index}`, { ...rect, cardId: card.cardId });
  });
  for (const { id, ...rect } of whyRects) hits.push({ id, rect });
  return { hits, plain };
}
