/**
 * The open seat picker as a model: the deck rows (the recommended heroes under their own heading, then everyone else, then the ones
 * that cannot be seated), worded from the roster view model (`view/campaign-roster-model.ts`). The decks, their order, which are
 * blocked and why are that model's; nothing is judged here.
 */
import type { RosterPickEntry, RosterPickerModel } from "../../../components/roster/roster.types.js";
import { artLanguageNow } from "../../../art/art-source.js";
import { currentCardsById, currentPoolKey } from "../../../content/pool.js";
import { recsKeyOf } from "./recs-key.js";
import { heroPictureOf } from "../../../dom/hero-picture.js";
import type { PictureLeases } from "../../../dom/picture-leases.js";
import { t } from "../../../i18n/translate.js";
import { POOL_VERSION } from "../../../content/pool.js";
import { unlocks } from "../../../progression/progression.js";
import {
  pickerEntriesOf,
  pickerRecommendationsOf,
  rosterDeckOptions,
  type RosterDeckOption,
} from "../../../view/campaign-roster-model.js";
import { deckReasonText } from "../../../view/deck-reason.js";
import { cardDisplayName } from "../../../view/hero-names.js";
import { rosterPairCatalog, type RosterState } from "./state.js";

/** The focus stop of a deck's row: its deck id, so it names the same deck through every reorder, filter and pack change. */
export const pickStopOf = (deckId: string): string => `pick-deck:${deckId}`;

export interface PickerBuild {
  readonly model: RosterPickerModel;
  /** Every deck the picker offers, by the index the rows' stops name. */
  readonly options: readonly RosterDeckOption[];
}

/**
 * The picker for `seat`. `syncSearch` hands the search worker the decks when the list changes (and asks the open query of the new
 * list), as the scene owns the worker.
 */
export function pickerModelOf(
  state: RosterState,
  seat: number,
  leases: PictureLeases,
  syncSearch: (options: readonly RosterDeckOption[]) => void,
): PickerBuild {
  const options = rosterDeckOptions(state.seats, seat, state.saved.decks, POOL_VERSION, (deck) =>
    unlocks().deckLock(deck),
  );
  const base = {
    seat,
    title: t("roster.picker.title", { number: seat }),
    closeLabel: t("roster.picker.close"),
    remove: state.seats[seat - 1] ? t("roster.picker.remove") : null,
    decks:
      state.saved.status === "ready"
        ? null
        : {
            status: state.saved.status,
            message: t(state.saved.status === "loading" ? "roster.picker.loadingDecks" : "roster.picker.decksFailed"),
            retryLabel: t("roster.picker.retryDecks"),
          },
  };
  if (options.length === 0) {
    return { options, model: { ...base, search: null, note: t("roster.picker.none"), entries: [] } };
  }
  const search = {
    value: state.search.query,
    placeholder: t("roster.picker.search"),
    clearLabel: t("deckPicker.searchClear"),
  };
  // From seat 2 on, with someone else seated: a pinned "Recommended" group, then everyone else; both A to Z.
  const recsKey = recsKeyOf({
    poolKey: currentPoolKey(),
    language: artLanguageNow(),
    seat,
    seats: state.seats,
    options,
  });
  if (state.pickerRecs?.key !== recsKey) {
    state.pickerRecs = {
      key: recsKey,
      recs: pickerRecommendationsOf(state.seats, seat, options, currentCardsById(), rosterPairCatalog()),
    };
  }
  syncSearch(options);
  const entries = pickerEntriesOf(
    seat,
    options,
    state.pickerRecs.recs,
    currentCardsById(),
    // Until the worker answers (or after the words it ranks by changed) the text itself filters, so a stale ranking never shows.
    state.search.query.trim() !== "" && state.search.ranking === null ? state.search.query.trim() : "",
    state.search.query.trim() === "" ? null : state.search.ranking,
  );
  if (entries.length === 0)
    return { options, model: { ...base, search, note: t("roster.picker.noMatch"), entries: [] } };
  const rows: RosterPickEntry[] = entries.map((entry) => {
    if (entry.kind === "heading") return { kind: "heading", text: entry.text };
    const option = options[entry.optionIndex]!;
    const identity = currentCardsById().get(option.identityId);
    const hero = heroPictureOf(identity, leases, "tile", undefined, option.deck.identityPrinting);
    return {
      kind: "row",
      stop: pickStopOf(option.deck.id as string),
      deckId: option.deck.id as string,
      cardId: option.identityId,
      picture:
        hero.src === null ? null : { src: hero.src, cover: hero.cover, ...(hero.retry ? { retry: hero.retry } : {}) },
      name: identity ? cardDisplayName(identity) : option.identityId,
      deckName: option.deckName,
      stamps: option.stamps.map((stamp) => ({ aspect: stamp.aspect, label: stamp.label, fill: stamp.fill })),
      note: option.blocked ? (deckReasonText(option.blockedReason) ?? t("roster.blocked.seated")) : option.sourceLabel,
      blocked: option.blocked,
      teamUp: entry.rec && entry.rec.teamUps.length > 0 ? t("roster.teamUp") : null,
      reason: entry.rec?.reason ?? null,
    };
  });
  return { options, model: { ...base, search, note: null, entries: rows } };
}
