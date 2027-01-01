/**
 * Card-movement tweens: turning `cardMoved` events into a flight from where a
 * card was to where it landed (PLAN.md Phase 4, "No card-movement tweens" /
 * the stack decision's "map from each card's instance id to its game object").
 *
 * This does **not** turn the Board into a persistent-object reconciler — the
 * scene still tears down and redraws every frame (`scenes/board.ts#draw`),
 * which is the existing, already-audited redraw model, and fighting it would
 * be a much larger, riskier rewrite than this pass calls for. Instead this
 * follows the same trick `beats.ts` already uses: a travel is *data* (an
 * instance id, a "from" rect and a "to" rect), not a game object. The scene
 * draws an ephemeral ghost on top of the real board — which has already been
 * redrawn, with the real card already sitting in its new spot — and tweens the
 * ghost from the recorded start to the recorded end. A redraw mid-flight can't
 * corrupt a travel because there is no object to lose: the ghost is recreated
 * from the same data, at whatever point its own elapsed time says it should
 * be (`scenes/board/motion.ts#renderTravels`).
 *
 * A travel needs an on-screen rect at *both* ends to mean anything. Two kinds
 * of rect exist on this board: the concrete rect an individually-drawn card
 * gets (a hand card, a character panel), and the coarser "pile" rect a zone
 * kind gets when nothing that specific is drawn (the encounter deck box, the
 * enemies band, the hand banner). Resolving those is the scene's job, since
 * only the scene knows about rects — this module stays pure and untestable-
 * without-a-canvas-free, taking two anchor lookups as callbacks.
 *
 * A card whose departure or arrival has neither kind of rect — the player's
 * own deck or discard pile, which this board draws only as a number, never a
 * box — simply appears, exactly as it did before this file existed. That is a
 * named, deliberate gap (see the client engineer's report), not an oversight.
 */

import type { GameEvent, InstanceId, ZoneId } from "@mc/engine";
import type { ArtSource } from "../art/art-source.js";
import { CARD_ASPECT, type Rect } from "./layout.js";

export interface Travel {
  /** Stable within one command, so a list can key on it. */
  readonly id: string;
  readonly instanceId: InstanceId;
  readonly from: Rect;
  readonly to: Rect;
  /** How long after the command landed the flight begins: a hand refill deals its cards one by one. 0 for every other move. */
  readonly delayMs: number;
  /** A draw from a deck into the hand: it flies longer, and its hand slot stays empty until it lands (`handArrivalsFrom`). */
  readonly draw: boolean;
  /**
   * A facedown encounter card dealt to a player (`dealtEncounter`): the ghost is the encounter card back, never the
   * card's face, whatever it became since (a card dealt and revealed in one command is already in play).
   */
  readonly facedown: boolean;
  /** On a table of loose cards: the face or back it flies as, loaded if need be. Such a travel is never a plain box. */
  readonly picture?: ArtSource;
  /** What it flies as when `picture` turns out to have no file: its back. */
  readonly spare?: ArtSource;
  /** It lay face up over the table (`view/found-cards.ts`): it flies as itself, from the size it lay at. */
  readonly shown?: true;
  /** What it has turned into by the end: the back of a card going facedown again. */
  readonly turnsTo?: ArtSource;
  /** The card's own face, when the scene already has it cached — the ghost draws the scan instead of a plain parchment rectangle. Null falls back to the rectangle, the same as before this existed. */
  readonly art: ArtSource | null;
}

/**
 * Zones this board never shows the inside of, whichever card sits in them —
 * a deck (own or encounter), a set-aside nemesis set, a tucked card, an event
 * mid-resolution, and cards removed from the game outright. A move between
 * two of these is a move the player was never entitled to watch happen.
 */
const HIDDEN_ZONE_KINDS = new Set<ZoneId["kind"]>([
  "deck",
  "encounterDeck",
  "setAside",
  "tucked",
  "resolving",
  "removedFromGame",
]);

function isHidden(zone: ZoneId): boolean {
  return HIDDEN_ZONE_KINDS.has(zone.kind);
}

/** A stable string for one zone, so "did this card actually change zone" is a plain comparison. */
export function zoneKey(zone: ZoneId): string {
  switch (zone.kind) {
    case "hand":
    case "deck":
    case "discard":
    case "playArea":
    case "dealtEncounter":
    case "resolving":
    case "setAside":
    case "identity":
      return `${zone.kind}:${zone.playerId}`;
    case "tucked":
    case "attachment":
    case "boost":
      return `${zone.kind}:${zone.hostInstanceId}`;
    case "separateDeck":
    case "separateDiscard":
      return `${zone.kind}:${zone.playerId}:${zone.name}`;
    case "scenarioDeck":
    case "scenarioDiscard":
      return `${zone.kind}:${zone.name}`;
    default:
      return zone.kind;
  }
}

