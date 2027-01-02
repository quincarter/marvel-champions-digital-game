/** The deck's own side as the elements take it: aspects, name, verdict, rewards, charts, the list, and the buttons. */
import { DECK_MIN_CARDS, type DeckProblem } from "@mc/engine";
import { loadActionModel } from "./model-load.js";
import type { Deck } from "@mc/content";
import { artLanguageNow } from "../../art/art-source.js";
import { cssOf } from "../../ui/theme.js";
import { aspectStampOf } from "../../view/aspect-stamp.js";
import { aspectTipContentOf } from "../../view/aspect-tip-model.js";
import { SELECTABLE_ASPECTS, aspectCountFor, resetToPrecon } from "../../view/deck-builder-model.js";
import {
  campaignDeckSizeLabel,
  campaignDeckSizeSplit,
  campaignRefusesCut,
} from "../../view/campaign-deck-edit-model.js";
import {
  costCurveBars,
  deckCountText,
  deckListGroupsOf,
  deckListSortLabel,
  deckStatsOf,
  type DeckListEntry,
} from "../../view/deck-stats.js";
import { deckCopiesOf, drawOdds, oddsGroupsOf, oddsRowsOf, percentText } from "../../view/deck-odds.js";
import { currentStarterDecks } from "../../content/pool.js";
import { cardDisplayName } from "../../view/hero-names.js";
import { switchedOffRuleCards } from "../../packs/game-packs.js";
import { t } from "../../i18n/translate.js";
import { lineageOf, settleLineage } from "../../view/deck-lineage.js";
import { keepRecordWords } from "../../view/keep-record-words.js";
import type { KeepRecordModel } from "../../components/deck-builder/mc-keep-record/mc-keep-record.types.js";
import type { AspectPickerModel } from "../../components/deck-builder/mc-aspect-picker/mc-aspect-picker.types.js";
import type { BuilderActionsModel } from "../../components/deck-builder/mc-builder-actions/mc-builder-actions.types.js";
import type { SaveBarModel } from "../../components/deck-builder/mc-builder-save-bar/mc-builder-save-bar.types.js";
import type { BuilderTabsModel } from "../../components/deck-builder/mc-builder-tabs/mc-builder-tabs.types.js";
import type { DeckChartsModel } from "../../components/deck-builder/mc-deck-charts/mc-deck-charts.types.js";
import type { DeckLineModel } from "../../components/deck-builder/mc-deck-line/mc-deck-line.types.js";
import type { DeckListModel } from "../../components/deck-builder/mc-deck-list/mc-deck-list.types.js";
import type { DeckNameModel } from "../../components/deck-builder/mc-deck-name/mc-deck-name.types.js";
import type { LegalityModel } from "../../components/deck-builder/mc-legality-lines/mc-legality-lines.types.js";
import type { OddsModel } from "../../components/deck-builder/mc-odds-panel/mc-odds-panel.types.js";
import type { RewardsModel } from "../../components/deck-builder/mc-rewards-strip/mc-rewards-strip.types.js";
import { DECK_BUILDER_TABS } from "../../view/deck-builder-tabs.js";
import type { BuilderState } from "./builder-state.js";
import { cardById } from "./pool-data.js";
import { allyNeedEnvNow } from "./ally-need-env.js";
import { allyNeedMark, deckAllyNeedLines } from "../../view/ally-need-words.js";

/** The deck's stats before the worker has answered: nothing is counted. */
const NO_STATS = deckStatsOf({ cards: [] }, []);
import type { ModelEnv } from "./model-env.js";

export function aspectsModel(state: BuilderState, deck: Deck): AspectPickerModel {
  const frozen = state.campaignModel?.editingDisabled ?? false;
  const lang = artLanguageNow();
  return {
    label: t("deckBuilder.aspectLabel", { count: aspectCountFor(state.identity!) }),
    chips: SELECTABLE_ASPECTS.map((aspect) => {
      const stamp = aspectStampOf(aspect, lang);
      return {
        aspect,
        label: stamp.label,
        fill: cssOf(stamp.fill),
        ink: cssOf(stamp.ink),
        selected: deck.aspects.includes(aspect),
        disabled: frozen ? (state.campaignModel?.editingDisabledReason ?? "") : null,
        infoLabel: aspectTipContentOf(aspect) ? t("seats.aspectInfo", { aspect: stamp.label }) : null,
        infoOpen: state.aspectTipOpen === aspect,
      };
    }),
  };
}

