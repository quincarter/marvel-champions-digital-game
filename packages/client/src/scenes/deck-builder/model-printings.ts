/** The identity printing picker (issue #1186), as the page takes it: the main printing and each alternate, one marked. */
import { identityPrintingChoices, type Deck, type HeroIdentityCard, type Trait } from "@mc/content";
import { t } from "../../i18n/translate.js";
import { openRunPacksNow } from "../../campaign/run-packs.js";
import { switchedOffRulePrintings } from "../../packs/game-packs.js";
import { formatCount } from "../../view/number-format.js";
import { traitLabelOf } from "../../view/deck-builder-model.js";
import type { PrintingPickerModel } from "../../components/deck-builder/mc-printing-picker/mc-printing-picker.types.js";
import type { BuilderState } from "./builder-state.js";
import type { ModelEnv } from "./model-env.js";

const titleCase = (text: string): string => text.replace(/\b\p{L}/gu, (letter) => letter.toUpperCase());

const traitsOf = (traits: readonly Trait[]): string =>
  traits.map((trait) => titleCase(traitLabelOf(trait).toLowerCase())).join(", ");

/** A printing that changes only the alter-ego's traits (Lost Traits, issue #1443) would read as the main one: say so. */
function alterEgoTraitsNote(card: HeroIdentityCard, main: HeroIdentityCard): string {
  const mine = traitsOf(card.alterEgo.traits);
  if (mine === traitsOf(main.alterEgo.traits)) return "";
  return `${traitsOf(card.hero.traits) ? " · " : ""}${t("deckBuilder.printingAlterEgoTraits", { traits: mine })}`;
}

/** Null when the deck's identity has no alternate printings (no picker at all). */
export function printingPickerModel(state: BuilderState, deck: Deck, env: ModelEnv): PrintingPickerModel | null {
  const chosen = (deck.identityPrinting as string | undefined) ?? null;
  // A printing a house rule's checklist switches off is not offered (issue #1443); one the deck already has stays shown.
  const off = (
    env.switchedOffPrintings ??
    // In a campaign the run's own copies decide: a hero switched off at signing has no printing there, even if it is on now.
    (() => switchedOffRulePrintings(undefined, state.campaign !== null ? openRunPacksNow() : undefined))
  )();
  const choices = identityPrintingChoices(state.identity ?? undefined).filter(
    (choice) => choice.id === null || !off.has(choice.id as string) || (choice.id as string) === chosen,
  );
  if (choices.length <= 1) return null;
  const frozen = state.campaignModel?.editingDisabled ?? false;
  // Editing a campaign deck (not switching hero): the printing is the seat's for the whole campaign.
  const seatLocked = state.campaign !== null && state.campaign.switchTo === undefined;
  return {
    label: t("deckBuilder.printingLabel"),
    disabled: frozen ? t("deckBuilder.printingFrozen") : seatLocked ? t("deckBuilder.printingCampaignLocked") : null,
    options: choices.map((choice) => {
      const face = choice.card.hero;
      const id = (choice.id as string | null) ?? null;
      return {
        id,
        name: id === null ? t("deckBuilder.printingMain") : choice.name,
        stats: t("deckBuilder.printingStats", {
          thw: formatCount(face.thw),
          atk: formatCount(face.atk),
          def: formatCount(face.def),
          hp: formatCount(choice.card.hp),
          hand: formatCount(face.handSize),
        }),
        traits: traitsOf(face.traits) + alterEgoTraitsNote(choice.card, choices[0]!.card),
        cardId: choice.card.id as string,
        picture: env.heroPicture(choice.card, id ?? undefined),
        selected: id === chosen,
        selectedLabel: t("deckBuilder.printingChosen"),
      };
    }),
  };
}
