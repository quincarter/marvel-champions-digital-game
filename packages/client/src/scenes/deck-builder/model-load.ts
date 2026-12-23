/**
 * A campaign seat's "Load a deck" (issue #1150): between games MC10 p. 3 lets a player "change aspects and alter the
 * contents of their deck", so the seat may take one of the player's saved decks for its hero, or one of the hero's
 * precons, in place of the deck it has, the campaign's own cards kept (`loadIntoCampaignSeat`). Not offered once the
 * deck is frozen (MC16 p. 5, MC27 p. 6). The step reuses New deck's "Start from" element.
 */
import type { Deck, DeckCardEntry, CoreAspect, HeroIdentityCard, StarterDeck } from "@mc/content";
import { artLanguageNow } from "../../art/art-source.js";
import { seatDeckSourceOf, type SeatDeckSource } from "../../campaign/seat-deck-source.js";
import { cssOf } from "../../ui/theme.js";
import { aspectStampOf } from "../../view/aspect-stamp.js";
import { preconsFor } from "../../view/deck-builder-model.js";
import { savedDeckNameOf } from "../../view/campaign-roster-model.js";
import { qualifiedHeroName } from "../../view/hero-names.js";
import { currentStarterDecks } from "../../content/pool.js";
import { t } from "../../i18n/translate.js";
import type { ActionButtonModel } from "../../components/deck-builder/mc-builder-actions/mc-builder-actions.types.js";
import type { StartFromModel, StartOption } from "../../components/deck-builder/mc-start-from/mc-start-from.types.js";
import type { BuilderState } from "./builder-state.js";
import type { ModelEnv } from "./model-env.js";

/** One deck the seat can load: its `start` id, its words and what it holds. */
export interface LoadChoice {
  readonly option: StartOption;
  /** The name the status line gives it once loaded. */
  readonly name: string;
  readonly aspects: readonly CoreAspect[];
  readonly cards: readonly DeckCardEntry[];
  /** The deck itself, for the run to know which one the seat plays (`CampaignRecord.seatDecks`). */
  readonly source: SeatDeckSource;
}

function tintOf(aspects: readonly CoreAspect[]): StartOption["tint"] {
  const stamp = aspects[0] ? aspectStampOf(aspects[0], artLanguageNow()) : null;
  return stamp ? { fill: cssOf(stamp.fill), ink: cssOf(stamp.ink) } : undefined;
}

function aspectsText(aspects: readonly CoreAspect[]): string {
  return aspects.map((aspect) => aspectStampOf(aspect, artLanguageNow()).label).join(" + ");
}

/** The player's saved decks for `identity` (newest first, as Decks lists them), then the hero's precons. */
export function loadChoicesOf(
  identity: HeroIdentityCard,
  saved: readonly Deck[],
  starters: readonly StarterDeck[] = currentStarterDecks(),
): readonly LoadChoice[] {
  const hero = qualifiedHeroName(identity);
  const own = [...saved]
    .filter((deck) => (deck.identityCardId as string) === (identity.id as string))
    .sort((a, b) => (b.updatedAt ?? "").localeCompare(a.updatedAt ?? ""))
    .map((deck): LoadChoice => {
      const name = savedDeckNameOf(deck) ?? hero;
      return {
        option: {
          id: `saved:${deck.id as string}`,
          label:
            deck.aspects.length > 0 ? t("deckBuilder.loadSaved", { name, aspects: aspectsText(deck.aspects) }) : name,
          tint: tintOf(deck.aspects),
        },
        name,
        aspects: deck.aspects,
        cards: deck.cards,
        source: seatDeckSourceOf(deck),
      };
    });
  const precons = preconsFor(identity, starters).map((starter): LoadChoice => {
    const label = t("deckBuilder.loadPrecon", { aspects: aspectsText(starter.aspects) });
    return {
      option: { id: `precon:${starter.id as string}`, label, tint: tintOf(starter.aspects) },
      name: label,
      aspects: starter.aspects,
      cards: starter.cards,
      source: { deckId: starter.id as string, shared: true },
    };
  });
  return [...own, ...precons];
}

/** The deck actions' Load a deck: only for a campaign seat whose deck is not frozen; dimmed with why when there is nothing to load. */
export function loadActionModel(
  state: BuilderState,
  starters: readonly StarterDeck[] = currentStarterDecks(),
): ActionButtonModel | null {
  const identity = state.identity;
  if (!state.campaign || !identity || (state.campaignModel?.editingDisabled ?? false)) return null;
  // The deck before a load is in memory, so it can be had back while the saved decks are still being read.
  if (state.loadDecks === null && state.beforeLoad === null)
    return { label: t("deckBuilder.loadDeck"), disabled: true };
  const none =
    !state.loadDecksFailed &&
    state.beforeLoad === null &&
    loadChoicesOf(identity, state.loadDecks ?? [], starters).length === 0;
  return {
    label: t("deckBuilder.loadDeck"),
    disabled: none ? t("deckBuilder.loadNone", { hero: qualifiedHeroName(identity) }) : state.busy ? true : null,
  };
}

/** The Load a deck step, drawn by the "Start from" element. */
/** The step's id for "the deck before the load": a load replaces unsaved edits, so they can always be had back. */
export const BEFORE_LOAD_ID = "before-load";

export function loadStepModel(
  identity: HeroIdentityCard,
  saved: readonly Deck[],
  env: ModelEnv,
  canUndo = false,
): StartFromModel {
  return {
    label: t("deckBuilder.loadFrom", { hero: qualifiedHeroName(identity) }),
    cardId: identity.id as string,
    picture: env.heroPicture(identity),
    options: [
      ...(canUndo ? [{ id: BEFORE_LOAD_ID, label: t("deckBuilder.loadUndo") }] : []),
      ...loadChoicesOf(identity, saved).map((choice) => choice.option),
    ],
    backLabel: t("deckBuilder.loadBack"),
  };
}
