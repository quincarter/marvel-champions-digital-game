/** The words for what an ally looks for and this deck lacks (`view/ally-needs.ts`), in the app's two languages. */
import type { AnyCard, Deck } from "@mc/content";
import type { CardLanguage } from "../art/card-language.js";
import { t, type MessageKey } from "../i18n/translate.js";
import { plannedCameoAlly } from "./cameo.js";
import { localizedFaceOf } from "./card-text.js";
import { allyNeedsOf, type AllyNeed, type AllyNeedKind, type AllyNeedsEnv } from "./ally-needs.js";
import { localizedTraitOf } from "./trait-names.js";

export interface AllyNeedWordsEnv extends AllyNeedsEnv {
  readonly lang: CardLanguage;
}

const FULL: Readonly<Record<AllyNeedKind, MessageKey>> = {
  character: "allyNeed.character",
  card: "allyNeed.card",
  identity: "allyNeed.identity",
  form: "allyNeed.form",
  ownCards: "allyNeed.ownCards",
};

const SHORT: Readonly<Record<AllyNeedKind, MessageKey>> = {
  character: "allyNeed.short.missing",
  card: "allyNeed.short.missing",
  identity: "allyNeed.short.identity",
  form: "allyNeed.short.form",
  ownCards: "allyNeed.short.ownCards",
};

/** A title in the card language where some card of that title has a translation; else as the ability names it. */
function titleIn(name: string, env: AllyNeedWordsEnv): string {
  for (const card of env.cardsById.values()) {
    if (card.name !== name) continue;
    const translated = localizedFaceOf(card.id as string, env.lang)?.n;
    if (translated !== undefined) return translated;
  }
  return name;
}

/** "BLACK PANTHER" → "Black Panther": the title where a card has it, else the catalog's trait, else title case. */
function traitIn(trait: string, env: AllyNeedWordsEnv): string {
  const titled = [...env.cardsById.values()].find((card) => card.name.toUpperCase() === trait);
  if (titled) return titleIn(titled.name, env);
  return (
    localizedTraitOf(trait, env.lang) ?? trait.toLowerCase().replace(/(^|[\s-])\p{L}/gu, (start) => start.toUpperCase())
  );
}

function namesIn(need: AllyNeed, env: AllyNeedWordsEnv): string {
  const names = need.names.map((name) => (need.trait ? traitIn(name, env) : titleIn(name, env)));
  return new Intl.ListFormat(env.lang, { type: "disjunction" }).format(names);
}

/** One full sentence for each thing the ally lacks; empty when the deck gives it all it asks for. */
export function allyNeedLines(ally: AnyCard, deck: Deck, env: AllyNeedWordsEnv): readonly string[] {
  return allyNeedsOf(ally, deck, env).map((need) =>
    t(FULL[need.kind], {
      ally: localizedFaceOf(ally.id as string, env.lang)?.n ?? ally.name,
      names: namesIn(need, env),
    }),
  );
}

/** The same in a few words, for a mark on the card itself; null when there is nothing to say. */
export function allyNeedMark(ally: AnyCard, deck: Deck, env: AllyNeedWordsEnv): string | null {
  const marks = allyNeedsOf(ally, deck, env).map((need) => t(SHORT[need.kind], { names: namesIn(need, env) }));
  return marks.length > 0 ? marks.join(" ") : null;
}

/** The deck's sentences: every ally in it, then Cameo's planned one. */
export function deckAllyNeedLines(deck: Deck, env: AllyNeedWordsEnv): readonly string[] {
  const planned = plannedCameoAlly(deck, env.cardsById);
  const held = deck.cards.flatMap((line) => {
    const card = line.quantity > 0 ? env.cardsById.get(line.cardId as string) : undefined;
    return card?.type === "ally" ? [card] : [];
  });
  return [...new Set([...held, ...(planned ? [planned] : [])].flatMap((ally) => allyNeedLines(ally, deck, env)))];
}
