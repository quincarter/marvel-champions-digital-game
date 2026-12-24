/**
 * Issue #1343: a step toward a loss must not slip by. Many cards lose the game once something they count reaches a
 * number: the allies Operation Zero Tolerance tucks facedown under itself (Project Wideawake), the cards Collector
 * sends to The Collection (Infiltrate the Museum), main schemes in the victory display (Mansion Attack), ratings
 * counters on The Champion, the damage on Avengers Tower, or, counting down, the Morlock allies left in play. The table
 * only showed the change itself, so a player could be one step from losing before noticing. This compares the
 * countdowns before and after a command and makes a callout for each that moved toward the loss: the cards that joined
 * or left the count (or how much was added), the card whose text loses the game (and the card that sent them, when
 * another card did), and how far the loss still is.
 *
 * Nothing here names a card: the countdowns come from the engine's `lossCountdowns` (read off each card's own "the
 * players lose" condition), the moves from `cardMoved`, and the card that sent a discard elsewhere from
 * `discardRedirected`. Pure: `scenes/board/loss-callout.ts` draws the callout and times it.
 */
import type { CardId } from "@mc/content";
import {
  lossCountdownLeft,
  type GameEvent,
  type InstanceId,
  type LossCountdown,
  type LossPile,
  type ZoneId,
} from "@mc/engine";
import { scenarioAreaLabel } from "./scenario-area-pile.js";
import type { Rect } from "./layout.js";

/** One card that joined a count (or left one counting down). */
export interface LossCalloutCard {
  readonly instanceId: InstanceId;
  readonly cardId: CardId;
  /**
   * Every player saw its face on its way, so the callout may show it even when it now lies facedown: its face showed
   * to this player before the command (an ally in play, read off the state, not off its zone: a facedown minion or
   * attachment is in play too), or it passed through a discard pile or the victory display, which always show faces
   * (an ally an enemy defeated goes to a discard pile, and Operation Zero Tolerance tucks it from there). A card off
   * the top of a deck shows only what the pile shows.
   */
  readonly seen: boolean;
}

/**
 * Piles that show every card's face to every player (RRG 1.8 "Discard Pile" and "Victory Display"): a card that
 * arrived in one was seen there. In play is not one of them: a card can be in play facedown.
 */
const FACEUP_PILES: ReadonlySet<ZoneId["kind"]> = new Set([
  "discard",
  "encounterDiscard",
  "separateDiscard",
  "scenarioDiscard",
  "victoryDisplay",
]);

/** One countdown's step toward the loss in one command. */
export interface LossCallout {
  /** The countdown it is about (`lossCountdownKey`): two callouts with one key are one callout. */
  readonly key: string;
  /** The card whose text loses the game when the count reaches `threshold`. */
  readonly countdownInstanceId: InstanceId;
  readonly pile: LossPile;
  readonly direction: LossCountdown["direction"];
  /** The cards that joined the count (or, counting down, left it), in the order they moved; none for an amount. */
  readonly moved: readonly LossCalloutCard[];
  /** How far the count moved toward the loss: cards, counters, damage or threat. */
  readonly amount: number;
  /** The card whose rule sent them there, when it is not the countdown card itself (Collector, for The Collection). */
  readonly causeInstanceId: InstanceId | null;
  readonly current: number;
  readonly threshold: number;
  /** How far the loss still is (at least 1: at 0 the game is already over). */
  readonly left: number;
  /** One or two from the loss: the callout says so loudly and holds longer. */
  readonly near: boolean;
}

/** How close to the loss counts as near: the reporter asked to hear it before the last card, not at it. */
export const NEAR_LOSS_CARDS = 2;
/** How long a callout holds on the table; a tap closes it sooner. Near the loss it holds longer. */
export const LOSS_CALLOUT_HOLD_MS = 7000;
export const LOSS_CALLOUT_NEAR_HOLD_MS = 11000;

export const lossCalloutHoldMs = (callout: LossCallout): number =>
  callout.near ? LOSS_CALLOUT_NEAR_HOLD_MS : LOSS_CALLOUT_HOLD_MS;

/**
 * Which countdown this is, the same from one state to the next. A pile of cards is keyed by the pile, so a scheme
 * that advances to its next stage keeps counting the same victory display; any other by its card and ability.
 */
export function lossCountdownKey(
  countdown: Pick<LossCountdown, "instanceId" | "abilityId" | "pile" | "direction" | "measure" | "threshold">,
): string {
  const { pile } = countdown;
  switch (pile.kind) {
    case "tucked":
      return `tucked:${pile.hostInstanceId}`;
    case "scenarioArea":
      return `area:${pile.name}`;
    case "victoryDisplay":
      return `victory:${countdown.direction}`;
    case "inPlay":
      // Keyed by what is counted and the number that loses, not by the card: several cards can share one count (the
      // three Manhattan schemes of Venom Goblin), and they make one callout.
      return `inPlay:${countdown.direction}:${countdown.threshold}:${countdown.measure}`;
    default:
      return `${pile.kind}:${pile.instanceId}:${pile.kind === "counters" ? pile.counterType : ""}`;
  }
}

