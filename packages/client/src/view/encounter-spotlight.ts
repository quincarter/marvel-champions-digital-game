/**
 * "Spotlight encounter cards" (`settings.encounterSpotlight` and `encounterSpotlightTime`, issue #1531): each encounter
 * card revealed comes up facedown, out of the pile it was dealt to or the encounter deck (from the bottom of the screen
 * on a phone), under an "Encounter card 3 of 7" heading, and turns over at a press (on its own on Auto), saying who
 * revealed it; another press, and the phase goes on with what it does. A player on Discord found revealed cards went by
 * faster than they could be read: the full-screen villain phase (a phone held sideways, the docked table off) and a
 * hidden rail never hold a card, a card revealed on a player's turn had no stop at all, and a hero dealt seven cards
 * lost track of them one by one.
 *
 * Plain data, no Phaser: what the spotlight says and when the villain phase's reveal cursor plays one
 * (`encounterSpotlightAt`), the ones a command on a player's turn plays (`turnEncounterSpotlightsOf`), and the pose at
 * any moment (`encounterFrameAt`), so a redraw mid-way picks it up where it had got to.
 */
import type { GameEvent, InstanceId, PlayerId } from "@mc/engine";
import { t } from "../i18n/translate.js";
import { boostSpotlightSeconds, type BoostSpotlightMode, type BoostSpotlightTime } from "../settings.js";
import {
  autoSpotlightHoldMs,
  spotlightEndAt,
  SPOTLIGHT_INTRO_MS,
  spotlightLeaveAt,
  SPOTLIGHT_OUTRO_MS,
  turnBoostSpotlightsOf,
  type BoostSpotlight,
  type OpenActivation,
  type SpotlightNames,
  type SpotlightTiming,
} from "./boost-spotlight.js";
import { setSheetTypeWord } from "./civil-sheet-copy.js";
import type { Rect } from "./layout.js";
import { encounterStripOf } from "./villain-encounter-strip.js";
import type { EncounterTracking, WalkthroughBeat } from "./villain-walkthrough.js";

/**
 * Where a revealed card comes from: the pile of facedown cards dealt to its player, or straight off the encounter deck.
 */
export type EncounterSpotlightFrom = "dealt" | "deck";

export interface EncounterSpotlight {
  readonly kind: "encounter";
  /** One reveal: a card revealed again later (after a reshuffle) is a new reveal and plays again. */
  readonly key: string;
  readonly card: InstanceId;
  /** Over the card from the start: "Encounter card 3 of 7", or "Encounter card" alone. */
  readonly heading: string;
  /** The heading with the card's type once it has turned over ("Encounter card 3 of 7 · Treachery"). */
  readonly tag: string;
  /** Who revealed it, as the phase log says it ("You revealed Explosion (from surge)."). */
  readonly line: string;
  /** Already face up: the player turned it over with Flip Encounter Card, so it comes in on its face. */
  readonly faceUp: boolean;
  readonly from: EncounterSpotlightFrom;
  /** The player it was revealed for, whose dealt pile it leaves; null when no seat is known. */
  readonly seat: PlayerId | null;
}

/** A boost card's or an encounter card's spotlight: both play in the same place, one after another. */
export type CardSpotlight = BoostSpotlight | EncounterSpotlight;

/** The key an encounter card's reveal plays under, beside the boost cards' `boostHoldKey`s in the same set. */
export const encounterSpotlightKey = (instanceId: string, at: string | number): string =>
  `encounter:${at}:${instanceId}`;

/** The heading over a spotlit encounter card: which of the phase's cards it is, when there is more than one. */
export function encounterSpotlightHeading(position: { readonly index: number; readonly total: number } | null): string {
  return position && position.total > 1
    ? t("villain.encounterSpotlight.count", { index: position.index, total: position.total })
    : t("villain.encounterSpotlight.tag");
}

/** The heading with the card's type, for once it has turned over. */
export function encounterSpotlightTag(heading: string, typeWord: string | null): string {
  return typeWord ? t("villain.encounterSpotlight.typed", { heading, type: typeWord }) : heading;
}

