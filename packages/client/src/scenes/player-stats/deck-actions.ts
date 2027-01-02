/**
 * The buttons of the Decks tab's rows and the "These games belong to a deck" question (#1827): what each row offers,
 * from the folded stats and the decks there are. A row is loose when no deck answers for its key
 * (`loose:<hero>:<aspects>`, or a deleted deck's `custom:<id>`, a removed precon's `starter:<id>`): its games can be
 * moved to a saved deck of the same hero, and its Showcase is built from the newest game's card list, labelled with
 * that game's day. A precon of the hero can take them too.
 */
import type { CardId, Deck, DeckId } from "@mc/content";
import type { StatsRowAction } from "../../components/player-stats/mc-stats-list/mc-stats-list.types.js";
import type { StatsAssignModel } from "../../components/player-stats/mc-stats-assign/mc-stats-assign.types.js";
import { POOL_VERSION } from "../../content/pool.js";
import { t, tPlural } from "../../i18n/translate.js";
import type { CardLanguage } from "../../art/card-language.js";
import { keysMovedBy, readDeckAssignments, type DeckAssignments } from "../../platform/deck-assignments.js";
import { aspectName } from "../../view/aspect-stamp.js";
import { deckKeyOf } from "../../view/deck-attribution.js";
import { lineageOf, versionKeyOf } from "../../view/deck-lineage.js";
import { deckDisplayName } from "../../view/deck-names.js";
import { liveDecksOf } from "../../view/live-decks.js";
import { deckKeyToString } from "../../view/results-history.js";
import type { DeckView, PlayerStats } from "../../view/player-stats-model.js";
import type { StatsDecks } from "./deck-showcase.js";

/** "Jan 1, 2027" in the language of the screen. */
export const dayOf = (at: number, lang: CardLanguage): string =>
  new Intl.DateTimeFormat(lang, { dateStyle: "medium" }).format(at);

/**
 * No deck answers for the row (a removed pack's precon is no longer one). Only sure once the saved decks are read:
 * until then no row offers a loose row's buttons.
 */
export const isLoose = (view: DeckView, decks: StatsDecks): boolean => decks.saved !== undefined && !decks.has(view.id);

/** Whether a row has a history to show: more than one version, or a copy, whose record can be kept or started fresh. */
const hasHistory = (view: DeckView, deck: Deck | null): boolean =>
  (deck !== null && lineageOf(deck) !== null) ||
  new Set([...view.versions, ...(deck && view.versions.length > 0 ? [versionKeyOf(deck)] : [])]).size > 1;

const liveIn = (decks: StatsDecks): ((key: string) => boolean) =>
  liveDecksOf(
    decks.saved ?? [],
    [...decks.values()].flatMap((deck) => (deck.source.kind === "precon" ? [deck.source.starterDeckId as string] : [])),
  );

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
    // A deleted deck, or a removed precon, keeps its id ("Show usage" is handed the row's key itself).
    id: view.id.replace(/^(custom|starter):/, "") as DeckId,
    name: view.name,
    identityCardId: played.identityCardId as CardId,
    ...(played.identityPrinting !== undefined ? { identityPrinting: played.identityPrinting as CardId } : {}),
    aspects: played.aspects as Deck["aspects"],
    cards: [...counts].map(([cardId, quantity]) => ({ cardId: cardId as CardId, quantity })),
    poolVersion: POOL_VERSION,
    source: { kind: "userBuilt", createdAt: new Date(played.at).toISOString() },
  };
}

/**
 * The decks the row's games can be moved to, the same hero's: the saved ones by name, then the precons (old campaign
 * games played with one can go back to it).
 */
export function assignTargetsOf(view: DeckView, decks: StatsDecks, lang: CardLanguage): readonly Deck[] {
  if (!isLoose(view, decks)) return [];
  // A `starter:` row may only look loose because its pack has not loaded yet.
  if (decks.packsPending && view.id.startsWith("starter:")) return [];
  const byName = (list: readonly Deck[]): Deck[] =>
    list
      .filter((deck) => (deck.identityCardId as string) === view.identityCardId)
      .sort((a, b) => deckDisplayName(a, lang).localeCompare(deckDisplayName(b, lang), lang));
  return [...byName(decks.saved ?? []), ...byName([...decks.values()].filter((deck) => deck.source.kind === "precon"))];
}

