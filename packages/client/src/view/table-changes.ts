/**
 * What changed between two tables the Board drew, for the two changes a player can miss (issue #1655): an attached card
 * handed from one character to another (the Power Stone), and a player card an encounter effect took out of a hand or a
 * deck and removed from the game (Space Pirates). Compared between *drawn* games, not command results, so while the
 * villain phase replays (`TableHold.game`) each change shows at its own beat.
 *
 * Nothing here names a card. Pure: `scenes/board/table-change-motion.ts` draws what this finds and times it.
 */
import type { CardId } from "@mc/content";
import { cardOf, type GameEvent, type GameState, type InstanceId, type PlayerId } from "@mc/engine";

/** The scenario area the Balanced house rule's Space Pirates put cards into (MC16, The Grand Collection). */
export const COLLECTION_AREA = "The Collection";

/** A card that left one host for another. */
export interface HandOver {
  readonly instanceId: InstanceId;
  readonly cardId: CardId;
  readonly from: InstanceId;
  readonly to: InstanceId;
}

export type RemovalZone = "removedFromGame" | "collection";

/** A player card taken out of its owner's hand or deck. */
export interface Removal {
  readonly instanceId: InstanceId;
  readonly cardId: CardId;
  readonly playerId: PlayerId;
  readonly from: "hand" | "deck";
  readonly zone: RemovalZone;
}

export interface TableChanges {
  readonly handOvers: readonly HandOver[];
  readonly removals: readonly Removal[];
}

const NOTHING: TableChanges = { handOvers: [], removals: [] };

const PLAYER_CARD_TYPES = new Set(["ally", "event", "support", "upgrade", "resource", "player_side_scheme"]);

const isPlayerCard = (game: GameState, id: InstanceId): boolean => PLAYER_CARD_TYPES.has(cardOf(game, id)?.type ?? "");

/**
 * The cards a batch of events took out of the game by the player's own doing, which get no reveal: one that was played
 * (it may remove itself as part of its own text), and one whose removal was resolved by a player card's ability (its own
 * included). A removal is attributed to the next `abilityResolved` after its move, as `view/mill-reveal.ts` does.
 */
export function quietRemovalsOf(events: readonly GameEvent[], game: GameState): readonly InstanceId[] {
  const quiet = new Set<InstanceId>();
  let pending: InstanceId[] = [];
  for (const event of events) {
    if (event.type === "cardPlayed") quiet.add(event.instanceId);
    else if (
      event.type === "cardMoved" &&
      (event.to.kind === "removedFromGame" || (event.to.kind === "scenarioArea" && event.to.name === COLLECTION_AREA))
    )
      pending.push(event.instanceId);
    else if (event.type === "abilityResolved") {
      const identity = game.players.some((player) => player.identity.instanceId === event.instanceId);
      if (identity || isPlayerCard(game, event.instanceId)) for (const id of pending) quiet.add(id);
      pending = [];
    }
  }
  return [...quiet];
}

/** The hand-overs and removals between `previous` and `next`. Setup changes nothing a player needs telling. */
export function tableChanges(
  previous: GameState,
  next: GameState,
  quiet: ReadonlySet<InstanceId> = new Set(),
): TableChanges {
  if (previous === next || previous.step.phase === "setup" || next.step.phase === "setup") return NOTHING;

  const handOvers: HandOver[] = [];
  for (const [key, before] of Object.entries(previous.instances)) {
    const after = next.instances[key];
    if (!after || !before.attachedTo || !after.attachedTo || before.attachedTo === after.attachedTo) continue;
    handOvers.push({
      instanceId: after.instanceId,
      cardId: after.cardId,
      from: before.attachedTo,
      to: after.attachedTo,
    });
  }

  const removed = new Set<InstanceId>(next.removedFromGame);
  const collected = new Set<InstanceId>(next.scenarioAreas?.[COLLECTION_AREA] ?? []);
  const removals: Removal[] = [];
  if (removed.size > 0 || collected.size > 0) {
    for (const player of previous.players) {
      for (const from of ["hand", "deck"] as const) {
        for (const id of player[from]) {
          const zone = collected.has(id) ? "collection" : removed.has(id) ? "removedFromGame" : null;
          if (!zone || quiet.has(id) || !isPlayerCard(next, id)) continue;
          removals.push({
            instanceId: id,
            cardId: next.instances[id]!.cardId,
            playerId: player.playerId,
            from,
            zone,
          });
        }
      }
    }
  }
  return { handOvers, removals };
}

/**
 * The last table seen. `muted` is a resumed villain phase replaying what the player already saw: changes are not told
 * until the replay has closed.
 */
export interface TableWatch {
  readonly last: GameState | null;
  readonly muted: boolean;
}

/** Nothing seen yet: what a new game, an undo, a replay seek and a resume go back to, so none replays a change. */
export const FRESH_WATCH: TableWatch = { last: null, muted: false };

/** Folds the table now drawn into the watch. `replayOpen` is the villain phase still replaying over it. */
export function watchTable(
  watch: TableWatch,
  drawn: GameState,
  quiet: ReadonlySet<InstanceId>,
  replayOpen: boolean,
): { readonly watch: TableWatch; readonly changes: TableChanges } {
  const muted = watch.muted && replayOpen;
  // The first table after the replay closes is still the muted one's jump, so it is not told either.
  const changes = watch.last && !watch.muted ? tableChanges(watch.last, drawn, quiet) : NOTHING;
  return { watch: { last: drawn, muted }, changes };
}