/** A card type as the tag words it ("Treachery"), or null for a type with no word of its own. */
export function encounterTypeWordOf(type: string | undefined): string | null {
  if (!type) return null;
  const word = setSheetTypeWord(type);
  return word === type ? null : word;
}

export interface EncounterSpotlightNames {
  /** The card's type as a word ("Treachery"), or null for none. */
  readonly typeOf: (id: InstanceId) => string | null;
}

/**
 * Where a card the villain phase reveals came from, and which of the phase's encounter cards it is as far as the screen
 * has got (the panel's "N OF M"). A card dealt before the reveal step began, or before the phase, waited facedown in
 * its player's pile; one a surge (or another effect) dealt during the reveals, or one revealed without a deal, came
 * straight off the deck.
 */
export function encounterOriginOf(
  encounter: EncounterTracking,
  beats: readonly WalkthroughBeat[],
  revealed: number,
  card: InstanceId,
): {
  readonly from: EncounterSpotlightFrom;
  readonly seat: PlayerId | null;
  readonly position: { readonly index: number; readonly total: number } | null;
} {
  const shown = beats.slice(0, revealed).map((beat) => beat.encounterInstanceId);
  const strip = encounterStripOf(
    encounter,
    shown,
    null,
    () => "",
    () => "",
  );
  const dealt = encounter.dealt.find((entry) => entry.instanceId === card);
  const before = encounter.dealtBefore?.find((entry) => entry.instanceId === card);
  // A surge's card is dealt and revealed in one go: off the deck, whenever the deal was logged.
  const fresh = dealt !== undefined && (dealt.duringReveal || dealt.fromSurge === true);
  // `surgeRevealed` lists this phase's surge cards too: only one with no deal this phase waited in a pile (the player
  // phase's surge).
  const waited =
    !fresh && (before !== undefined || dealt !== undefined || (encounter.surgeRevealed ?? []).includes(card));
  const tile = strip.tiles.find((entry) => entry.instanceId === card);
  return {
    from: waited ? "dealt" : "deck",
    seat: tile?.playerId ?? dealt?.playerId ?? before?.playerId ?? beats[revealed - 1]?.seatId ?? null,
    position: strip.current === card ? strip.position : null,
  };
}

/**
 * The spotlight due at `revealed` beats shown in the villain phase, or null: the beat on screen is not a card's reveal,
 * or this reveal has already played (`played` holds its key). `faceUp` says whether the player turned the card over.
 */
export function encounterSpotlightAt(
  beats: readonly WalkthroughBeat[],
  revealed: number,
  played: ReadonlySet<string>,
  names: EncounterSpotlightNames,
  faceUp: (card: InstanceId) => boolean,
  encounter: EncounterTracking,
): EncounterSpotlight | null {
  const beat = beats[revealed - 1];
  const card = beat?.encounterInstanceId;
  // A card revealed where it was in play (a villain's next stage, a card found in play) was never drawn: it gets no spotlight.
  if (!beat || !card || beat.eventType !== "encounterCardRevealed" || beat.inPlay) return null;
  const key = encounterSpotlightKey(card, revealed);
  if (played.has(key)) return null;
  const origin = encounterOriginOf(encounter, beats, revealed, card);
  const heading = encounterSpotlightHeading(origin.position);
  return {
    kind: "encounter",
    key,
    card,
    heading,
    tag: encounterSpotlightTag(heading, names.typeOf(card)),
    line: beat.text,
    faceUp: faceUp(card),
    from: origin.from,
    seat: origin.seat,
  };
}

/**
 * Whether the reveal cursor at `revealed` sits on a card's reveal that its spotlight has already shown (`played`), so
 * "Hold each encounter card" need not stop there as well: the spotlight was the read. A card whose reveal is followed
 * by more of its own beats (a surge, a status, threat) still holds on its last one, for what it did.
 */
export function spotlightShowedBeat(
  beats: readonly WalkthroughBeat[],
  revealed: number,
  played: ReadonlySet<string>,
): boolean {
  const beat = beats[revealed - 1];
  const card = beat?.encounterInstanceId;
  if (!beat || !card || beat.eventType !== "encounterCardRevealed") return false;
  return played.has(encounterSpotlightKey(card, revealed));
}

