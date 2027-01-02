/**
 * A Decks-tab row's History, as its panel shows it (#1827): the versions the deck was played in, the cards that went in
 * and out of each, and their results (`view/deck-history.ts` counts them in the stats worker).
 */
import type { CardId, Deck } from "@mc/content";
import type { PictureSource } from "@mc/ui";
import type { CardLanguage } from "../../art/card-language.js";
import type { StatsCardModel } from "../../components/player-stats/mc-stats-card/mc-stats-card.types.js";
import type {
  StatsHistoryModel,
  StatsHistoryVersion,
} from "../../components/player-stats/mc-stats-history/mc-stats-history.types.js";
import { t, tPlural } from "../../i18n/translate.js";
import { aspectName } from "../../view/aspect-stamp.js";
import type { DeckHistoryNow } from "../../view/deck-history-now.js";
import type { DeckVersion } from "../../view/deck-history.js";
import { changesFromParent, lineageOf, type CardChange } from "../../view/deck-lineage.js";
import { shareOf, type DeckView } from "../../view/player-stats-model.js";
import type { DeckCheckSceneData } from "../deck-check.js";
import { dayOf, playedDeckOf } from "./deck-actions.js";

/** The panel while it is up. */
export interface HistoryState {
  /** The row it was opened from, as it was then: a copy started fresh can lose its row under the panel. */
  readonly view: DeckView;
  /** The row's deck; null when it is gone. */
  readonly deck: Deck | null;
  /** Null until the games are counted. */
  readonly read: DeckHistoryNow | null;
  /** The games could not be read. */
  readonly failed?: boolean;
  /** The choice to keep the record could not be saved. */
  readonly saveFailed?: boolean;
}

export interface HistoryEnv {
  readonly lang: CardLanguage;
  /** The overlay over Settings or Pause cannot leave for Deck check. */
  readonly showcase: boolean;
  readonly isCard: (cardId: string) => boolean;
  /** Null for a card that is not installed. */
  readonly cardName: (cardId: string) => string | null;
  readonly cardPicture: (cardId: string) => PictureSource | null;
}

/** The deck `version` was: the saved deck itself for the list it has now, else one made of its list; null if unknown. */
function deckOfVersion({ view, deck }: HistoryState, version: DeckVersion, isCard: HistoryEnv["isCard"]): Deck | null {
  if (version.current && deck) return deck;
  if (!version.list) return null;
  const { cards, aspects, identityPrinting } = version.list;
  const played = {
    at: version.playedTo ?? 0,
    identityCardId: view.identityCardId,
    aspects: aspects ?? view.aspects,
    cards: cards.flatMap(({ cardId, quantity }) => Array<string>(quantity).fill(cardId as CardId)),
    ...(identityPrinting === undefined ? {} : { identityPrinting }),
  };
  return playedDeckOf({ ...view, played }, isCard);
}

const versionName = (at: number, lang: CardLanguage): string => t("stats.history.version", { number: at + 1 }, lang);

/** What the Showcase of the version at `at` shows: its list under its own name, and its own games; null if unknown. */
export function versionShowcaseOf(
  state: HistoryState,
  at: number,
  { lang, isCard }: Pick<HistoryEnv, "lang" | "isCard">,
): { readonly deck: Deck; readonly asPlayed: NonNullable<DeckCheckSceneData["asPlayed"]> } | null {
  const version = state.read?.history.versions[at];
  const deck = version && deckOfVersion(state, version, isCard);
  if (!deck) return null;
  const { games, wins, plays, activations, playedTo } = version;
  return {
    deck: { ...deck, name: `${state.view.name} · ${versionName(at, lang)}` },
    asPlayed: { at: playedTo, usage: { games, wins, plays, activations } },
  };
}

const resultOf = (games: number, wins: number, lang: CardLanguage): string =>
  games === 0
    ? t("stats.history.unplayed", undefined, lang)
    : [
        tPlural("stats.deckRow.games", games, {}, lang),
        t("stats.deckRow.won", { share: shareOf(wins, games, lang) }, lang),
      ].join(" · ");

const aspectsText = (aspects: readonly string[], lang: CardLanguage): string =>
  aspects.map((aspect) => aspectName(aspect, lang)).join(" + ") || "–";

