/**
 * What `view/ally-need-words.ts` reads, as the builder has it now: the pool and its abilities, community packs too (in a
 * campaign's deck edit, the run's own copies of both). `lifts` are the pack settings the deck is judged under.
 */
import type { DeckLiftSettings } from "@mc/engine";
import { artLanguageNow } from "../../art/art-source.js";
import type { AllyNeedWordsEnv } from "../../view/ally-need-words.js";
import { cardById, depsNow } from "./pool-data.js";

export const allyNeedEnvNow = (lifts?: DeckLiftSettings): AllyNeedWordsEnv => ({
  cardsById: cardById(),
  abilities: depsNow().abilities,
  lang: artLanguageNow(),
  lifts,
});