/**
 * The callouts one command makes: each countdown live both before and after it that moved toward the loss and is not
 * yet lost. A countdown that only now came into play makes none (its card just showed up, its text says what it
 * counts), and nothing is made with no earlier countdowns to compare against (the game just loaded) or in a setup.
 */
export function lossCalloutsFrom(
  events: readonly GameEvent[],
  before: readonly LossCountdown[] | null,
  after: readonly LossCountdown[],
  faceShownBefore: (instanceId: InstanceId) => boolean = () => false,
): readonly LossCallout[] {
  if (before === null || after.length === 0 || events.some((event) => event.type === "gameCreated")) return [];
  const earlier = new Map(before.map((countdown) => [lossCountdownKey(countdown), countdown]));
  const causes = new Map<InstanceId, InstanceId>();
  for (const event of events)
    if (event.type === "discardRedirected" && event.sourceInstanceId !== null)
      causes.set(event.instanceId, event.sourceInstanceId);
  // A card whose face showed before the command, or that went through a faceup pile in it (play, then a discard pile,
  // then the countdown's pile), was seen. Never inferred from a zone a card can lie facedown in (Codex, PR #1346).
  const seen = new Set<InstanceId>();
  const movedCardId = new Map<InstanceId, CardId>();
  for (const event of events)
    if (event.type === "cardMoved") {
      if (FACEUP_PILES.has(event.to.kind) || faceShownBefore(event.instanceId)) seen.add(event.instanceId);
      movedCardId.set(event.instanceId, event.cardId);
    }
  const callouts: LossCallout[] = [];
  // Every card an event of this command names: a countdown that only now became active counts only these.
  const touched = new Set<InstanceId>();
  for (const event of events)
    if ("instanceId" in event && typeof event.instanceId === "string") touched.add(event.instanceId);
  const done = new Set<string>();
  for (const countdown of after) {
    const key = lossCountdownKey(countdown);
    if (done.has(key)) continue;
    done.add(key);
    // A countdown that only now became active (a Board Member flipped into an attachment, Executive Board) is
    // compared against nothing counted yet, and counts only the cards this command moved or turned: one that showed
    // up with its count already standing says so in its own text.
    const was: LossCountdown | undefined =
      earlier.get(key) ?? (countdown.direction === "up" ? newlyActiveBaseline(countdown, touched) : undefined);
    if (!was || was.direction !== countdown.direction) continue;
    if (!earlier.has(key) && was.members.length === countdown.members.length) continue;
    const left = lossCountdownLeft(countdown);
    // How far the count itself moved toward the loss: a threshold that changed alone is no step by the players' cards.
    const amount = countdown.direction === "up" ? countdown.current - was.current : was.current - countdown.current;
    if (amount <= 0 || left <= 0) continue;
    const [from, to] =
      countdown.direction === "up" ? [was.members, countdown.members] : [countdown.members, was.members];
    const already = new Set(from);
    // A card's id is the one its own move carried (the move is public even where the card now lies facedown); a
    // card that joined without moving (a card that gained the counted trait) is named by the table.
    const moved: LossCalloutCard[] = to
      .filter((id) => !already.has(id))
      .map((instanceId) => ({
        instanceId,
        cardId: movedCardId.get(instanceId) ?? ("" as CardId),
        seen: seen.has(instanceId),
      }));
    // A count of cards steps only with a card: no card joined or left, no callout.
    const amountOnCard = ["counters", "damage", "threat"].includes(countdown.pile.kind);
    if (!amountOnCard && moved.length === 0) continue;
    let cause: InstanceId | null = null;
    for (const card of moved) {
      const source = causes.get(card.instanceId);
      if (source !== undefined && source !== countdown.instanceId) cause ??= source;
    }
    callouts.push({
      key,
      countdownInstanceId: countdown.instanceId,
      pile: countdown.pile,
      direction: countdown.direction,
      moved,
      amount,
      causeInstanceId: cause,
      current: countdown.current,
      threshold: countdown.threshold,
      left,
      near: left <= NEAR_LOSS_CARDS,
    });
  }
  return callouts;
}

/** A countdown that just became active, as if it had counted every card but the ones this command touched. */
function newlyActiveBaseline(countdown: LossCountdown, touched: ReadonlySet<InstanceId>): LossCountdown {
  const members = countdown.members.filter((id) => !touched.has(id));
  return { ...countdown, members, current: countdown.current - (countdown.members.length - members.length) };
}

