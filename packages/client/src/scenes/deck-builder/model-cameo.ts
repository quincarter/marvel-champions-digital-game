/**
 * Cameo's planned ally (issue #1655) as the builder's section and picker take it. Which allies can be planned and what
 * the deck notes are `view/cameo.ts`'s (the engine's filter); this words, pictures and searches them.
 */
import type { PictureSource } from "@mc/ui";
import type { AnyCard, Deck } from "@mc/content";
import type { CardLanguage } from "../../art/card-language.js";
import { artFor, type ArtSource } from "../../art/art-source.js";
import { t } from "../../i18n/translate.js";
import { cameoAllyChoices, deckHoldsCameo, plannedCameoAlly, setCameoAlly } from "../../view/cameo.js";
import { localizedLabelOf, localizedFaceOf } from "../../view/card-text.js";
import type { SearchDocument } from "../../view/deck-search.js";
import { qualifiedHeroName } from "../../view/hero-names.js";
import type { CameoPickerModel } from "../../components/deck-builder/mc-cameo-picker/mc-cameo-picker.types.js";
import type { CameoSectionModel } from "../../components/deck-builder/mc-cameo-section/mc-cameo-section.types.js";

export interface CameoModelEnv {
  readonly cardsById: ReadonlyMap<string, AnyCard>;
  readonly lang: CardLanguage;
  readonly scan: (source: ArtSource | null, missing: string) => PictureSource;
  /** What an ally's ability looks for and the deck lacks, in a few words (`view/ally-need-words.ts`). */
  readonly need: (ally: AnyCard, deck: Deck) => string | null;
}

/** What names an ally: everything but the pictures. */
export type CameoNames = Omit<CameoModelEnv, "scan" | "need">;

/** The identity whose set the ally belongs to (`aspect: "hero:<identity id>"`). */
function identityOf(card: AnyCard, cardsById: ReadonlyMap<string, AnyCard>): AnyCard | undefined {
  const aspect = "aspect" in card ? String(card.aspect) : "";
  return aspect.startsWith("hero:") ? cardsById.get(aspect.slice("hero:".length)) : undefined;
}

/** The hero's names: the one shown (in the card language), then every other a search should find. */
function heroNamesOf(card: AnyCard, env: CameoNames): { readonly shown: string; readonly all: readonly string[] } {
  const identity = identityOf(card, env.cardsById);
  if (identity?.type !== "hero_identity") return { shown: "", all: [] };
  const localized = localizedFaceOf(identity.id as string, env.lang)?.n;
  const shown = qualifiedHeroName(identity, localized ?? identity.name);
  return { shown, all: [shown, qualifiedHeroName(identity), identity.alterEgo.faceName] };
}

const view = (card: AnyCard, env: CameoModelEnv) => {
  const name = localizedLabelOf(card, env.lang);
  return {
    name,
    hero: heroNamesOf(card, env).shown,
    picture: env.scan(artFor(card, { kind: "front" }), name),
  };
};

/** The section under the deck, or null while the deck holds no Cameo. */
export function cameoSectionModel(deck: Deck, env: CameoModelEnv): CameoSectionModel | null {
  if (!deckHoldsCameo(deck)) return null;
  const card = plannedCameoAlly(deck, env.cardsById);
  return {
    label: t("cameo.label"),
    ally: card ? { cardId: card.id as string, ...view(card, env), need: env.need(card, deck) } : null,
    noneText: t("cameo.none"),
    chooseLabel: card ? t("cameo.change") : t("cameo.choose"),
    clearLabel: t("cameo.clear"),
    note: t("cameo.note"),
  };
}

/** The allies as the search worker ranks them: by name in English and the card language, then by hero. */
export function cameoSearchDocuments(deck: Deck, env: CameoNames): readonly SearchDocument[] {
  return cameoAllyChoices(deck.identityCardId, env.cardsById).map((card) => {
    const name = localizedFaceOf(card.id as string, env.lang)?.n;
    return {
      id: card.id as string,
      primary: [...new Set([localizedLabelOf(card, env.lang), card.name, ...(name === undefined ? [] : [name])])],
      secondary: heroNamesOf(card, env).all,
    };
  });
}

/** What the picker's search says: the text in the box, and its matches best first (null: no search, every ally). */
export interface CameoSearch {
  readonly text: string;
  readonly ranked: readonly string[] | null;
}

/** The picker: every ally this identity's Cameo could bring by name, or the search's matches, best first. */
export function cameoPickerModel(deck: Deck, search: CameoSearch, env: CameoModelEnv): CameoPickerModel {
  const chosen = (plannedCameoAlly(deck, env.cardsById)?.id as string | undefined) ?? null;
  const collator = new Intl.Collator(env.lang);
  const choices = cameoAllyChoices(deck.identityCardId, env.cardsById);
  const cards = search.ranked
    ? search.ranked.flatMap((id) => choices.find((card) => (card.id as string) === id) ?? [])
    : choices
        .map((card) => ({ card, label: localizedLabelOf(card, env.lang) }))
        .sort((a, b) => collator.compare(a.label, b.label))
        .map(({ card }) => card);
  return {
    title: t("cameo.pickTitle"),
    search: { text: search.text, placeholder: t("cameo.search"), clearLabel: t("cameo.searchClear") },
    options: cards.map((card) => ({
      id: card.id as string,
      ...view(card, env),
      // As the plan, in place of the one chosen now: that one may be what this ally looks for.
      need: env.need(card, setCameoAlly(deck, card.id)),
      selected: card.id === chosen,
      selectedLabel: t("cameo.chosen"),
    })),
    emptyText: t("cameo.noMatch", { text: search.text.trim() }),
    closeLabel: t("cameo.close"),
  };
}