export const nameModel = (deck: Deck): DeckNameModel => ({
  label: t("deckBuilder.deckName"),
  text: deck.name,
  placeholder: t("deckBuilder.deckName"),
  clearLabel: t("deckBuilder.clearSearch"),
});

/** The engine's own verdict in words (or a campaign's), the frozen reason, the unsaved note and the last status. */
export function legalityModel(state: BuilderState): LegalityModel {
  const shown = legalityLine(state);
  if (!shown.neutral && !state.campaignChecking && state.verdictPhase() === "fresh" && !state.dealtVerdict()?.pending)
    state.lastVerdictText = shown.text;
  return shown;
}

/**
 * A non-blocking line for a deck that still holds a card a mod's checklist has switched off (issue #1443): the game
 * leaves it out when it starts, so it neither counts against the deck nor stops it from being saved. Empty otherwise.
 */
export function switchedOffNote(state: BuilderState): string {
  const names = heldSwitchedOffNames(state);
  return names.length > 0 ? t("deckBuilder.cardsSwitchedOff", { names: names.join(", ") }) : "";
}

/** The names of the cards the deck holds that a mod's checklist has switched off. */
function heldSwitchedOffNames(state: BuilderState): readonly string[] {
  const deck = state.deck;
  if (!deck) return [];
  const off = switchedOffRuleCards();
  if (off.size === 0) return [];
  const byId = cardById();
  return deck.cards
    .filter((line) => off.has(line.cardId as string))
    .map((line) => {
      const card = byId.get(line.cardId as string);
      return card ? cardDisplayName(card) : (line.cardId as string);
    });
}

/**
 * What the deck check adds for a deck holding switched-off cards: when the deck as it will be dealt (those cards left
 * out) is not legal, a BLOCKING line giving the engine's own problems (the game would refuse it at the start); otherwise
 * the non-blocking note. `blocked` is false while that verdict is still on its way.
 */
function switchedOffLine(state: BuilderState, baseOk: boolean): { readonly text: string; readonly blocked: boolean } {
  const names = heldSwitchedOffNames(state);
  if (names.length === 0) return { text: "", blocked: false };
  const dealt = state.dealtVerdict();
  const verdict = dealt && !dealt.pending ? dealt.validation : null;
  if (baseOk && verdict && !verdict.ok)
    return {
      text: t("deckBuilder.cardsSwitchedOffBlocks", {
        names: names.join(", "),
        list: verdict.problems.map((p) => p.message).join(" "),
      }),
      blocked: true,
    };
  return { text: t("deckBuilder.cardsSwitchedOff", { names: names.join(", ") }), blocked: false };
}

/** One sentence per kind of engine warning, naming its cards (issue #1443 §1); the engine's English message is not shown. */
export function warningLinesOf(state: Pick<BuilderState, "pool">, warnings: readonly DeckProblem[]): readonly string[] {
  const named = (id: string): string => {
    const card = state.pool().find((candidate) => (candidate.id as string) === id);
    return card ? cardDisplayName(card) : id;
  };
  const kinds = [
    ["pack_setting_off", "deckBuilder.warnPackSettingOff"],
    ["pack_card_limited", "deckBuilder.warnPackCardLimited"],
  ] as const;
  return kinds.flatMap(([code, key]) => {
    const ids = [...new Set(warnings.filter((w) => w.code === code).flatMap((w) => w.cardIds.map(String)))];
    return ids.length > 0 ? [t(key, { cards: ids.map(named).join(", ") })] : [];
  });
}