/**
 * Two callouts about one countdown made before the first was seen out, as one: the cards of both, the amounts added,
 * the count of the later.
 */
export function mergeLossCallouts(first: LossCallout, later: LossCallout): LossCallout {
  const ids = new Set(first.moved.map((card) => card.instanceId));
  return {
    ...later,
    moved: [...first.moved, ...later.moved.filter((card) => !ids.has(card.instanceId))],
    amount: first.amount + later.amount,
    causeInstanceId: first.causeInstanceId ?? later.causeInstanceId,
  };
}

/** The words a callout is written in, one language's. */
export interface LossCalloutWords {
  /** "{card} went under {host}" / "{count} cards went under {host}". */
  readonly underOne: string;
  readonly underMany: string;
  /** "{card} went into {area}" / "{count} cards went into {area}". */
  readonly intoOne: string;
  readonly intoMany: string;
  /** "{card} went to the victory display" / "{count} cards went to the victory display". */
  readonly victoryOne: string;
  readonly victoryMany: string;
  /** "{card} came into play" / "{count} cards came into play". */
  readonly inPlayOne: string;
  readonly inPlayMany: string;
  /** "{card} left play" / "{count} cards left play" (counting down). */
  readonly leftPlayOne: string;
  readonly leftPlayMany: string;
  /** "1 counter placed on {host}" / "{count} counters placed on {host}". */
  readonly countersOnOne: string;
  readonly countersOnMany: string;
  /** "1 counter removed from {host}" / "{count} counters removed from {host}" (counting down). */
  readonly countersOffOne: string;
  readonly countersOffMany: string;
  /** "{host} took {count} damage". */
  readonly damage: string;
  /** "{count} threat placed on {host}". */
  readonly threat: string;
  /** "{current} of {threshold}: the players lose at {threshold}". */
  readonly count: string;
  /** Counting down: "{current} left: the players lose at {threshold}" / "{current} left: the players lose at 0". */
  readonly countDown: string;
  readonly countDownNone: string;
  /** "One more and you lose!" / "{left} more and you lose!". */
  readonly lastOne: string;
  readonly lastFew: string;
  /**
   * Counting down, the warning says what has to go: "If one more leaves play, you lose!" (Morlock allies), "If one more
   * counter comes off, you lose!" (passage counters), "One fewer and you lose!" (any other count down).
   */
  readonly leftPlayLastOne: string;
  readonly leftPlayLastFew: string;
  readonly countersOffLastOne: string;
  readonly countersOffLastFew: string;
  readonly fewerLastOne: string;
  readonly fewerLastFew: string;
  /** "Sent there by {card}". */
  readonly sentBy: string;
}

const fill = (template: string, values: Readonly<Record<string, string | number>>): string =>
  template.replace(/\{(\w+)\}/g, (whole, key: string) => (key in values ? String(values[key]) : whole));

/** The headline's template, and the card or area it names as the host. */
function headlineOf(
  callout: LossCallout,
  words: LossCalloutWords,
): { readonly template: string; readonly cards: boolean } {
  const one = callout.moved.length === 1;
  const up = callout.direction === "up";
  const pick = (single: string, many: string) => ({ template: one ? single : many, cards: true });
  switch (callout.pile.kind) {
    case "tucked":
      return pick(words.underOne, words.underMany);
    case "scenarioArea":
      return pick(words.intoOne, words.intoMany);
    case "victoryDisplay":
      return pick(words.victoryOne, words.victoryMany);
    case "inPlay":
      return up ? pick(words.inPlayOne, words.inPlayMany) : pick(words.leftPlayOne, words.leftPlayMany);
    case "counters": {
      const single = callout.amount === 1;
      const template = up
        ? single
          ? words.countersOnOne
          : words.countersOnMany
        : single
          ? words.countersOffOne
          : words.countersOffMany;
      return { template, cards: false };
    }
    case "damage":
      return { template: words.damage, cards: false };
    case "threat":
      return { template: words.threat, cards: false };
  }
}

/** The card a callout names as the place its count is kept: the host of a tucked pile, the card holding an amount. */
export function lossCalloutHost(callout: LossCallout): InstanceId | null {
  const { pile } = callout;
  if (pile.kind === "tucked") return pile.hostInstanceId;
  if (pile.kind === "counters" || pile.kind === "damage" || pile.kind === "threat") return pile.instanceId;
  return null;
}