export function deckActionsOf(
  view: DeckView,
  decks: StatsDecks,
  options: {
    readonly lang: CardLanguage;
    /** The overlay over Settings or Pause cannot leave for Deck check. */
    readonly showcase: boolean;
    readonly isCard: (cardId: string) => boolean;
    /** The stored choices; this device's unless a test hands its own. */
    readonly stored?: DeckAssignments;
  },
): readonly StatsRowAction[] {
  const { lang } = options;
  const actions: StatsRowAction[] = [];
  const showcase = (label: string, accessibleLabel: string): void => {
    actions.push({
      stop: `showcase:${view.id}`,
      label,
      accessibleLabel,
      detail: { type: "showcase", deckKey: view.id },
    });
  };
  if (options.showcase && decks.has(view.id))
    showcase(t("deckCheck.showcase", undefined, lang), t("stats.showcaseOf", { name: view.name }, lang));
  else if (options.showcase && isLoose(view, decks) && playedDeckOf(view, options.isCard)) {
    // A screen reader's name holds the words on the button, then the row's.
    const date = dayOf(view.played!.at, lang);
    showcase(
      t("stats.showcaseAsPlayed", { date }, lang),
      t("stats.showcaseAsPlayedOf", { date, name: view.name }, lang),
    );
  }
  // Not before the saved decks are read: a copy would look like a row that lost its deck.
  if (decks.saved !== undefined && hasHistory(view, decks.get(view.id) ?? null))
    actions.push({
      stop: `history:${view.id}`,
      label: t("stats.history", undefined, lang),
      accessibleLabel: t("stats.historyOf", { name: view.name }, lang),
      detail: { type: "history", deckKey: view.id },
    });
  if (assignTargetsOf(view, decks, lang).length > 0)
    actions.push({
      stop: `assign:${view.id}`,
      label: t("stats.assign", undefined, lang),
      accessibleLabel: t("stats.assignOf", { name: view.name }, lang),
      detail: { type: "assign", deckKey: view.id },
    });
  const stored = view.assigned.length > 0 ? (options.stored ?? readDeckAssignments()) : {};
  for (const moved of view.assigned) {
    // Games chained through this key leave with it.
    const leaving = new Set([moved.from, ...keysMovedBy(stored, liveIn(decks), moved.from, null)]);
    const games = view.assigned.reduce((sum, other) => sum + (leaving.has(other.from) ? other.games : 0), 0);
    const label = tPlural("stats.unassign", games, { name: moved.name }, lang);
    actions.push({
      stop: `unassign:${moved.from}`,
      label,
      accessibleLabel: label,
      detail: { type: "unassign", deckKey: moved.from },
    });
  }
  return actions;
}

const aspectsText = (aspects: readonly string[], lang: CardLanguage): string =>
  aspects.map((aspect) => aspectName(aspect, lang)).join(" + ");

/** The question's state: the row's key, and the deck picked (null while picking). */
export interface AssignState {
  readonly from: string;
  readonly to: string | null;
  readonly failed?: boolean;
  /** The undo of `from` could not be saved: the dialog only says so. */
  readonly undoFailed?: boolean;
}

/** Null when there is nothing left to ask about (the row or the picked deck is gone). */
export function assignModelOf(
  state: AssignState,
  stats: PlayerStats,
  decks: StatsDecks,
  lang: CardLanguage,
  /** The stored choices; this device's unless a test hands its own. */
  stored: DeckAssignments = readDeckAssignments(),
): StatsAssignModel | null {
  if (state.undoFailed)
    return {
      heading: t("stats.assign", undefined, lang),
      intro: t("stats.unassign.failed", undefined, lang),
      failed: true,
      choices: [],
      confirm: null,
      cancel: t("stats.assign.close", undefined, lang),
    };
  const view = stats.decks.find((deck) => deck.id === state.from);
  if (!view) return null;
  const targets = assignTargetsOf(view, decks, lang);
  const keyOf = (deck: Deck): string => deckKeyToString(deckKeyOf(deck));
  const picked = state.to === null ? null : targets.find((deck) => keyOf(deck) === state.to);
  if (targets.length === 0 || picked === undefined) return null;
  // Every game that would then count in the deck: this row's, and those of keys already moved to it. The number is the
  // same for each saved deck, so the picking step can say it too.
  const to = picked ?? targets[0]!;
  const joining = new Set([view.id, ...keysMovedBy(stored, liveIn(decks), view.id, keyOf(to))]);
  const games = [...joining].reduce(
    (sum, key) => sum + (key === view.id ? view.allGames : (stats.recordGames[key] ?? 0)),
    0,
  );
  // A deck saved with no name goes by its hero (the label adds the aspects, the question does here).
  const titleOf = (deck: Deck): string => deckDisplayName(deck, lang).trim() || view.heroName;
  const confirmTitleOf = (deck: Deck): string =>
    deckDisplayName(deck, lang).trim() ||
    [view.heroName, aspectsText(deck.aspects, lang)].filter((part) => part !== "").join(" · ");
  const labelOf = (deck: Deck): string => {
    // A precon is marked as one, unless its own name says it is a starter deck.
    const untold = deck.source.kind === "precon" && !/starter deck/i.test(deck.name);
    const shown = titleOf(deck);
    const name = untold ? t("stats.assign.precon", { name: shown }, lang) : shown;
    return [name, aspectsText(deck.aspects, lang)].filter((part) => part !== "").join(" · ");
  };
  const aspectsDiffer = picked !== null && [...view.aspects].sort().join() !== [...picked.aspects].sort().join();
  const note = state.failed
    ? t("stats.assign.failed", undefined, lang)
    : aspectsDiffer
      ? t(
          "stats.assign.aspects",
          { games: aspectsText(view.aspects, lang) || "–", deck: aspectsText(picked.aspects, lang) || "–" },
          lang,
        )
      : null;
  return {
    heading: t("stats.assign", undefined, lang),
    intro: tPlural("stats.assign.intro", games, { name: view.name }, lang),
    ...(state.failed ? { failed: true } : {}),
    choices: picked ? [] : targets.map((deck) => ({ deckKey: keyOf(deck), label: labelOf(deck) })),
    confirm: picked
      ? {
          text: tPlural("stats.assign.confirm", games, { deck: confirmTitleOf(picked) }, lang),
          note,
          label: t("stats.assign.yes", undefined, lang),
          back: t("stats.assign.back", undefined, lang),
          from: view.id,
        }
      : null,
    cancel: t("stats.assign.cancel", undefined, lang),
  };
}
