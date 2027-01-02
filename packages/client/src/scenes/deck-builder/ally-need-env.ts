/**
 * What `view/ally-need-words.ts` reads, as the builder has it now: the pool and its abilities, with community packs (in a
 * campaign's deck edit, the run's own copies of both). `lifts` are the pack settings the deck is judged under.
 */
import type { DeckLiftSettings } from "@mc/engine";
import { artLanguageNow } from "../../art/art-source.js";
import type { AllyNeedWordsEnv } from "../../view/ally-need-words.js";
import { playedPoolNow } from "./pool-data.js";

export const allyNeedEnvNow = (lifts?: DeckLiftSettings): AllyNeedWordsEnv => {
  const { cardsById, deps } = playedPoolNow();
  return { cardsById, abilities: deps.abilities, lang: artLanguageNow(), lifts };
};
