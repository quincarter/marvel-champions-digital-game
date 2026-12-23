/**
 * The Decks tab's Showcase buttons (issue #1655): the decks a row of the tab can be turned back into, by their record key,
 * and where the button goes. It only opens Deck check's Showcase (`DeckCheckSceneData.showcase`), which makes the picture,
 * and comes back to the Decks tab when that closes. A deck that is gone (deleted, or played before games recorded their
 * deck) has no list to show, so its row has no button.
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

/** Decks by the key the Decks tab files them under (`DeckView.id`). */
export type StatsDecks = ReadonlyMap<string, Deck>;

/** The precons, the saved decks and the tested community decks; without the saved ones when storage can't be read. */
export async function readStatsDecks(): Promise<StatsDecks> {
  const saved = await deckStorage()
    .list()
    .catch(() => []);
  return new Map(seatableDecksOf(saved, POOL_VERSION).map((deck) => [deckKeyToString(deckKeyOf(deck)), deck]));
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

/** What Deck check is opened with: the deck, its Showcase already up, and the way back to its button on the Decks tab. */
export const showcaseFromStats = (deck: Deck, deckKey: string, data: PlayerStatsData): DeckCheckSceneData => ({
  deck,
  showcase: true,
  returnTo: {
    scene: SCENES.playerStats,
    data: { ...data, tab: "decks", focusKey: showcaseStop(deckKey) } satisfies PlayerStatsData,
  },
});
