/**
 * The planned Cameo ally in the game (issue #1655): when the collection search on screen comes from Cameo (58031), the
 * ally the searching seat's saved deck plans is listed first and marked as suggested. Nothing is preselected and every
 * option the engine offers stays pickable; with no plan, or an ally it does not offer, the rows are the engine's own.
 *
 * The plan is read from this device's saved decks, never from the game's config, saves or the room: see
 * `view/cameo-plans.ts`.
 */
import type { PendingChoice, SealedGameState } from "@mc/engine";
import { CAMEO_CARD_ID } from "./cameo.js";
import type { CameoSeat } from "./cameo-plans.js";
import { choiceSourceOf } from "./choice-source.js";
import type { CollectionRow } from "./collection-search.js";

/** Whether `choice` is Cameo's search, told by the card asking (other cards use the same prompt). */
export function isCameoSearch(game: SealedGameState, choice: PendingChoice): boolean {
  if (choice.prompt.kind !== "searchCollection") return false;
  const source = choiceSourceOf(game, choice);
  return source !== null && game.instances[source.instanceId]?.cardId === CAMEO_CARD_ID;
}

export interface CameoSeatInput {
  readonly game: SealedGameState;
  readonly choice: PendingChoice;
  /** The game's seats as configured, in seat order (`SessionConfig.players`). */
  readonly seats: readonly CameoSeat[];
  /** A replay or a watched game: its decks are not this player's plan. */
  readonly replay: boolean;
  /** The searching seat is another person's (`view/seat-gate.ts` `heldElsewhere`). */
  readonly elsewhere: boolean;
}

/** The saved deck whose plan applies to this choice, or null when none does. */
export function cameoSeatDeckId({ game, choice, seats, replay, elsewhere }: CameoSeatInput): string | null {
  if (replay || elsewhere || !isCameoSearch(game, choice)) return null;
  const seat = game.players.findIndex((player) => player.playerId === choice.playerId);
  return seats[seat]?.deckId ?? null;
}

/** The rows with `allyId`'s first and marked suggested, the rest as they were; `rows` itself when it is not offered. */
export function suggestedFirst(rows: readonly CollectionRow[], allyId: string | null): readonly CollectionRow[] {
  const planned = allyId === null ? undefined : rows.find((row) => row.cardId === allyId);
  if (!planned) return rows;
  return [{ ...planned, suggested: true }, ...rows.filter((row) => row !== planned)];
}
