/**
 * The Decks tab's Showcase buttons (issue #1655): the decks a row of the tab can be turned back into, by their record key,
 * and where the button goes. It only opens Deck check's Showcase (`DeckCheckSceneData.showcase`), which makes the picture,
 * and comes back to the Decks tab when that closes. A deck that is gone (deleted, or played before games recorded their
 * deck) is built from its newest game's card list (`deck-actions.ts`, #1827).
 */
import type { Deck } from "@mc/content";
import { POOL_VERSION } from "../../content/pool.js";
import { startupPacksLoaded, startupPacksPending } from "../../packs/startup-packs.js";
import { tPlural } from "../../i18n/translate.js";
import { deckStorage } from "../../session.js";
import { deckKeyToString } from "../../view/results-history.js";
import type { CardLanguage } from "../../art/card-language.js";
import { aspectName } from "../../view/aspect-stamp.js";
import { deckDisplayName } from "../../view/deck-names.js";
import type { DeckView, PlayerStats } from "../../view/player-stats-model.js";
import { seatableDecksOf } from "../../view/seatable-decks.js";
import type { DeckCheckSceneData } from "../deck-check.js";
import { lineageOf } from "../../view/deck-lineage.js";
import { deckKeyOf } from "../../view/deck-attribution.js";
import { SCENES } from "../keys.js";
import type { PlayerStatsData } from "../player-stats-state.js";

/**
 * Decks by the key the Decks tab files them under (`DeckView.id`), and which of them are the player's own saved ones.
 */
export type StatsDecks = ReadonlyMap<string, Deck> & {
  readonly saved?: readonly Deck[];
  /** Set while the installed packs are still loading at startup: a pack's precon may not be listed yet. */
  readonly packsPending?: Promise<void>;
};

/**
 * The precons, the saved decks and the tested community decks. With storage that can't be read, `saved` is left out:
 * no row can then be told to have lost its deck.
 */
export async function readStatsDecks(): Promise<StatsDecks> {
  // Asked before the read: packs that finish during it are then read again.
  const pending = startupPacksPending() ? { packsPending: startupPacksLoaded() } : {};
  const saved = await deckStorage()
    .list()
    .catch(() => null);
  const seatable = seatableDecksOf(saved ?? [], POOL_VERSION);
  const all = new Map(seatable.map((deck) => [deckKeyToString(deckKeyOf(deck)), deck] as const));
  return Object.assign(all, pending, saved ? { saved } : {});
}

/**
 * The stats with each deck under the name it has now. A game records the name of its day, and a campaign's games
 * the one its deck was seated with, so the newest game can hold an old name.
 */
export function withCurrentNames(stats: PlayerStats, decks: StatsDecks, lang: CardLanguage = "en"): PlayerStats {
  // A precon's is built in the screen's language, as every deck list does; a pack precon no game has used yet has no
  // other name to show.
  const nameOf = (id: string): string | undefined => {
    const deck = decks.get(id);
    return deck ? deckDisplayName(deck, lang).trim() || undefined : undefined;
  };
  /** A row made of moved games only shows the deck's own aspect, not the one they were played with. */
  const aspectsOf = (view: DeckView): Partial<DeckView> => {
    const deck = view.movedOnly ? decks.get(view.id) : undefined;
    if (!deck) return {};
    const text = deck.aspects.map((aspect) => aspectName(aspect, lang)).join(" + ");
    return {
      aspects: deck.aspects,
      detail: [view.heroName, text, view.tally].filter((part) => part !== "").join(" · "),
    };
  };
  /** What a copy's record carries on, and from which deck, under the name that deck has now if it still exists. */
  const carriedOf = (view: DeckView): string | null => {
    const parent = view.carried && lineageOf(decks.get(view.id)!)?.from[0];
    if (!parent) return null;
    const name = nameOf(parent.key) ?? parent.name;
    return tPlural("stats.deckRow.carried", view.carried!.games, { name }, lang);
  };
  return {
    ...stats,
    decks: stats.decks.map((view) => {
      const now = { ...view, ...aspectsOf(view), name: nameOf(view.id) ?? view.name };
      const carried = decks.has(view.id) ? carriedOf(view) : null;
      return carried ? { ...now, detail: `${now.detail} · ${carried}` } : now;
    }),
  };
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
  /** The stop it comes back to. */
  focusKey: string = showcaseStop(deckKey),
): DeckCheckSceneData => ({
  deck,
  showcase: true,
  ...(playedAt === undefined ? {} : { asPlayed: { at: playedAt, deckKey } }),
  returnTo: {
    scene: SCENES.playerStats,
    data: { ...data, tab: "decks", focusKey } satisfies PlayerStatsData,
  },
});
