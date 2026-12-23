/** The pool as the list takes it: every card worded, with the refusals the campaign and the deck rules give. */
import type { AnyCard, Deck } from "@mc/content";
import { artFor, artLanguageNow } from "../../art/art-source.js";
import { localizedLabelOf } from "../../view/card-text.js";
import { costBadgeOf } from "../../view/cost-badge.js";
import { customCardBadgeOf } from "../../view/custom-content.js";
import { cardInspectModel, writtenRulesOf } from "../../view/inspect-model.js";
import { poolRowNote, poolTypeLine, subtitleCutFrom } from "../../view/deck-builder-model.js";
import { poolGridGeometry } from "../../view/deck-pool-grid.js";
import { t } from "../../i18n/translate.js";
import { bringsIndexFor, bringsLineOf } from "../../view/linked-cards.js";
import { campaignRefusesCut } from "../../view/campaign-deck-edit-model.js";
import { cardById } from "./pool-data.js";
import type { PoolCardModel } from "../../components/deck-builder/mc-pool-cell/mc-pool-cell.types.js";
import { PHONE_POOL_COLUMNS, POOL_MAX_COLUMNS } from "../../components/deck-builder/mc-pool-list/McPoolList.js";
import type { PoolListModel } from "../../components/deck-builder/mc-pool-list/mc-pool-list.types.js";
import type { BuilderState } from "./builder-state.js";
import type { ModelEnv } from "./model-env.js";

/** A list row's controls cluster and a grid cell's side padding, as the elements lay them out. */
const ROW_CONTROLS_WIDTH = 146;
/** The rendered px size of an 11px label on desktop (the desktop bump for sizes up to 12). */
const px = (size: number, desktop: boolean): number => (desktop && size <= 12 ? Math.min(13, size + 2) : size);

/** The card's title for a tile and the line below it that carries a subtitle the tile had no room for. */
function titleOf(
  card: AnyCard,
  width: number,
  desktop: boolean,
  size = 11,
): { readonly shown: string; readonly cut: string | null } {
  const full = localizedLabelOf(card, artLanguageNow());
  const subtitle = "subtitle" in card ? card.subtitle : null;
  const fits = full.length * px(size, desktop) * 0.58 <= width;
  const short =
    subtitle && full.endsWith(`(${subtitle})`) ? full.slice(0, full.length - subtitle.length - 2).trim() : full;
  const shown = fits ? full : short;
  return { shown, cut: subtitleCutFrom(card, shown) };
}

