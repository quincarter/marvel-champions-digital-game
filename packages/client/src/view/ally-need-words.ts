/** The words for what an ally looks for and this deck lacks (`view/ally-needs.ts`), in the app's two languages. */
import type { AnyCard, Deck } from "@mc/content";
import { heroFacesOf } from "@mc/engine";
import type { CardLanguage } from "../art/card-language.js";
import { printedFaceCodeOf, type CardFace } from "../art/art-source.js";
import { listAnd, listOr, t, type MessageKey } from "../i18n/translate.js";
import { plannedCameoAlly } from "./cameo.js";
import { localizedFaceOf } from "./card-text.js";
import { allyNeedsOf, type AllyNeed, type AllyNeedKind, type AllyNeedsEnv } from "./ally-needs.js";
import { localizedTraitOf } from "./trait-names.js";
import { formTypeWord } from "./trigger-window-context.js";

export interface AllyNeedWordsEnv extends AllyNeedsEnv {
  readonly lang: CardLanguage;
}

const FULL: Readonly<Record<AllyNeedKind, MessageKey>> = {
  character: "allyNeed.character",
  card: "allyNeed.card",
  identity: "allyNeed.identity",
  identityTrait: "allyNeed.identityTrait",
  form: "allyNeed.form",
  ownCards: "allyNeed.ownCards",
};

const SHORT: Readonly<Record<AllyNeedKind, MessageKey>> = {
  character: "allyNeed.short.missing",
  card: "allyNeed.short.missing",
  identity: "allyNeed.short.identity",
  identityTrait: "allyNeed.short.identityTrait",
  form: "allyNeed.short.form",
  ownCards: "allyNeed.short.ownCards",
};

const CODES = new WeakMap<ReadonlyMap<string, AnyCard>, ReadonlyMap<string, readonly string[]>>();

/** The printed faces' codes by title, every face: Archangel and Phased are not the front of their cards. */
function codesByTitle(cardsById: ReadonlyMap<string, AnyCard>): ReadonlyMap<string, readonly string[]> {
  const known = CODES.get(cardsById);
  if (known) return known;
  const codes = new Map<string, string[]>();
  const add = (title: string, card: AnyCard, face: CardFace): void => {
    const code = printedFaceCodeOf(card, face);
    if (code !== null) codes.set(title, [...(codes.get(title) ?? []), code]);
  };
  for (const card of cardsById.values()) {
    if (card.type === "hero_identity") {
      heroFacesOf(card).forEach((face, index) =>
        add(face.faceName, card, index === 0 ? { kind: "hero" } : { kind: "heroForm", index }),
      );
      add(card.alterEgo.faceName, card, { kind: "alterEgo" });
      continue;
    }
    add(card.name, card, { kind: "front" });
    if ("flipSide" in card && card.flipSide) add(card.flipSide.name, card, { kind: "flipSide" });
  }
  CODES.set(cardsById, codes);
  return codes;
}

/** A title in the card language where some face of that title has a translation; else as the ability names it. */
function titleIn(name: string, env: AllyNeedWordsEnv): string {
  for (const code of codesByTitle(env.cardsById).get(name) ?? []) {
    const translated = localizedFaceOf(code, env.lang)?.n;
    if (translated !== undefined) return translated;
  }
  return name;
}

/** "BLACK PANTHER" → "Black Panther": the catalog's trait, else the title where a card has it, else title case. */
function traitIn(trait: string, env: AllyNeedWordsEnv): string {
  const title = trait.toLowerCase().replace(/(^|[\s.-])\p{L}/gu, (start) => start.toUpperCase());
  return localizedTraitOf(trait, env.lang) ?? titleIn(title, env);
}

function namesIn(need: AllyNeed, env: AllyNeedWordsEnv): string {
  const word = { title: titleIn, trait: traitIn, formType: formTypeWord }[need.as];
  return listOr(
    need.names.map((name) => word(name, env)),
    env.lang,
  );
}

const allyName = (ally: AnyCard, env: AllyNeedWordsEnv): string =>
  localizedFaceOf(ally.id as string, env.lang)?.n ?? ally.name;

const shortOf = (need: AllyNeed, env: AllyNeedWordsEnv): string => t(SHORT[need.kind], { names: namesIn(need, env) });

/** The short words as the end of a sentence: "this hero has no Avenger trait". */
function whyNot(need: AllyNeed, env: AllyNeedWordsEnv): string {
  const why = shortOf(need, env);
  return why.charAt(0).toLowerCase() + why.slice(1);
}

/** One full sentence for each thing the ally lacks; empty when the deck gives it all it asks for. */
export function allyNeedLines(ally: AnyCard, deck: Deck, env: AllyNeedWordsEnv): readonly string[] {
  return allyNeedsOf(ally, deck, env).map((need) =>
    need.toPlay
      ? t("allyNeed.unplayable", { ally: allyName(ally, env), why: whyNot(need, env) })
      : t(FULL[need.kind], { ally: allyName(ally, env), names: namesIn(need, env) }),
  );
}

/** The same in a few words, for a mark on the card itself; null when there is nothing to say. */
export function allyNeedMark(ally: AnyCard, deck: Deck, env: AllyNeedWordsEnv): string | null {
  const marks = allyNeedsOf(ally, deck, env).map((need) =>
    need.toPlay ? t("allyNeed.short.unplayable", { why: whyNot(need, env) }) : shortOf(need, env),
  );
  return marks.join(" · ") || null;
}

/** How many allies the one line for several names before "and N more". */
const NAMED = 2;

/**
 * The deck's note: one ally's own sentence, or one line naming several (each says what it lacks by its own mark), so the
 * deck list keeps its room however many there are; the allies that can't be played at all have a line of their own. Reads every ally in the deck, then Cameo's planned one.
 */
export function deckAllyNeedLines(deck: Deck, env: AllyNeedWordsEnv): readonly string[] {
  const planned = plannedCameoAlly(deck, env.cardsById);
  const allies = new Set<AnyCard>([
    ...deck.cards.flatMap((line) => (line.quantity > 0 ? (env.cardsById.get(line.cardId as string) ?? []) : [])),
    ...(planned ? [planned] : []),
  ]);
  const unplayable = (ally: AnyCard): boolean | undefined => allyNeedsOf(ally, deck, env)[0]?.toPlay;
  return [
    ...lineOf(
      [...allies].filter((ally) => unplayable(ally) === true),
      "allyNeed.severalUnplayable",
      deck,
      env,
    ),
    ...lineOf(
      [...allies].filter((ally) => unplayable(ally) === false),
      "allyNeed.several",
      deck,
      env,
    ),
  ];
}

function lineOf(
  lacking: readonly AnyCard[],
  several: "allyNeed.several" | "allyNeed.severalUnplayable",
  deck: Deck,
  env: AllyNeedWordsEnv,
): readonly string[] {
  // Two allies of one title (the two Colossus) read as one name.
  const names = [...new Set(lacking.map((ally) => allyName(ally, env)))];
  if (names.length <= 1) return lacking.slice(0, 1).flatMap((ally) => allyNeedLines(ally, deck, env));
  const more = names.length - NAMED;
  const shown = more > 0 ? [...names.slice(0, NAMED), t("allyNeed.more", { count: more })] : names;
  return [t(several, { allies: listAnd(shown, env.lang) })];
}
