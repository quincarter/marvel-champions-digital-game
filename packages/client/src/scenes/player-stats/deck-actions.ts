/**
 * The buttons of the Decks tab's rows and the "These games belong to a deck" question (#1827): what each row offers, from
 * the folded stats and the decks there are. A row is loose when no deck answers for its key (`loose:<hero>:<aspects>`, or
 * a deleted deck's `custom:<id>`): its games can be moved to a saved deck of the same hero, and its Showcase is built
 * from the newest game's card list, labelled with that game's day.
 */
import type { CardId, Deck, DeckId } from "@mc/content";
import type { StatsRowAction } from "../../components/player-stats/mc-stats-list/mc-stats-list.types.js";
import type { StatsAssignModel } from "../../components/player-stats/mc-stats-assign/mc-stats-assign.types.js";
import { POOL_VERSION } from "../../content/pool.js";
import { t, tPlural } from "../../i18n/translate.js";
import type { CardLanguage } from "../../art/card-language.js";
import { aspectName } from "../../view/aspect-stamp.js";
import type { DeckView, PlayerStats } from "../../view/player-stats-model.js";
import type { StatsDecks } from "./deck-showcase.js";

/** "Jan 1, 2027" in the language of the screen. */
export const dayOf = (at: number, lang: CardLanguage): string =>
  new Intl.DateTimeFormat(lang, { dateStyle: "medium" }).format(at);

const isLoose = (view: DeckView, decks: StatsDecks): boolean => !view.id.startsWith("starter:") && !decks.has(view.id);

/**
 * The deck a loose row's newest game recorded, for its Showcase: null with no list, or when a card of it is not in the
 * pool (an uninstalled pack), which the picture could not draw.
 */
export function playedDeckOf(view: DeckView, isCard: (cardId: string) => boolean): Deck | null {
  const played = view.played;
  if (!played || !isCard(played.identityCardId) || !played.cards.every(isCard)) return null;
  const counts = new Map<string, number>();
  for (const id of played.cards) counts.set(id, (counts.get(id) ?? 0) + 1);
  return {
    // A deleted deck keeps its id, so "Show usage" finds its record under the same key.
    id: (view.id.startsWith("custom:") ? view.id.slice("custom:".length) : view.id) as DeckId,
    name: view.name,
    identityCardId: played.identityCardId as CardId,
    ...(played.identityPrinting !== undefined ? { identityPrinting: played.identityPrinting as CardId } : {}),
    aspects: played.aspects as Deck["aspects"],
    cards: [...counts].map(([cardId, quantity]) => ({ cardId: cardId as CardId, quantity })),
    poolVersion: POOL_VERSION,
    source: { kind: "userBuilt", createdAt: new Date(played.at).toISOString() },
  };
}

/** The saved decks the row's games can be moved to: the same hero's, by name. */
export const assignTargetsOf = (view: DeckView, decks: StatsDecks): readonly Deck[] =>
  isLoose(view, decks)
    ? (decks.saved ?? [])
        .filter((deck) => (deck.identityCardId as string) === view.identityCardId)
        .sort((a, b) => a.name.localeCompare(b.name))
    : [];

export function deckActionsOf(
  view: DeckView,
  decks: StatsDecks,
  options: {
    readonly lang: CardLanguage;
    /** The overlay over Settings or Pause cannot leave for Deck check. */
    readonly showcase: boolean;
    readonly isCard: (cardId: string) => boolean;
  },
): readonly StatsRowAction[] {
  const { lang } = options;
  const actions: StatsRowAction[] = [];
  const showcase = (label: string): void => {
    actions.push({
      stop: `showcase:${view.id}`,
      label,
      accessibleLabel: t("stats.showcaseOf", { name: view.name }, lang),
      detail: { type: "showcase", deckKey: view.id },
    });
  };
  if (options.showcase && decks.has(view.id)) showcase(t("deckCheck.showcase", undefined, lang));
  else if (options.showcase && isLoose(view, decks) && playedDeckOf(view, options.isCard))
    showcase(t("stats.showcaseAsPlayed", { date: dayOf(view.played!.at, lang) }, lang));
  if (assignTargetsOf(view, decks).length > 0)
    actions.push({
      stop: `assign:${view.id}`,
      label: t("stats.assign", undefined, lang),
      accessibleLabel: t("stats.assignOf", { name: view.name }, lang),
      detail: { type: "assign", deckKey: view.id },
    });
  for (const moved of view.assigned) {
    const label = tPlural("stats.unassign", moved.games, { name: moved.name }, lang);
    actions.push({
      stop: `unassign:${moved.from}`,
      label,
      accessibleLabel: label,
      detail: { type: "unassign", deckKey: moved.from },
    });
  }
  return actions;
}

const aspectsText = (aspects: readonly string[]): string => aspects.map((aspect) => aspectName(aspect)).join(" + ");

/** The question's state: the row's key, and the deck picked (null while picking). */
export interface AssignState {
  readonly from: string;
  readonly to: string | null;
  readonly failed?: boolean;
}

/** Null when there is nothing left to ask about (the row or the picked deck is gone). */
export function assignModelOf(
  state: AssignState,
  stats: PlayerStats,
  decks: StatsDecks,
  lang: CardLanguage,
): StatsAssignModel | null {
  const view = stats.decks.find((deck) => deck.id === state.from);
  if (!view) return null;
  const targets = assignTargetsOf(view, decks);
  const keyOf = (deck: Deck): string => `custom:${deck.id as string}`;
  const picked = state.to === null ? null : targets.find((deck) => keyOf(deck) === state.to);
  if (targets.length === 0 || picked === undefined) return null;
  const labelOf = (deck: Deck): string =>
    [deck.name, aspectsText(deck.aspects)].filter((part) => part !== "").join(" · ");
  const aspectsDiffer = picked !== null && [...view.aspects].sort().join() !== [...picked.aspects].sort().join();
  const note = state.failed
    ? t("stats.assign.failed", undefined, lang)
    : aspectsDiffer
      ? t(
          "stats.assign.aspects",
          { games: aspectsText(view.aspects) || "–", deck: aspectsText(picked.aspects) || "–" },
          lang,
        )
      : null;
  return {
    heading: t("stats.assign", undefined, lang),
    intro: tPlural("stats.assign.intro", view.allGames, { name: view.name }, lang),
    choices: picked ? [] : targets.map((deck) => ({ deckKey: keyOf(deck), label: labelOf(deck) })),
    confirm: picked
      ? {
          text: tPlural("stats.assign.confirm", view.allGames, { deck: picked.name }, lang),
          note,
          label: t("stats.assign.yes", undefined, lang),
          back: t("stats.assign.back", undefined, lang),
          from: view.id,
        }
      : null,
    cancel: t("stats.assign.cancel", undefined, lang),
  };
}