export function historyModelOf(state: HistoryState, env: HistoryEnv): StatsHistoryModel {
  const { lang } = env;
  const { view, deck, read } = state;
  const base = {
    heading: t("stats.historyOf", { name: view.name }, lang),
    close: t("stats.assign.close", undefined, lang),
  };
  if (!read)
    return {
      ...base,
      message: t(state.failed ? "stats.history.failed" : "stats.history.reading", undefined, lang),
      failed: state.failed === true,
      total: null,
      notes: [],
      keep: null,
      versions: [],
    };
  const { history } = read;
  const line = deck && lineageOf(deck);
  const keep = line?.keep === true;
  const parent = read.parentName ?? "";
  const carriedFrom = read.carriedName ?? "";
  const cardsOf = (changes: readonly CardChange[], sign: "+" | "−", at: number): StatsCardModel[] =>
    changes.map(({ cardId, quantity }) => ({
      key: `history-card:${at}${sign}${cardId}`,
      cardId,
      value: `${sign}${quantity}`,
      detail: env.cardName(cardId) ?? history.cardNames[cardId] ?? t("stats.history.cardGone", undefined, lang),
      picture: env.cardPicture(cardId),
    }));

  const versionOf = (version: DeckVersion, at: number): StatsHistoryVersion => {
    const { changes, playedFrom, playedTo, carried, campaign } = version;
    const from = playedFrom === null ? null : dayOf(playedFrom, lang);
    const to = playedTo === null ? null : dayOf(playedTo, lang);
    const name = versionName(at, lang);
    const shown = env.showcase && deckOfVersion(state, version, env.isCard) !== null;
    return {
      key: version.id,
      title: version.current ? t("stats.history.now", { version: name }, lang) : name,
      result: resultOf(version.games, version.wins, lang),
      notes: [
        ...(from === null ? [] : [from === to ? from : `${from} – ${to}`]),
        ...(carried > 0 ? [tPlural("stats.history.carried", carried, { name: carriedFrom }, lang)] : []),
        ...(campaign > 0 ? [tPlural("stats.history.campaign", campaign, {}, lang)] : []),
        ...(version.parent ? [t("stats.history.copied", { name: parent }, lang)] : []),
        ...(changes?.aspectsFrom
          ? [`${aspectsText(changes.aspectsFrom, lang)} → ${aspectsText(version.list!.aspects!, lang)}`]
          : []),
        ...(changes?.printing ? [t("stats.history.printing", undefined, lang)] : []),
        ...(version.published ? [t("stats.history.published", undefined, lang)] : []),
      ],
      added: cardsOf(changes?.added ?? [], "+", at),
      removed: cardsOf(changes?.removed ?? [], "−", at),
      addedLabel: t("stats.history.added", undefined, lang),
      removedLabel: t("stats.history.removed", undefined, lang),
      showcase: shown
        ? {
            stop: `history-showcase:${at}`,
            label: t("deckCheck.showcase", undefined, lang),
            accessibleLabel: t("stats.showcaseOf", { name: `${view.name}, ${name}` }, lang),
            detail: { type: "history-showcase", version: at },
          }
        : null,
    };
  };

  const kept = keep ? history.carried : { games: 0, wins: 0 };
  const total = { games: history.own.games + kept.games, wins: history.own.wins + kept.wins };
  return {
    ...base,
    message: null,
    failed: state.saveFailed === true,
    total: t("stats.history.total", { result: resultOf(total.games, total.wins, lang) }, lang),
    notes: [
      t("stats.history.scope", undefined, lang),
      ...(kept.games > 0 ? [tPlural("stats.history.shared", kept.games, { name: carriedFrom }, lang)] : []),
      ...(state.saveFailed ? [t("stats.assign.failed", undefined, lang)] : []),
    ],
    keep:
      deck && line && history.carried.games > 0
        ? {
            label: tPlural("deckBuilder.keepRecord", history.carried.games, { deck: parent }, lang),
            detail: tPlural("deckBuilder.keepRecord.changes", changesFromParent(deck) ?? 0, {}, lang),
            checked: keep,
          }
        : null,
    versions: history.versions.map(versionOf),
  };
}