/** One card as the pool draws it: its words, its copies in the deck, and what the campaign and the rules refuse. */
function cardModel(
  state: BuilderState,
  env: ModelEnv,
  deck: Deck,
  card: AnyCard,
  width: number,
  grid: boolean,
  titleSize = 11,
): PoolCardModel {
  const cardId = card.id as string;
  const quantity = deck.cards.find((line) => line.cardId === card.id)?.quantity ?? 0;
  const campaignRow = state.campaignRowFor(cardId);
  const lang = artLanguageNow();
  const { shown, cut } = titleOf(card, width, env.desktop, titleSize);
  const outsideAspect = state.outsideAspects.get(cardId) ?? null;
  // A search match of another aspect says so instead of "not allowed in this deck".
  const outsideNote = outsideAspect ? t("deckBuilder.outsideAspect", { aspect: t(`aspect.${outsideAspect}`) }) : null;
  const note = outsideNote ?? (state.campaign ? null : poolRowNote(card, state.identity!, deck.aspects, state.offer()));
  // Card view's caption: why a card is offered, or what the campaign says of it, else its type line.
  const caption = campaignRow?.locked
    ? t("deckBuilder.campaignGrant")
    : campaignRow?.refused
      ? t("deckBuilder.removedFromCampaign")
      : cut && note && !outsideNote
        ? `${cut} · ${note}`
        : (note ?? cut ?? poolTypeLine(card));
  // List view's lines.
  let typeLine = "";
  let rules = "";
  if (!grid) {
    const typeBase = cut ? `${cut} · ${poolTypeLine(card)}` : poolTypeLine(card);
    // A card from an installed custom pack says so in words.
    const customBadge = customCardBadgeOf(cardId);
    const typeWithBadge = customBadge ? `${typeBase} · ${customBadge}` : typeBase;
    // A card that brings linked cards into the game names them (RRG "Linked", p. 27); they are not deck choices.
    const brings = bringsIndexFor(cardById()).get(cardId);
    const typeText = brings ? `${typeWithBadge} · ${bringsLineOf(brings)}` : typeWithBadge;
    // MC27 p. 22's Enhanced side, named on its own in front of "campaign grant".
    const faceLabel = campaignRow?.face ? ` · ${campaignRow.face} (Enhanced)` : "";
    typeLine = campaignRow?.locked
      ? `${typeText} · ${t("deckBuilder.campaignGrant")}${faceLabel}`
      : campaignRow?.refused
        ? `${typeText} · ${t("deckBuilder.removedFromCampaign")}`
        : typeText;
    rules = writtenRulesOf(cardInspectModel(card, campaignRow?.face ? { kind: "flipSide" } : { kind: "front" }));
  }
  const frozen = state.campaignModel?.editingDisabled ?? false;
  const frozenReason = state.campaignModel?.editingDisabledReason ?? undefined;
  // The rule settings (issue #531) only matter where nothing else already disables the button.
  const minusRefused = quantity > 0 ? state.ruleRefusal(deck, card.id, -1) : null;
  const plusRefused = state.ruleRefusal(deck, card.id, 1);
  // A save in flight: the deck being written must not change under it.
  const saving = state.busy;
  const minusOff = saving || !(quantity > 0 && !campaignRefusesCut(campaignRow, frozen) && minusRefused === null);
  const minusReason = frozen ? frozenReason : (campaignRow?.lockedReason ?? minusRefused ?? undefined);
  const plusOff = saving || (campaignRow?.refused ?? false) || frozen || plusRefused !== null || outsideNote !== null;
  const plusReason = frozen ? frozenReason : (campaignRow?.refusedReason ?? plusRefused ?? outsideNote ?? undefined);
  return {
    cardId,
    picture: env.scan(artFor(card, { kind: "front" }), localizedLabelOf(card, lang)),
    title: shown,
    // An X, dash or star cost is stored as 0 with `specialCost`: no disc, rather than a "0" over the printed symbol.
    cost:
      "specialCost" in card && card.specialCost
        ? null
        : "cost" in card && typeof card.cost === "number"
          ? card.cost
          : null,
    costBadge: costBadgeOf(card),
    caption,
    captionStrong: Boolean(note || campaignRow),
    outside: outsideNote !== null,
    typeLine,
    note,
    rules,
    quantity,
    minus: { aria: t("deckBuilder.removeCopy", { name: shown }), disabled: minusOff ? (minusReason ?? true) : null },
    plus: { aria: t("deckBuilder.addCopy", { name: shown }), disabled: plusOff ? (plusReason ?? true) : null },
    face: campaignRow?.face ?? null,
  };
}

/** The list's own width as the layout gives it: what titles are fitted to (the cells' columns follow the real box). */
export function poolListModel(
  state: BuilderState,
  env: ModelEnv,
  deck: Deck,
  pool: readonly AnyCard[],
  listWidth: number,
): PoolListModel {
  const grid = state.poolView === "grid";
  // A phone's Card view is two larger columns (name and type line legible, steppers a proper tap size), not as many
  // small ones as fit.
  const phone = env.layout === "phone";
  const cardScale = env.cardScale;
  const geometry = grid
    ? poolGridGeometry(listWidth, pool.length, false, cardScale, phone ? PHONE_POOL_COLUMNS : POOL_MAX_COLUMNS)
    : null;
  const width = geometry
    ? geometry.cellWidth - 8 - 12
    : listWidth - 8 - ROW_CONTROLS_WIDTH - 16 - env.rows.cardThumbWidth;
  const searched = state.filterText.trim();
  return {
    view: state.poolView,
    count: pool.length,
    cardAt: (index) => cardModel(state, env, deck, pool[index]!, width, grid, phone ? 14 : 11),
    cardScale,
    rowHeight: env.rows.cardRowHeight,
    thumbWidth: env.rows.cardThumbWidth,
    desktop: false,
    phone: phone && grid,
    empty:
      pool.length > 0
        ? null
        : state.poolSearch?.pending || state.listLoading
          ? t("pause.searching")
          : searched
            ? t("deckBuilder.noMatchSearch", { text: searched })
            : t("deckBuilder.noMatch"),
  };
}