/** The near-loss warning's one- and many-left templates: "one more" means more of what moves the count. */
function nearWarningOf(callout: LossCallout, words: LossCalloutWords): readonly [string, string] {
  if (callout.direction === "up") return [words.lastOne, words.lastFew];
  if (callout.pile.kind === "inPlay") return [words.leftPlayLastOne, words.leftPlayLastFew];
  if (callout.pile.kind === "counters") return [words.countersOffLastOne, words.countersOffLastFew];
  return [words.fewerLastOne, words.fewerLastFew];
}

/** The callout's two lines: what changed, then the count and, near the loss, the warning. */
export function lossCalloutLines(
  callout: LossCallout,
  nameOf: (instanceId: InstanceId) => string,
  words: LossCalloutWords,
): { readonly headline: string; readonly detail: string } {
  const { template, cards } = headlineOf(callout, words);
  const card = cards && callout.moved.length === 1 ? nameOf(callout.moved[0]!.instanceId) : "";
  const host = lossCalloutHost(callout);
  const where =
    host !== null ? nameOf(host) : callout.pile.kind === "scenarioArea" ? scenarioAreaLabel(callout.pile.name) : "";
  const count = cards ? callout.moved.length : callout.amount;
  const headline = fill(template, { card, count, host: where, area: where });
  const counted =
    callout.direction === "up"
      ? fill(words.count, { current: callout.current, threshold: callout.threshold })
      : fill(callout.threshold === 0 ? words.countDownNone : words.countDown, {
          current: callout.current,
          threshold: callout.threshold,
        });
  const parts = [counted];
  if (callout.near) {
    const [one, few] = nearWarningOf(callout, words);
    parts.push(callout.left === 1 ? one : fill(few, { left: callout.left }));
  }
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
  /** The arrow between the moved cards and the countdown card (no width with no moved cards). */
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
  const moved = movedCount;
  const gap = moved > 0 ? GROUP_GAP : 0;
  const total = Math.max(1, moved + whyCount);
  const room = budget - gap - Math.max(0, total - 2) * CARD_GAP;
  let cardWidth = Math.min(baseWidth, Math.floor(room / total));
  let shown = moved;
  const moreWidth = 30;
  if (cardWidth < MIN_CARD_W) {
    cardWidth = MIN_CARD_W;
    const whyWidth = whyCount * cardWidth + Math.max(0, whyCount - 1) * CARD_GAP;
    const left = budget - gap - whyWidth - moreWidth - CARD_GAP;
    shown = Math.min(moved, Math.max(1, Math.floor((left + CARD_GAP) / (cardWidth + CARD_GAP))));
  }
  const moreCount = moved - shown;
  const cardHeight = Math.round(cardWidth / CARD_ASPECT);
  const groupWidth = (count: number): number => count * cardWidth + Math.max(0, count - 1) * CARD_GAP;
  const movedWidth = groupWidth(shown) + (moreCount > 0 ? CARD_GAP + moreWidth : 0);
  const content = movedWidth + gap + groupWidth(whyCount);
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
  const whyX = startX + movedWidth + gap;
  return {
    panel: { x: panelX, y: panelY, width: panelWidth, height: panelHeight },
    headline: { x: panelX + PAD, y: panelY + PAD, width: budget, height: LINE_H },
    detail: { x: panelX + PAD, y: panelY + PAD + LINE_H, width: budget, height: LINE_H },
    moved: row(shown, startX),
    moreCount,
    more:
      moreCount > 0
        ? { x: startX + groupWidth(shown) + CARD_GAP, y: cardsY, width: moreWidth, height: cardHeight }
        : null,
    arrow: { x: startX + movedWidth, y: cardsY, width: gap, height: cardHeight },
    why: row(whyCount, whyX),
  };
}

/** Whether a command's countdowns should be turned into callouts: the setting is on and the game is not over. */
export function lossCalloutsWanted(on: boolean, gameOver: boolean): boolean {
  return on && !gameOver;
}

/**
 * A queued callout brought up to date with the countdowns as they stand when it is shown: the count may have moved
 * since it was queued (Collector's next discard, The Grand Collection's own action), or its loss condition may have
 * stopped (the stage moved on, the scheme left play). Null when the callout no longer applies: no such countdown, or
 * the loss already reached.
 */
export function reconcileLossCallout(callout: LossCallout, countdowns: readonly LossCountdown[]): LossCallout | null {
  const countdown = countdowns.find((each) => lossCountdownKey(each) === callout.key);
  if (!countdown || countdown.direction !== callout.direction) return null;
  const left = lossCountdownLeft(countdown);
  if (left <= 0) return null;
  if (
    countdown.current === callout.current &&
    countdown.threshold === callout.threshold &&
    countdown.instanceId === callout.countdownInstanceId
  )
    return callout;
  return {
    ...callout,
    countdownInstanceId: countdown.instanceId,
    pile: countdown.pile,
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
