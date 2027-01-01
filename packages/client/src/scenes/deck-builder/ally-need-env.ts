/** What `view/ally-need-words.ts` reads, as the builder has it now: the pool and abilities (community packs too). */
import { artLanguageNow } from "../../art/art-source.js";
import { currentDeps } from "../../content/pool.js";
import type { AllyNeedWordsEnv } from "../../view/ally-need-words.js";
import { cardById } from "./pool-data.js";

export const allyNeedEnvNow = (): AllyNeedWordsEnv => ({
  cardsById: cardById(),
  abilities: currentDeps().abilities,
  lang: artLanguageNow(),
});
