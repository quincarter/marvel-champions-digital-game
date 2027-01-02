/**
 * "Your play" for one card (#529), for Inspect: what the player's finished games say about it, read from the
 * deck-building insights the stats worker folds (`view/deck-insights.ts`). The insights are kept for a short while so
 * stepping through a hand of cards asks the worker once, and asked again after a game may have finished.
 */
import type { SaveMeta } from "../engine/game-storage.js";
import type { AnyCard } from "@mc/content";
import type { CardLanguage } from "../art/card-language.js";
import { recordLinksNow } from "../view/assigned-decks-now.js";
import { t } from "../i18n/translate.js";
import { cardSearchDocumentOf } from "../view/card-search-document.js";
import { cardPlayOf, oftenWithOf, type CardPlayLine, type DeckInsights } from "../view/deck-insights.js";
import { loadDeckInsights } from "../view/player-stats-client.js";
import type { StatsNames } from "../view/player-stats-model.js";
import { spanishPackNameOf, spanishSearchReady, spanishTagsOf } from "../view/spanish-search.js";

/** How long folded insights are reused before the saves are read again. */
const KEEP_MS = 30_000;

let cached: { readonly at: number; readonly moves: string; readonly insights: Promise<DeckInsights> } | null = null;

/**
 * Which deck old games count in right now (#1827), resolved: the stored choices against the decks and packs there are.
 * Insights folded under another answer are stale, whatever changed it: a press on Your stats, a sync, an imported save,
 * a deck deleted or brought back, a pack removed, a copy that keeps a record or starts fresh.
 */
async function movesNow(): Promise<string> {
  return JSON.stringify(await recordLinksNow());
}

/** Forgets the kept insights: games were deleted from the history (#1159), so the next ask folds the saves again. */
export function forgetDeckInsights(): void {
  cached = null;
}

/** The insights, folded now or within the last `KEEP_MS`. */
export async function deckInsightsNow(
  listSaves: () => Promise<readonly SaveMeta[]>,
  now = Date.now(),
  load: (saves: readonly SaveMeta[]) => Promise<DeckInsights> = loadDeckInsights,
): Promise<DeckInsights> {
  const moves = await movesNow();
  if (!cached || now - cached.at > KEEP_MS || cached.moves !== moves) {
    const insights = listSaves().then((saves) => load(saves));
    cached = { at: now, moves, insights };
    // A failed read is not kept.
    insights.catch(() => {
      if (cached?.insights === insights) cached = null;
    });
  }
  return cached.insights;
}

/** Player card types Inspect shows "Your play" for: ones that sit in a deck. */
const DECK_TYPES: ReadonlySet<string> = new Set([
  "ally",
  "event",
  "support",
  "upgrade",
  "resource",
  "player_side_scheme",
]);

export interface CardPlaySection {
  /** "Your play with Spider-Man" or "Your play". */
  readonly title: string;
  readonly lines: readonly CardPlayLine[];
}

/** The section for `cardId`, with `identityCardId`'s games only when given; null for a card with nothing to say. */
export function cardPlaySectionOf(
  insights: DeckInsights,
  cardId: string,
  identityCardId: string | null,
  names: StatsNames,
): CardPlaySection | null {
  if (!DECK_TYPES.has(names.cardType(cardId) ?? "")) return null;
  const lines = cardPlayOf(insights, cardId, identityCardId, names);
  if (!lines) return null;
  const hero = identityCardId ? (names.cardName(identityCardId) ?? identityCardId).replace(/ \(.*\)$/, "") : null;
  return { title: hero ? `Your play with ${hero}` : "Your play", lines };
}

/**
 * The words the pool's free-text search reads on a card besides its name (its traits, type, aspect and pack): taken from
 * the very words the search ranks (`cardSearchDocumentOf`), so what is listed here is what a search finds. In Spanish
 * they are the Spanish ones once their tables are in (`loadSpanishSearch`), one for each; other names for the same thing
 * and the English words find the card as well. The
 * rules text is the weakest field and is not listed.
 */
export function searchTagsOf(card: AnyCard, packName?: string, lang: CardLanguage = "en"): readonly string[] {
  if (lang === "es" && spanishSearchReady(lang)) {
    const pack = packName && (spanishPackNameOf(packName) ?? packName);
    return [...new Set([...spanishTagsOf(card), ...(pack ? [pack] : [])])];
  }
  return [...new Set(cardSearchDocumentOf(card, packName).secondary ?? [])];
}

export interface CardAboutInput {
  readonly card: AnyCard;
  readonly packName?: string | undefined;
  /** The card language, whose words the search tags are in; English when left out. */
  readonly lang?: CardLanguage;
  /** What the player's finished games say, once read; null before then or with no games. */
  readonly insights: DeckInsights | null;
  /** Copies in the deck being built, or null when Inspect was not opened from a deck. */
  readonly deckCopies: number | null;
  readonly names: StatsNames;
  /** A card's name as shown (in the card language); the stats names' English one when left out. */
  readonly labelOf?: (cardId: string) => string | undefined;
}

/**
 * "About this card" (#1135): the rows that fill Inspect's Rules & state box when a card has no game around it: the
 * words a search finds it by, the three cards it most often came to a game with, and its copies in the deck being
 * built. Everything is local data. Null when there is nothing to say.
 */
export function cardAboutOf(input: CardAboutInput): CardPlaySection | null {
  const { card, insights, deckCopies, names } = input;
  const lines: CardPlayLine[] = [];
  const tags = searchTagsOf(card, input.packName, input.lang);
  if (tags.length > 0) lines.push({ label: t("inspect.aboutTags"), value: tags.join(", ") });
  const often = insights ? oftenWithOf(insights, card.id as string, names) : [];
  if (often.length > 0) {
    const label = (id: string): string => input.labelOf?.(id) ?? names.cardName(id) ?? id;
    lines.push({ label: t("inspect.aboutOften"), value: often.map((entry) => label(entry.cardId)).join(", ") });
  }
  if (deckCopies !== null) {
    lines.push({
      label: t("inspect.aboutInDeck"),
      value: deckCopies > 0 ? t("inspect.aboutCopies", { count: deckCopies }) : t("inspect.aboutNotInDeck"),
    });
  }
  return lines.length > 0 ? { title: t("inspect.about"), lines } : null;
}