function rectsEqual(a: Rect, b: Rect): boolean {
  return a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;
}

/** The gap between two cards of one draw, so a refill reads as cards dealt one by one. */
export const DRAW_STAGGER_MS = 100;
/** The latest a card of one draw may start, so a ten-card draw does not take two seconds. */
export const DRAW_SPREAD_MAX_MS = 600;

/** Whether a move is a card leaving a player's deck for their hand: a draw (or a search that adds to hand). */
function isDraw(from: ZoneId, to: ZoneId): boolean {
  return from.kind === "deck" && to.kind === "hand";
}

/**
 * The cards of one command that arrive in `playerId`'s hand from their deck — the slots the hand holds empty until
 * each card's ghost lands. A teammate's draw has no hand on screen, so it is not here.
 */
export function handArrivalsFrom(events: readonly GameEvent[], playerId: string): readonly InstanceId[] {
  const ids: InstanceId[] = [];
  for (const event of events) {
    if (event.type !== "cardMoved" || !isDraw(event.from, event.to)) continue;
    if (event.to.kind === "hand" && event.to.playerId === playerId) ids.push(event.instanceId);
  }
  return ids;
}

/**
 * Travels for one command's `cardMoved` events, in order.
 *
 * `anchorBefore`/`anchorAfter` each answer "where would this card be drawn, or
 * where is the pile it belongs to" — for the state just before the move and
 * just after it, respectively. A `null` from either side means no travel: the
 * card simply appears in its new zone, the same as it did before tweens
 * existed.
 */
export function travelsFrom(
  events: readonly GameEvent[],
  anchorBefore: (instanceId: InstanceId, zone: ZoneId) => Rect | null,
  anchorAfter: (instanceId: InstanceId, zone: ZoneId) => Rect | null,
  artOf: (instanceId: InstanceId) => ArtSource | null,
  shown: (instanceId: InstanceId) => boolean = () => false,
): readonly Travel[] {
  const travels: Travel[] = [];
  events.forEach((event, index) => {
    if (event.type !== "cardMoved") return;
    if (zoneKey(event.from) === zoneKey(event.to)) return;
    // A dealt card flips where it lies: its reveal is not a flight, so a card dealt and revealed in one command flies to
    // the player's pile and simply does not stay.
    if (event.from.kind === "dealtEncounter") return;
    if (isHidden(event.from) && isHidden(event.to)) return;

    const from = anchorBefore(event.instanceId, event.from);
    const to = anchorAfter(event.instanceId, event.to);
    if (!from || !to || rectsEqual(from, to)) return;

    travels.push({
      id: `travel-${index}`,
      instanceId: event.instanceId,
      from,
      to,
      delayMs: 0,
      draw: isDraw(event.from, event.to),
      ...(shown(event.instanceId) ? { shown: true as const } : {}),
      facedown: event.to.kind === "dealtEncounter",
      art: event.to.kind === "dealtEncounter" ? null : artOf(event.instanceId),
    });
  });
  // Deal the draws, and the facedown encounter deals, one after another, in the order the engine made them.
  // One that lay over the table is not dealt: it leaves with the rest, or its place would stand empty meanwhile.
  const draws = travels.filter((travel) => (travel.draw && !travel.shown) || travel.facedown);
  const gap = draws.length > 1 ? Math.min(DRAW_STAGGER_MS, DRAW_SPREAD_MAX_MS / (draws.length - 1)) : 0;
  return travels.map((travel) => {
    const order = draws.indexOf(travel);
    return order > 0 ? { ...travel, delayMs: Math.round(order * gap) } : travel;
  });
}

type CardMove = Extract<GameEvent, { type: "cardMoved" }>;

/**
 * The moves of a villain phase wait for the beat that shows them: of those `waiting`, what the table drawn now shows
 * (`zoneNow`) has happened since. A card that moved twice flies only the last of it, and a boost card arriving at its
 * enemy is the phase's own flight.
 */
export function releaseMoves(
  waiting: readonly CardMove[],
  zoneNow: (instanceId: InstanceId) => ZoneId | null,
): { readonly due: readonly CardMove[]; readonly waiting: readonly CardMove[] } {
  const last = new Map<InstanceId, number>();
  const first = new Map<InstanceId, CardMove>();
  waiting.forEach((move, index) => {
    const from = (first.get(move.instanceId) ?? move).from;
    first.set(move.instanceId, first.get(move.instanceId) ?? move);
    const now = zoneNow(move.instanceId);
    if (now && zoneKey(now) === zoneKey(move.to) && zoneKey(now) !== zoneKey(from)) last.set(move.instanceId, index);
  });
  return {
    due: waiting.filter((move, index) => last.get(move.instanceId) === index && move.to.kind !== "boost"),
    waiting: waiting.filter((move, index) => index > (last.get(move.instanceId) ?? -1)),
  };
}