function legalityLine(state: BuilderState): LegalityModel {
  // The engine's verdict and stats come from the pool worker. A verdict that is not for the deck as it stands is "Checking":
  // never shown as legal, and never as illegal either (the deck may just have been fixed).
  const read = state.deckRead;
  const phase = state.campaign ? (state.campaignChecking ? "checking" : "fresh") : state.verdictPhase();
  // A deck holding switched-off cards is judged as it will be dealt too: until that answer lands it is never shown legal.
  const dealtPending = state.dealtVerdict()?.pending ?? false;
  const checking = phase === "checking" || (dealtPending && phase !== "grace");
  // Just after an edit the line stays quiet (the last words, dimmed) rather than flashing "Checking" for a fast answer.
  const neutral = phase === "grace";
  const verdict = state.campaignModel ? state.campaignModel.validation : (read?.value?.validation ?? null);
  // Campaign mode's own count (the Briefing's "N cards + M pinned", MC10 p. 3): granted lines don't count toward deck size.
  const count = state.campaignModel
    ? campaignDeckSizeLabel(campaignDeckSizeSplit(state.campaignModel))
    : deckCountText(read?.value?.stats ?? NO_STATS, artLanguageNow());
  const verdictText = neutral
    ? state.lastVerdictText
    : checking
      ? t("room.picker.checking")
      : !verdict
        ? ""
        : verdict.ok
          ? t("deckBuilder.legal", { count })
          : t(verdict.problems.length === 1 ? "deckBuilder.problemOne" : "deckBuilder.problems", {
              count: verdict.problems.length,
              list: verdict.problems.map((p) => p.message).join(" "),
            });
  const extra = !neutral && !checking && verdict ? switchedOffLine(state, verdict.ok) : { text: "", blocked: false };
  // Not the verdict's own notes: read from the deck as it stands, so they don't wait for the check or blink with it.
  const warnings = [
    ...(state.deck ? deckAllyNeedLines(state.deck, allyNeedEnvNow(state.lifts())) : []),
    ...(!neutral && !checking && verdict?.warnings?.length ? warningLinesOf(state, verdict.warnings) : []),
  ];
  return {
    text: extra.text ? `${verdictText} ${extra.text}` : verdictText,
    ok: phase === "fresh" && !dealtPending && (verdict?.ok ?? false) && !extra.blocked,
    ...(warnings.length > 0 ? { warnings } : {}),
    ...(neutral ? { neutral: true } : {}),
    frozen: state.campaignModel?.editingDisabledReason ?? null,
    dirty:
      !state.status && !state.campaign && state.isDirty()
        ? state.savedDeck
          ? t("deckBuilder.unsaved")
          : t("deckBuilder.notSaved")
        : null,
    status: state.status,
  };
}

/** Campaign mode's rewards (MC45 p. 24): every reward the seat chose, in the deck or not. Null with none. */
export function rewardsModel(state: BuilderState): RewardsModel | null {
  const rewards = state.campaignModel?.rewards ?? [];
  if (rewards.length === 0) return null;
  const frozen = state.campaignModel?.editingDisabled ?? false;
  return {
    label: t("deckBuilder.rewardsLabel"),
    rewards: rewards.map((reward) => {
      const card = state.pool().find((candidate) => candidate.id === reward.cardId);
      return {
        cardId: reward.cardId as string,
        name: card ? cardDisplayName(card) : (reward.cardId as string),
        status: reward.status,
        included: reward.included,
        toggleLabel: reward.toggleLabel,
        disabled: frozen ? (state.campaignModel?.editingDisabledReason ?? true) : state.busy ? true : null,
      };
    }),
  };
}