/** One reveal a command on a player's turn made, with its place in the command's events to order it among the flips. */
export interface TurnEncounterSpotlight {
  readonly index: number;
  readonly spot: EncounterSpotlight;
}

/**
 * The spotlights for the encounter cards one command revealed outside the villain phase: a card effect that reveals
 * one on a player's turn. `lineOf` words the event as the game log does; `keyOf` makes each key unique across commands.
 */
export function turnEncounterSpotlightsOf(
  events: readonly GameEvent[],
  names: EncounterSpotlightNames,
  lineOf: (event: GameEvent) => string | null,
  keyOf: (index: number) => string,
): readonly TurnEncounterSpotlight[] {
  const out: TurnEncounterSpotlight[] = [];
  events.forEach((event, index) => {
    // A card revealed where it was in play (a villain's next stage, a card found in play) was never drawn: no card comes off the deck.
    if (event.type !== "encounterCardRevealed" || event.inPlay) return;
    out.push({
      index,
      spot: {
        kind: "encounter",
        key: encounterSpotlightKey(event.instanceId, keyOf(index)),
        card: event.instanceId,
        heading: encounterSpotlightHeading(null),
        tag: encounterSpotlightTag(encounterSpotlightHeading(null), names.typeOf(event.instanceId)),
        line: lineOf(event) ?? "",
        faceUp: false,
        // A card an effect reveals on a player's turn comes off the deck, even one it dealt first (a surge).
        from: "deck",
        seat: event.playerId,
      },
    });
  });
  return out;
}

/**
 * Every spotlight one command on a player's turn plays, in the order its events happened: the boost cards it turned
 * faceup (`turnBoostSpotlightsOf`, #1404) when `boosts`, and the encounter cards it revealed when `reveals` (#1531). A
 * treachery revealed then whose attack takes a boost card shows the treachery first, then the boost card.
 */
export function turnCardSpotlightsOf(
  events: readonly GameEvent[],
  names: SpotlightNames & EncounterSpotlightNames,
  lineOf: (event: GameEvent) => string | null,
  keyOf: (index: number) => string,
  open: readonly OpenActivation[],
  shown: { readonly boosts: boolean; readonly reveals: boolean },
): readonly CardSpotlight[] {
  const at = new Map<string, number>();
  const flips = shown.boosts
    ? turnBoostSpotlightsOf(
        events,
        names,
        (index) => {
          const key = keyOf(index);
          at.set(key, index);
          return key;
        },
        open,
      )
    : [];
  const reveals = shown.reveals ? turnEncounterSpotlightsOf(events, names, lineOf, keyOf) : [];
  for (const { index, spot } of reveals) at.set(spot.key, index);
  return [...flips, ...reveals.map((entry) => entry.spot)].sort((a, b) => at.get(a.key)! - at.get(b.key)!);
}

/** The card coming in facedown, from its pile or the bottom of the screen, to the middle of the screen. */
export const ENCOUNTER_ENTER_MS = 600;
/** Auto: how long the card waits facedown before it turns over on its own. */
export const ENCOUNTER_AUTO_WAIT_MS = 500;
/** The card turning over: the back narrows to nothing, then the face widens. */
export const ENCOUNTER_TURN_MS = 450;
/** The card going. */
export const ENCOUNTER_OUTRO_MS = 400;

/**
 * How one encounter card's spotlight is timed, each from its start. `turnMs`: when it turns over (Auto's wait, a press,
 * 0 for a card already face up), or null while it waits facedown for a press. `holdMs`: Auto's read once it is face up,
 * or null to wait for a press. `releaseMs`: when a press sent it on, or null.
 */
export interface EncounterTiming {
  readonly turnMs: number | null;
  readonly holdMs: number | null;
  readonly releaseMs: number | null;
}

/** Auto's shortest read of a card's face: long enough for the line under it to come in and be seen. */
export const ENCOUNTER_MIN_READ_MS = 500;

