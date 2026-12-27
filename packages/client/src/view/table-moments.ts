/**
 * What waits to be shown over the table and what is showing (issue #1655): cards changing holder, and cards removed from
 * the game. Only the queue and its clocks; `scenes/board/table-change-motion.ts` draws it. A clock starts when its
 * moment is first drawn and goes back to the start when something covers the table, so none is spent unseen.
 */
import { cardOf, type GameState, type InstanceId, type PlayerId } from "@mc/engine";
import type { BoardLayout, Rect } from "./layout.js";
import type { HandOver, Removal, RemovalZone } from "./table-changes.js";

export interface HandOverMoment {
  readonly handOver: HandOver;
  startedAt: number | null;
  /** Where each end was last drawn, for a holder that stops being drawn mid-flight. */
  from: Rect | null;
  to: Rect | null;
}

export interface RemovalMoment {
  readonly zone: RemovalZone;
  cards: readonly Removal[];
  shownAt: number | null;
  /** How many of the cards were on screen before the newest joined: those do not fade in again. */
  seen: number;
}

const live = (since: number | null, now: number, lasts: number): boolean => since === null || now - since < lasts;

export class TableMoments {
  #handOvers: HandOverMoment[] = [];
  #removals: RemovalMoment[] = [];

  clear(): void {
    this.#handOvers = [];
    this.#removals = [];
  }

  /** A card that moves again before its last move was shown keeps only the newer one. */
  addHandOver(handOver: HandOver): void {
    this.#handOvers = this.#handOvers.filter((entry) => entry.handOver.instanceId !== handOver.instanceId);
    this.#handOvers.push({ handOver, startedAt: null, from: null, to: null });
  }

  /**
   * A strip waiting or on screen takes these in too, with its time started over: the villain phase's replay tells one
   * ability's cards over several beats (Balance the Scales, 10 from a deck), which is one strip and not a queue.
   */
  addRemovals(zone: RemovalZone, cards: readonly Removal[]): readonly InstanceId[] {
    if (cards.length > 0) {
      const open = this.#removals.find((entry) => entry.zone === zone && entry.shownAt !== -Infinity);
      if (open) {
        if (open.shownAt !== null) open.seen = open.cards.length;
        open.shownAt = null;
        open.cards = [...open.cards, ...cards];
      } else this.#removals.push({ zone, cards, shownAt: null, seen: 0 });
    }
    return cards.map((card) => card.instanceId);
  }

  /**
   * The hand-over to show at `now`, the oldest first, each lasting `lasts` ms: two cards passing between the same holders
   * would hide each other. Covered, its clock goes back to the start.
   */
  handOver(now: number, lasts: number, visible: boolean): HandOverMoment | null {
    if (!visible) for (const entry of this.#handOvers) entry.startedAt = null;
    this.#handOvers = this.#handOvers.filter((entry) => live(entry.startedAt, now, lasts));
    return this.#handOvers[0] ?? null;
  }

  /** The strip to show at `now`, the oldest first. One already dismissed stays dismissed when the table is covered. */
  removal(now: number, lasts: number, visible: boolean): RemovalMoment | null {
    if (!visible) for (const entry of this.#removals) if (entry.shownAt !== -Infinity) entry.shownAt = null;
    this.#removals = this.#removals.filter((entry) => live(entry.shownAt, now, lasts));
    return this.#removals[0] ?? null;
  }

  dismiss(entry: RemovalMoment): void {
    entry.shownAt = -Infinity;
  }
}

/**
 * Where a holder is drawn: its own panel or chip, else the zone it lives in, for one scrolled out of its row. Null when
 * nothing of it is on screen (another phone tab). `seat` is the one whose side of the table is drawn, which is a
 * teammate's while they are looked at.
 */
export function holderRect(
  game: GameState,
  id: InstanceId,
  drawn: { readonly hitRects: ReadonlyMap<string, Rect>; readonly focusRects: ReadonlyMap<string, Rect> },
  zones: Pick<BoardLayout["zones"], "me" | "team" | "playArea" | "threat" | "enemies" | "villain">,
  seat: PlayerId | null,
): Rect | null {
  const at = drawn.hitRects.get(id) ?? drawn.focusRects.get(`card:${id}`);
  if (at) return at;
  const holder = game.instances[id];
  const leftFrom = holder && !game.villainArea.includes(id) ? (holder.controllerId ?? holder.ownerId) : null;
  const owner =
    game.players.find((player) => player.identity.instanceId === id || player.playArea.includes(id)) ??
    game.players.find((player) => player.playerId === leftFrom);
  // An ally that has left play since is on no side any more: its owner's play area is where it was, not the villain's.
  if (owner && !game.instances[id]?.engagedWith) {
    if (owner.playerId !== seat) return zones.team;
    return owner.identity.instanceId === id ? zones.me : zones.playArea;
  }
  const type = cardOf(game, id)?.type;
  if (type === "villain") return zones.villain ?? zones.enemies;
  return type?.endsWith("_scheme") ? zones.threat : zones.enemies;
}
