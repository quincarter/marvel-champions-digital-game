/**
 * The decks a "look at the top card of any deck" may choose from (`EffectSpec chooseDeck`; Jessica Drew, `trors`
 * 04031b, issue #1289). Pure on the state, so the effect's executor and the ability's target check
 * (`resolve/target-validity.ts`) read the same list.
 *
 * Which decks count:
 * - RRG 1.8 "Deck" (p. 15): the game's decks are the player decks, the encounter deck, the villain deck and the main
 *   scheme deck, and "certain identities or scenarios may add other decks to the game".
 * - FFG ruling on Cosmo (Boggs; docs/rulings/rrg-1-0-to-1-4/17-doctor-strange.md): "Doctor Strange's Invocation deck
 *   (along with any non-villain or non-main scheme deck, such as Red Skull's side-scheme deck) is a legal target".
 *   So the villain and main scheme decks are never offered.
 * - RRG 1.8 "In Play and Out of Play" (p. 23) and "Look" (p. 27): a deck whose top card is in play (the Holding Cell,
 *   `ScenarioDeckState.topCardInPlay`) has no out-of-play top card to look at, so it is not offered.
 * - MojoMania insert (p. 11): the show deck "cannot be affected by player card effects" (`closedToPlayerCard`).
 * - An empty deck has no top card: nothing to look at, so it is no choice.
 *
 * Encounter decks with several villains (The Wrecking Crew): FFG ruling, January 17, 2026 (5), "In the Wrecking Crew
 * scenario, only the active villain's encounter deck can be interacted with", so `encounter: "active"` (the default)
 * offers only the active villain's. `"each"` offers every villain's own deck, labelled by villain, for an effect
 * that names them all.
 */

import type { InstanceId, PlayerId } from "../ids.js";
import { activeEncounterDeckId, closedToPlayerCard, getInstance, playerOrder } from "../query.js";
import type { GameState } from "../state.js";
import { displayNameOf } from "../visibility.js";

/** One deck a `chooseDeck` may pick: its label for the chooser and its top cards, top first. */
export interface DeckChoice {
  /** The option id that names this deck: `encounter:<deckId>`, `player:<id>`, `separate:<id>:<name>`, `scenario:<name>`. */
  readonly key: string;
  readonly label: string;
  /** The deck's top `top` cards (fewer when it holds fewer), top first. Never empty. */
  readonly top: readonly InstanceId[];
}

/** "The side-scheme deck", "The Experimental Weapons deck": a scenario or separate deck's name as a deck. */
const deckWord = (name: string): string => (/\bdeck$/i.test(name) ? name : `${name} deck`);

/**
 * Every deck `chooserId` may choose for an ability on `sourceInstanceId`, in the order `EffectSpec chooseDeck` offers
 * them: the encounter deck(s), each player's deck (the chooser's first), each identity's separate deck, each scenario
 * deck. Empty decks and the decks above are left out.
 */
export function decksToChoose(
  state: GameState,
  chooserId: PlayerId | null,
  sourceInstanceId: InstanceId | null,
  top: number,
  encounter: "active" | "each" = "active",
): readonly DeckChoice[] {
  const count = Math.max(1, top);
  const out: DeckChoice[] = [];
  const add = (key: string, label: string, deck: readonly InstanceId[]): void => {
    if (deck.length > 0) out.push({ key, label, top: deck.slice(0, count) });
  };

  // The encounter deck(s).
  const activeDeck = activeEncounterDeckId(state);
  if (encounter === "active") {
    add(`encounter:${activeDeck}`, "The encounter deck", state.encounterDecks[activeDeck]?.deck ?? []);
  } else {
    const villainOf = new Map<string, InstanceId>();
    for (const villain of state.villains) {
      if (villain.defeated || villainOf.has(villain.encounterDeckId)) continue;
      villainOf.set(villain.encounterDeckId, villain.instanceId);
    }
    const decks = state.encounterDeckOrder.filter((id) => villainOf.has(id));
    for (const deckId of decks) {
      const villain = villainOf.get(deckId)!;
      const label = decks.length > 1 ? `${displayNameOf(state, villain)}'s encounter deck` : "The encounter deck";
      add(`encounter:${deckId}`, label, state.encounterDecks[deckId]?.deck ?? []);
    }
  }

  // Each player's deck, then each identity's separate decks; the chooser's own first.
  const players = playerOrder(state);
  const seats = [
    ...players.filter((p) => p.playerId === chooserId),
    ...players.filter((p) => p.playerId !== chooserId),
  ];
  const whose = (playerId: PlayerId, identity: InstanceId): string =>
    playerId === chooserId ? "Your" : `${displayNameOf(state, identity)}'s`;
  for (const player of seats) {
    add(`player:${player.playerId}`, `${whose(player.playerId, player.identity.instanceId)} deck`, player.deck);
  }
  for (const player of seats) {
    for (const name of Object.keys(player.separateDecks).sort()) {
      add(
        `separate:${player.playerId}:${name}`,
        `${whose(player.playerId, player.identity.instanceId)} ${deckWord(name)}`,
        player.separateDecks[name]?.deck ?? [],
      );
    }
  }

  // Each scenario deck, but the Holding Cell (its top card is in play) and one closed to this source's card.
  const sourceCardId = sourceInstanceId === null ? undefined : getInstance(state, sourceInstanceId)?.cardId;
  for (const name of Object.keys(state.scenarioDecks).sort()) {
    const deck = state.scenarioDecks[name]!;
    if (deck.topCardInPlay === true || closedToPlayerCard(state, name, sourceCardId)) continue;
    add(`scenario:${name}`, `The ${deckWord(name)}`, deck.deck);
  }
  return out;
}