/**
 * The timing a card starts with. Auto turns it and sends it on by itself within the chosen seconds: the coming in, the
 * turn and the going take their fixed times, and what is left is split between the wait facedown and the read face up,
 * so a short setting shortens both. The read never drops under `ENCOUNTER_MIN_READ_MS`: the shortest setting (1.5s)
 * runs that much long rather than flash the face for a few frames.
 */
export function encounterTimingFor(auto: boolean, seconds: number, faceUp: boolean): EncounterTiming {
  const fixed = ENCOUNTER_ENTER_MS + (faceUp ? 0 : ENCOUNTER_TURN_MS) + ENCOUNTER_OUTRO_MS;
  const left = Math.max(0, seconds * 1000 - fixed);
  const wait = faceUp ? 0 : Math.min(ENCOUNTER_AUTO_WAIT_MS, Math.max(0, left - ENCOUNTER_MIN_READ_MS) * 0.3);
  return {
    turnMs: faceUp ? 0 : auto ? ENCOUNTER_ENTER_MS + wait : null,
    holdMs: auto ? Math.max(ENCOUNTER_MIN_READ_MS, left - wait) : null,
    releaseMs: null,
  };
}

/** When it starts to turn over, from its start: never before it has arrived; infinite while it waits for a press. */
export function encounterTurnAt(timing: EncounterTiming): number {
  return timing.turnMs === null ? Number.POSITIVE_INFINITY : Math.max(timing.turnMs, ENCOUNTER_ENTER_MS);
}

/** When it has turned over (at once for a card that came in face up). */
function turnedAt(timing: EncounterTiming, faceUp: boolean): number {
  return faceUp ? ENCOUNTER_ENTER_MS : encounterTurnAt(timing) + ENCOUNTER_TURN_MS;
}

/** When it starts to go: a press or Auto's read, never before it has turned over; infinite while it waits. */
export function encounterLeaveAt(timing: EncounterTiming, faceUp: boolean): number {
  const turned = turnedAt(timing, faceUp);
  if (!Number.isFinite(turned)) return turned;
  if (timing.releaseMs !== null) return Math.max(timing.releaseMs, turned);
  return timing.holdMs === null ? Number.POSITIVE_INFINITY : turned + timing.holdMs;
}

/** When it is over; infinite while it waits for a press. */
export function encounterEndAt(timing: EncounterTiming, faceUp: boolean): number {
  return encounterLeaveAt(timing, faceUp) + ENCOUNTER_OUTRO_MS;
}

/**
 * A press (a tap, a click, Enter / A) `elapsedMs` in: a facedown card turns over (as soon as it has arrived), a face up
 * one goes, and one already going ends at once ("end"). Until the card is face up a press only turns it: one while it
 * comes in or while it turns (a double tap) changes nothing more, so the player always sees its face before anything
 * can send it on.
 */
export function encounterPress(timing: EncounterTiming, faceUp: boolean, elapsedMs: number): EncounterTiming | "end" {
  if (!faceUp && elapsedMs < turnedAt(timing, false))
    return elapsedMs < encounterTurnAt(timing) ? { ...timing, turnMs: elapsedMs } : timing;
  if (timing.releaseMs !== null || elapsedMs >= encounterLeaveAt(timing, faceUp)) return "end";
  return { ...timing, releaseMs: elapsedMs };
}

export interface EncounterFrame {
  /** The dark wash behind the card, 0 to 1. */
  readonly backdrop: number;
  /** How far the card has come from where it was to the middle of the screen, 0 to 1. */
  readonly travel: number;
  /** The card's scale against its full spotlight size as it goes, and its opacity. */
  readonly cardScale: number;
  readonly cardAlpha: number;
  /** Which side shows as it turns over, and its width then (1 full, 0 edge-on), as `flipFrameAt`. */
  readonly side: "back" | "face";
  readonly turnScaleX: number;
  /** The heading over the card: from the moment it comes in. */
  readonly headingAlpha: number;
  /** Who revealed it, under the card: once it is face up. */
  readonly textAlpha: number;
  /** It has turned over (the heading gains the card's type, the prompt says to continue). */
  readonly turned: boolean;
}

const easeOut = (x: number): number => 1 - (1 - x) ** 3;
const easeInOut = (x: number): number => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);
const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));

