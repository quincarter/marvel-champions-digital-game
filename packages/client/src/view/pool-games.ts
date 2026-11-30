/**
 * "From your games" as both screens read it from the pool worker: one projection, so the deck builder rail and the Decks
 * pane can never disagree about what a stale answer means. A suggestion list is about a hero, a source (your decks, or
 * everyone's) and a villain; an answer for another source or villain is never returned, so a switch from Yours to Everyone
 * can never show personal recommendations under community labels. Whether the list is also about this exact deck is the
 * screen's choice (`byDeck`): the Decks pane, which names one deck, wants it; the builder, whose deck changes with every
 * press, keeps the list while a newer one is out and shuts its actions (`fresh` says when).
 */
import type { Deck } from "@mc/content";
import type { DeckInsights } from "./deck-insights.js";
import type { PoolClient, Read } from "./pool-client.js";
import type { GamesAnswer } from "./pool-protocol.js";

export interface GamesInput {
  /** The slot, so each screen keeps its own. */
  readonly slot: string;
  /** Your finished games' insights. */
  readonly insights: DeckInsights;
  readonly identityId: string;
  readonly deck: Deck;
  /** The villain to read "Against" for, and whether its decks are yours (`insights`) or everyone's (`global`); null: none. */
  readonly villain: string | null;
  readonly global: DeckInsights | null;
  /** Ask for the ids the deck's pool lists too. */
  readonly listed: boolean;
  /** The answer is about this exact deck, not only this hero. */
  readonly byDeck: boolean;
}

export function readGames(client: PoolClient, input: GamesInput): Read<GamesAnswer> {
  const { insights, identityId, deck, villain, global } = input;
  return client.read(
    input.slot,
    "games",
    (blob) => ({
      insights: blob("insights", insights),
      identityId,
      deck,
      against: villain === null ? null : { villain, own: global === null },
      againstInsights: blob("againstInsights", global),
      listed: input.listed,
    }),
    // What the answer is about: the hero, the source and villain, the very insights read, and (if asked) the deck.
    (args) =>
      [
        args.identityId,
        args.against?.villain ?? "",
        args.against ? (args.against.own ? "yours" : "everyone") : "",
        args.insights,
        args.againstInsights,
        input.byDeck ? (deck.id as string) : "",
      ].join("|"),
  );
}
