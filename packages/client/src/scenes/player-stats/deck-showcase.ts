/**
 * The Decks tab's Showcase buttons (issue #1655): the decks a row of the tab can be turned back into, by their record key,
 * and where the button goes. It only opens Deck check's Showcase (`DeckCheckSceneData.showcase`), which makes the picture,
 * and comes back to the Decks tab when that closes. A deck that is gone (deleted, or played before games recorded their
 * deck) is built from its newest game's card list (`deck-actions.ts`, #1827).
 */
import type { Deck } from "@mc/content";
import { POOL_VERSION } from "../../content/pool.js";
import { deckStorage } from "../../session.js";
import { deckKeyToString } from "../../view/results-history.js";
import type { PlayerStats } from "../../view/player-stats-model.js";
import { seatableDecksOf } from "../../view/seatable-decks.js";
import type { DeckCheckSceneData } from "../deck-check.js";
import { deckKeyOf } from "../../view/deck-attribution.js";
import { SCENES } from "../keys.js";
import type { PlayerStatsData } from "../player-stats-state.js";

/** Decks by the key the Decks tab files them under (`DeckView.id`), and which of them are the player's own saved ones. */
export type StatsDecks = ReadonlyMap<string, Deck> & { readonly saved?: readonly Deck[] };

/**
 * The precons, the saved decks and the tested community decks. With storage that can't be read, `saved` is left out:
 * no row can then be told to have lost its deck.
 */
export async function readStatsDecks(): Promise<StatsDecks> {
  const saved = await deckStorage()
    .list()
    .catch(() => null);
  const seatable = seatableDecksOf(saved ?? [], POOL_VERSION);
  const all = new Map(seatable.map((deck) => [deckKeyToString(deckKeyOf(deck)), deck] as const));
  return saved ? Object.assign(all, { saved }) : all;
}

/**
 * The stats with each saved deck under the name it has now. A game records the name of its day, and a campaign's games
 * the one its deck was seated with, so the newest game can hold an old name.
 */
export function withCurrentNames(stats: PlayerStats, decks: StatsDecks): PlayerStats {
  const nameOf = (id: string): string | undefined => {
    const deck = decks.get(id);
    return deck && deck.source.kind !== "precon" ? deck.name.trim() || undefined : undefined;
  };
  return { ...stats, decks: stats.decks.map((view) => ({ ...view, name: nameOf(view.id) ?? view.name })) };
}

/** The focus stop of a deck's Showcase button (`mc-stats-list`). */
const showcaseStop = (deckKey: string): string => `showcase:${deckKey}`;

/**
 * What Deck check is opened with: the deck, its Showcase already up, and the way back to its button on the Decks tab.
 * `playedAt` is given for a list taken from a game (#1827), which the picture says.
 */
export const showcaseFromStats = (
  deck: Deck,
  deckKey: string,
  data: PlayerStatsData,
  playedAt?: number,
): DeckCheckSceneData => ({
  deck,
  showcase: true,
  ...(playedAt === undefined ? {} : { asPlayed: { at: playedAt, deckKey } }),
  returnTo: {
    scene: SCENES.playerStats,
    data: { ...data, tab: "decks", focusKey: showcaseStop(deckKey) } satisfies PlayerStatsData,
  },
});