/** The narrow tab row's words: Pool, Deck with its live count, and From your games. */
export function tabsModel(state: BuilderState, env: ModelEnv): BuilderTabsModel {
  const counted = state.campaignModel
    ? campaignDeckSizeSplit(state.campaignModel).counted
    : (state.deckRead?.value?.stats ?? NO_STATS).countedCards;
  const label = (tab: (typeof DECK_BUILDER_TABS)[number]): string =>
    tab === "pool"
      ? t("deckBuilder.tabPool")
      : tab === "games"
        ? t("deckBuilder.tabGames")
        : counted < DECK_MIN_CARDS
          ? t("deckBuilder.tabDeckOf", { count: counted, min: DECK_MIN_CARDS })
          : t("deckBuilder.tabDeck", { count: counted });
  return {
    prefix: "tab:",
    selected: state.tab,
    tabs: DECK_BUILDER_TABS.map((id) => ({ id, label: label(id) })),
    glyph: env.glyph("tabs", ["zonePrevious", "zoneNext"], "paper", 14),
  };
}

export function railModel(state: BuilderState, env: ModelEnv): BuilderTabsModel {
  return {
    prefix: "rail:",
    selected: state.railTab,
    tabs: [
      { id: "deck", label: t("deckBuilder.railDeck") },
      { id: "games", label: t("deckBuilder.railGames") },
    ],
    glyph: env.glyph("rail", ["zonePrevious", "zoneNext"], "ink", 14),
  };
}

/** The draw odds (issue #531, `view/deck-odds.ts`). */
export function oddsModel(state: BuilderState, deck: Deck): OddsModel {
  const copies = deckCopiesOf(deck, (id) => cardById().get(id));
  const groups = oddsGroupsOf(copies);
  const none = { group: "", draws: "", canFewer: false, canMore: false, line: "", atLeast: "" };
  if (groups.length === 0) return { ...none, empty: t("deckBuilder.oddsEmpty") };
  const group =
    groups[
      Math.max(
        0,
        groups.findIndex((g) => g.id === state.oddsGroup),
      )
    ]!;
  const hand = state.identity?.alterEgo.handSize ?? 6;
  const draws = Math.min(state.oddsDraws ?? hand, copies.length);
  const { rows, atLeastOne } = oddsRowsOf(drawOdds(copies.length, group.count, draws));
  return {
    empty: null,
    group: `${group.label} · ${group.count}`,
    draws:
      draws === hand ? t("deckBuilder.oddsDrawOpening", { count: draws }) : t("deckBuilder.oddsDraw", { count: draws }),
    canFewer: draws > 1,
    canMore: draws < copies.length,
    line: rows.map((row) => `${row.label}: ${percentText(row.p)}`).join("   "),
    atLeast: t("deckBuilder.oddsAtLeast", { p: percentText(atLeastOne) }),
  };
}

/** The cost curve: a bar per cost (the last "N+"), blue (spent colour for the last). */
export function chartsModel(state: BuilderState, deck: Deck): DeckChartsModel {
  const bars = costCurveBars(state.deckRead?.value?.stats ?? NO_STATS);
  return {
    curveLabel: t("deckBuilder.costCurveLabel"),
    curveTab: t("deckBuilder.chartCurve"),
    oddsLabel: t("deckBuilder.oddsLabel"),
    oddsTab: t("deckBuilder.chartOdds"),
    bars: bars.map((bar, index) => ({
      label: bar.label,
      count: bar.count,
      highlight: false,
      tint: index === bars.length - 1 ? "var(--mc-fill-spent)" : "var(--mc-fill-cost)",
    })),
    odds: oddsModel(state, deck),
  };
}