/** The encounter card spotlight `elapsedMs` in. */
export function encounterFrameAt(elapsedMs: number, timing: EncounterTiming, faceUp: boolean): EncounterFrame {
  const travel = easeOut(clamp01(elapsedMs / ENCOUNTER_ENTER_MS));
  const turnStart = encounterTurnAt(timing);
  const turn = faceUp ? 1 : easeInOut(clamp01((elapsedMs - turnStart) / ENCOUNTER_TURN_MS));
  const side = turn < 0.5 ? "back" : "face";
  const leaveAt = encounterLeaveAt(timing, faceUp);
  const leave = easeOut(clamp01((elapsedMs - leaveAt) / ENCOUNTER_OUTRO_MS));
  const turned = elapsedMs >= turnedAt(timing, faceUp);
  const shown = turned ? clamp01((elapsedMs - turnedAt(timing, faceUp)) / 150) : 0;
  return {
    backdrop: clamp01(elapsedMs / 250) * (1 - leave) * 0.78,
    travel,
    cardScale: 1 - 0.3 * leave,
    cardAlpha: 1 - leave,
    side,
    turnScaleX: side === "back" ? 1 - turn * 2 : turn * 2 - 1,
    headingAlpha: clamp01((elapsedMs - ENCOUNTER_ENTER_MS * 0.4) / 200) * (1 - leave),
    textAlpha: shown * (1 - leave),
    turned,
  };
}

/**
 * The spotlit encounter card's rect: centred in `view` between its heading above and its words below, as tall as half
 * the view allows, at the card's 63:88 shape.
 */
export function encounterCardRect(view: Rect, headHeight: number, textHeight: number): Rect {
  const aspect = 63 / 88;
  const height = Math.max(
    80,
    Math.min(view.height * 0.5, view.height - headHeight - textHeight - 24, (view.width * 0.6) / aspect, 420),
  );
  const width = height * aspect;
  const top = view.y + headHeight + Math.max(8, (view.height - headHeight - height - textHeight) / 2);
  return { x: view.x + (view.width - width) / 2, y: top, width, height };
}

/**
 * Where the card starts: its pile on the table, at the pile's size (tilted back a little as it lifts), or, with no pile
 * on screen (a phone, the full-screen phase), just under the bottom edge at full size.
 */
export function encounterStartRect(view: Rect, card: Rect, pile: Rect | null): Rect {
  if (pile && pile.width > 0 && pile.height > 0) {
    // The pile's own height, at the card's shape, about the pile's centre.
    const width = pile.height * (card.width / card.height);
    return { x: pile.x + pile.width / 2 - width / 2, y: pile.y, width, height: pile.height };
  }
  return { x: card.x, y: view.y + view.height + 16, width: card.width, height: card.height };
}

/** The timing any spotlight starts with, by kind: a boost card's (`SpotlightTiming`) or an encounter card's. */
export type CardSpotlightTiming = SpotlightTiming | EncounterTiming;

export function cardSpotlightTimingFor(spot: CardSpotlight, auto: boolean, seconds: number): CardSpotlightTiming {
  return spot.kind === "boost"
    ? { holdMs: auto ? autoSpotlightHoldMs(seconds) : null, releaseMs: null }
    : encounterTimingFor(auto, seconds, spot.faceUp);
}

/** The spotlight settings, as `Settings` holds them. */
export interface CardSpotlightSettings {
  readonly boostSpotlight: BoostSpotlightMode;
  readonly boostSpotlightTime: BoostSpotlightTime;
  readonly encounterSpotlight: BoostSpotlightMode;
  readonly encounterSpotlightTime: BoostSpotlightTime;
}

/** The timing a spotlight starts with under its own kind's setting: Auto or not, and its time. */
export function cardSpotlightTimingOf(spot: CardSpotlight, settings: CardSpotlightSettings): CardSpotlightTiming {
  const boost = spot.kind === "boost";
  const auto = (boost ? settings.boostSpotlight : settings.encounterSpotlight) === "auto";
  const seconds = boostSpotlightSeconds(boost ? settings.boostSpotlightTime : settings.encounterSpotlightTime);
  return cardSpotlightTimingFor(spot, auto, seconds);
}