/** What a card could fly as on a table of loose cards. */
export interface LooseLook {
  /** Its scan, or null for a card that has none. */
  readonly face: ArtSource | null;
  readonly back: ArtSource;
  /** It lies facedown where it went. */
  readonly facedown: boolean;
  readonly encounter: boolean;
  /** An ally or a minion, or a card facedown as one: the villain phase flies its defeat itself. */
  readonly character: boolean;
}

/** The parts of a `LooseLook` a card's state decides. `facedownAs` is null, not absent, on a card lying faceup. */
export function flightOf(
  type: string | undefined,
  held: { readonly ownerId: string | null; readonly facedownAs?: unknown } | undefined,
): Pick<LooseLook, "facedown" | "encounter" | "character"> {
  const facedown = (held?.facedownAs ?? null) !== null;
  return {
    facedown,
    encounter: held?.ownerId === null || type === "treachery" || type === "minion",
    character: type === "ally" || type === "minion" || facedown,
  };
}

/** Where a card's face is not for reading: it goes there as its back. */
const FACEDOWN_ZONES = new Set<ZoneId["kind"]>([
  "deck",
  "encounterDeck",
  "separateDeck",
  "scenarioDeck",
  "dealtEncounter",
  "boost",
  "tucked",
]);

/** Where an encounter card nobody has turned over comes from. */
const UNREVEALED = new Set<ZoneId["kind"]>(["encounterDeck", "scenarioDeck", "dealtEncounter"]);
const IN_PLAY = new Set<ZoneId["kind"]>(["playArea", "villainArea"]);
const BEATEN_TO = new Set<ZoneId["kind"]>(["discard", "encounterDiscard", "victoryDisplay"]);

/**
 * The travels of a table of loose cards (#659), each a real card, or its back where it has no scan. A boost card leaving
 * is left to its spotlight when one will show it, and while the villain phase replays, a character defeated to the
 * phase's own motion.
 */
export function looseTravels(
  events: readonly GameEvent[],
  travels: readonly Travel[],
  lookOf: (instanceId: InstanceId) => LooseLook,
  table: {
    readonly seat: string;
    readonly replaying: boolean;
    readonly spotlit: (instanceId: InstanceId) => boolean;
  },
): readonly Travel[] {
  return travels.flatMap((travel) => {
    const event = events[Number(travel.id.slice("travel-".length))];
    if (event?.type !== "cardMoved") return [];
    const { from, to } = event;
    if (from.kind === "boost" && table.spotlit(travel.instanceId)) return [];
    const look = lookOf(travel.instanceId);
    if (table.replaying && look.character && IN_PLAY.has(from.kind) && BEATEN_TO.has(to.kind)) return [];
    // While the phase replays, a card off the encounter deck or a boost card may be one the rail has not turned over,
    // unless it just lay faceup over the table.
    const unturned =
      !travel.shown && table.replaying && (from.kind === "boost" || (look.encounter && UNREVEALED.has(from.kind)));
    const facedown =
      unturned ||
      (travel.draw && !travel.shown) ||
      look.facedown ||
      FACEDOWN_ZONES.has(to.kind) ||
      (to.kind === "hand" && to.playerId !== table.seat);
    const picture = facedown ? look.back : (look.face ?? look.back);
    return [{ ...travel, picture, spare: look.back }];
  });
}

/**
 * Where a card that lay sideways over the table lands: on `to` itself where that is a sideways card's place, else still
 * sideways and as wide as `upright`, the card-sized part of `to`.
 */
export function sidewaysOn(to: Rect, lay: Rect, upright: Rect): Rect {
  const wide = lay.width / lay.height;
  if (Math.abs(to.width / to.height - wide) < 0.25) return to;
  const height = upright.width / wide;
  return { ...upright, y: upright.y + (upright.height - height) / 2, height };
}

/** `rect` as a card no taller than `maxHeight`, about its middle: a panel or a side is not a card. */
export function cardSized(rect: Rect, maxHeight: number): Rect {
  const height = Math.min(rect.height, maxHeight, rect.width / CARD_ASPECT);
  const width = height * CARD_ASPECT;
  return { x: rect.x + (rect.width - width) / 2, y: rect.y + (rect.height - height) / 2, width, height };
}