/** "Your deck": every line (none folded into "+ N more"), each with its own "-" while the deck can be edited. */
export function deckListModel(state: BuilderState, deck: Deck, reviewInBar: boolean): DeckListModel {
  const frozen = state.campaignModel?.editingDisabled ?? false;
  const needEnv = allyNeedEnvNow(state.lifts());
  const needOf = (entry: DeckListEntry): string | null => {
    const card = needEnv.cardsById.get(entry.cardId as string);
    return card ? allyNeedMark(card, deck, needEnv) : null;
  };
  const noteOf = (entry: DeckListEntry): string | null => {
    if (!state.campaign) return null;
    const row = state.campaignRowFor(entry.cardId as string);
    const faceNote = row?.face ? `On its ${row.face} (Enhanced) side. ` : "";
    const reason = row?.lockedReason ?? row?.refusedReason ?? row?.rewardNote ?? null;
    return faceNote ? `${faceNote}${reason ?? ""}`.trim() : reason;
  };
  const line = (entry: DeckListEntry): DeckLineModel => {
    const cardId = entry.cardId as string;
    const row = state.campaignRowFor(cardId);
    const refused = state.ruleRefusal(deck, entry.cardId, -1);
    const off = campaignRefusesCut(row, frozen) || refused !== null;
    return {
      cardId,
      name: entry.name,
      quantity: entry.quantity,
      note: noteOf(entry),
      need: needOf(entry),
      minus: {
        aria: t("deckBuilder.removeCopy", { name: entry.name }),
        disabled: off
          ? frozen
            ? (state.campaignModel?.editingDisabledReason ?? true)
            : (row?.lockedReason ?? refused ?? true)
          : null,
      },
      // A campaign-granted line is otherwise a dead end for "what does this card do": a press opens Inspect on its face.
      openOnTap: state.campaign !== null && (row?.locked ?? false),
      face: row?.face ?? null,
    };
  };
  return {
    label: t("deckBuilder.yourDeck"),
    sortLabel: deckListSortLabel(state.deckSort, artLanguageNow()),
    reviewLabel: reviewInBar ? null : t("deckBuilder.review"),
    reviewDisabled: state.busy,
    groups: deckListGroupsOf(deck, state.pool(), state.deckSort, true, artLanguageNow())
      .filter((group) => group.entries.length > 0)
      .map((group) => ({ id: group.key, label: `${group.label} · ${group.count}`, lines: group.entries.map(line) })),
  };
}

/** "Keep the record" on a copy, as Save would answer it now; null with no games to carry on (#1827). */
export function keepRecordModel(state: BuilderState, deck: Deck): KeepRecordModel | null {
  const facts = state.recordFacts;
  if (state.campaign || !facts || facts.carried === 0 || !lineageOf(deck)) return null;
  return {
    ...keepRecordWords(deck, facts.carried, facts.parentName),
    keep: lineageOf(settleLineage(deck, facts.started))?.keep ?? false,
  };
}

/** Precon / Clear / Delete and the campaign's optional freeze. A campaign's deck has neither Precon nor Clear (MC10 p. 3). */
export function actionsModel(state: BuilderState, deck: Deck): BuilderActionsModel {
  const campaign = state.campaign;
  const canDelete = !campaign && state.savedDeck !== null;
  const precon = !campaign ? resetToPrecon(deck, state.identity!, currentStarterDecks()) : null;
  return {
    load: loadActionModel(state),
    precon: campaign
      ? null
      : {
          label: canDelete ? t("deckBuilder.preconShort") : t("deckBuilder.precon"),
          disabled: precon === null ? t("deckBuilder.noPrecon") : null,
        },
    clear: campaign ? null : { label: t("deckBuilder.clear"), disabled: null },
    delete: canDelete
      ? {
          label: state.deleteArmed ? t("deckBuilder.confirmDelete") : t("deckBuilder.delete"),
          armed: state.deleteArmed,
          disabled: state.busy ? true : null,
        }
      : null,
    freeze: campaign?.optionalFreeze?.eligible ? { label: t("deckBuilder.freeze"), disabled: null } : null,
  };
}

export function saveModel(state: BuilderState, reviewInBar: boolean): SaveBarModel {
  const frozen = state.campaignModel?.editingDisabled ?? false;
  return {
    save: {
      label: state.busy
        ? t("deckBuilder.saving")
        : state.campaign
          ? t("deckBuilder.saveChanges")
          : state.isDirty()
            ? t("deckBuilder.saveDeck")
            : t("deckBuilder.saved"),
      disabled: frozen
        ? (state.campaignModel?.editingDisabledReason ?? true)
        : state.busy || state.campaignChecking || (!state.campaign && state.verdictPhase() !== "fresh")
          ? true
          : null,
    },
    review: reviewInBar ? { label: t("deckBuilder.review"), disabled: state.busy ? true : null } : null,
  };
}