const isEncounterTiming = (timing: CardSpotlightTiming): timing is EncounterTiming => "turnMs" in timing;

/** When the spotlight is over, from its start; infinite while it waits for a press. */
export function cardSpotlightEndAt(spot: CardSpotlight, timing: CardSpotlightTiming): number {
  if (spot.kind === "encounter" && isEncounterTiming(timing)) return encounterEndAt(timing, spot.faceUp);
  return spotlightEndAt(timing as SpotlightTiming);
}

/**
 * A press on the spotlight `elapsedMs` in: the new timing, or "end" to end it at once. A boost card's first press sends
 * its number flying, an encounter card's turns it over (`encounterPress`), and a press while it is going ends it.
 */
export function cardSpotlightPress(
  spot: CardSpotlight,
  timing: CardSpotlightTiming,
  elapsedMs: number,
): CardSpotlightTiming | "end" {
  if (spot.kind === "encounter" && isEncounterTiming(timing)) return encounterPress(timing, spot.faceUp, elapsedMs);
  const boost = timing as SpotlightTiming;
  const leaving = boost.releaseMs !== null || elapsedMs >= spotlightEndAt(boost) - SPOTLIGHT_OUTRO_MS;
  return leaving ? "end" : { ...boost, releaseMs: elapsedMs };
}

/**
 * True from the moment the spotlit card's face is up until it has gone: its Inspect button shows and works then. That
 * takes in the card's going too, so a press a moment after Auto's read ran out still opens Inspect rather than landing
 * on the screen's own press target and skipping the card.
 */
export function cardSpotlightInspectable(spot: CardSpotlight, timing: CardSpotlightTiming, elapsedMs: number): boolean {
  const faceUp =
    spot.kind === "encounter" && isEncounterTiming(timing)
      ? elapsedMs >= turnedAt(timing, spot.faceUp)
      : elapsedMs >= SPOTLIGHT_INTRO_MS;
  return faceUp && elapsedMs < cardSpotlightEndAt(spot, timing);
}

/** True once the spotlit card has started to go (a press sent it on, or Auto's read ran out). */
function cardSpotlightLeaving(spot: CardSpotlight, timing: CardSpotlightTiming, elapsedMs: number): boolean {
  if (spot.kind === "encounter" && isEncounterTiming(timing)) return elapsedMs >= encounterLeaveAt(timing, spot.faceUp);
  return elapsedMs >= spotlightLeaveAt(timing as SpotlightTiming);
}

/**
 * The spotlight's timing once the player opens Inspect on its card `elapsedMs` in: Auto stops, so the card waits for a
 * press as "Click to continue" does, and is still there when Inspect closes. A card already sent on, or whose Auto time
 * has run out, goes on as it was; one already waiting keeps the same timing (the same object).
 */
export function cardSpotlightHeld(
  spot: CardSpotlight,
  timing: CardSpotlightTiming,
  elapsedMs: number,
): CardSpotlightTiming {
  if (
    timing.holdMs === null ||
    !cardSpotlightInspectable(spot, timing, elapsedMs) ||
    cardSpotlightLeaving(spot, timing, elapsedMs)
  )
    return timing;
  return { ...timing, holdMs: null };
}

/**
 * What a press of the spotlight's Inspect (its button, Y, the Inspect key) does `elapsedMs` in: the printed card to open
 * Inspect on (by its id: an encounter card can still be facedown in the game the table draws) and the timing to go on
 * with (`cardSpotlightHeld`), or null when it does nothing (the face is not up, or the card is not known). Both
 * spotlight scenes act on this.
 */
export function cardSpotlightInspect(
  spot: CardSpotlight,
  timing: CardSpotlightTiming,
  elapsedMs: number,
  cardId: string | null | undefined,
): { readonly cardId: string; readonly timing: CardSpotlightTiming } | null {
  if (!cardId || !cardSpotlightInspectable(spot, timing, elapsedMs)) return null;
  return { cardId, timing: cardSpotlightHeld(spot, timing, elapsedMs) };
}
