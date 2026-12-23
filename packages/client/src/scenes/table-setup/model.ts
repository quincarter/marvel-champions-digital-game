/**
 * What Set up the table shows, worked out from the draft once per draw (the engine's own preview, the setup options, the
 * modular picker): the composers (`wide.ts`, `compact.ts`) only lay this out and never decide anything.
 */
import type { Deck, Scenario } from "@mc/content";
import {
  buildScenarioWithLoadedPacks,
  POOL_ENCOUNTER_SETS,
  POOL_VERSION,
  currentCardsById,
  currentDeps,
  currentEncounterSets,
  currentPool,
  currentScenarios,
} from "../../content/pool.js";
import { appSession } from "../../session.js";
import { tableRulesOf } from "../../settings.js";
import { installedSetupHouseRules, playersAsDealt, switchedOffCardsHeldBy } from "../../packs/game-packs.js";
import { cardDisplayName } from "../../view/hero-names.js";
import { illegalDecksOf, tableRulesOn } from "@mc/engine";
import { progressionScope } from "../../progression/progression-scope.js";
import type { ModularScope } from "../../view/modular-candidates.js";
import { houseModularAllowed } from "../../view/house-modular-sets.js";
import type { DeckOption } from "../../view/deck-list-model.js";
import { seatableDeckOptionsOf } from "../../view/seatable-decks.js";
import { corePlayerForSeat } from "../../view/deck-seat.js";
import { roomSetupActive } from "../../view/room-table-setup.js";
import { seatContext } from "../../view/seat-context.js";
import { seatedNemesisSetIdsAmong } from "../../view/nemesis-modular-sets.js";
import { blindRevealOf } from "../../view/civil-war-blind.js";
import { civilWarTableSummaryOf, type CivilWarTableSummary } from "../../view/civil-war-table-summary.js";
import {
  effectiveModularSetIds,
  houseSetCount,
  modularDealBlockOf,
  modularSetOptionsFor,
  pickedSetCount,
  requiredEncounterSetsFor,
  type ModularSetOption,
  type RequiredEncounterSet,
} from "../../view/modular-sets.js";
import { modularHeaderRightLabel } from "../../view/modular-summary.js";
import { offersRandomModularSets } from "../../view/modular-random.js";
import { modularComboSetIdsOf } from "../../view/modular-combos.js";
import { savedModularCombos } from "../../platform/modular-combos.js";
import type { ModularCombosInput } from "../../components/table-setup/mc-setup-modulars/mc-setup-modulars.types.js";
import { scenarioDetailOf } from "../../view/scenario-detail.js";
import {
  hasSetAsideModularChoice,
  hoodModularSetOptionsFor,
  type HoodModularSetOption,
} from "../../view/hood-modular-sets.js";
import { hasTowerDefenseSetupDamageOption, toSessionConfig, type SetupDraft } from "../../view/setup-draft.js";
import {
  scenarioOfDraft,
  setupOptionRowsOf,
  splitOptionRows,
  withHiddenSafeSetAside,
  type SetupOptionRow,
} from "../../view/setup-options.js";
import {
  blindWhatsInThereRows,
  compositionRowsOf,
  difficultyCardsFor,
  gameSummaryRowsOf,
  nemesisStandbyOf,
  tableSetupPreviewOf,
  whatsInThereRowsOf,
  type CompositionRow,
  type DifficultyCard,
  type GameSummaryRow,
  type NemesisStandby,
  type TableSetupPreview,
} from "../../view/table-setup-preview.js";
import { t } from "../../i18n/translate.js";
import { localizeModel } from "./text/localize-model.js";
import type { SeatCell } from "../../components/table-setup/mc-setup-seating/mc-setup-seating.types.js";

/** Every encounter set's printed name, for the Standard and Expert chips. */
const POOL_SET_NAMES: ReadonlyMap<string, string> = new Map(
  POOL_ENCOUNTER_SETS.map((set) => [set.id as string, set.name]),
);

export interface TableModel {
  readonly draft: SetupDraft;
  readonly scenario: Scenario;
  readonly villainName: string;
  readonly players: readonly ReturnType<typeof corePlayerForSeat>[];
  readonly deckOptions: readonly DeckOption[];
  readonly cw: CivilWarTableSummary | null;
  readonly requiredSets: readonly RequiredEncounterSet[];
  readonly modularOptions: readonly ModularSetOption[];
  /** Why "Deal it out" waits (the modular picks, a builder refusal), or null when it can deal. */
  readonly dealBlocked: string | null;
  readonly allOptionRows: readonly SetupOptionRow[];
  readonly setChoices: readonly SetupOptionRow[];
  readonly optionRows: readonly SetupOptionRow[];
  readonly towerDefense: boolean;
  readonly hoodOptions: readonly HoodModularSetOption[];
  readonly compositionRows: readonly CompositionRow[];
  readonly whatsInThereRows: readonly CompositionRow[];
  readonly nemesis: NemesisStandby | null;
  readonly summaryRows: readonly GameSummaryRow[];
  readonly encounterDeckSize: number;
  readonly preview: TableSetupPreview | null;
  readonly difficultyCards: readonly DifficultyCard[];
  readonly modularRight: string;
  readonly pickedCount: number;
  readonly randomSets: boolean;
  /** "Random (thematic)" beside Random (#1559): its setting is on. */
  readonly thematicRandom: boolean;
  /** The saved combinations' Save and Load (#1383); null where the picker is not shown. */
  readonly combos: ModularCombosInput | null;
  readonly seats: readonly SeatCell[];
}

export const scenarioOf = (draft: SetupDraft): Scenario =>
  scenarioOfDraft(
    draft,
    currentScenarios().find((s) => (s.id as string) === draft.scenarioId)!,
  );

export const deckOptionsOf = (saved: readonly Deck[]): readonly DeckOption[] =>
  seatableDeckOptionsOf(saved, currentPool(), POOL_VERSION, currentDeps());

function seatCellsOf(draft: SetupDraft, options: readonly DeckOption[]): readonly SeatCell[] {
  return draft.seats.map((deckId, index) => {
    const option = options.find((o) => (o.deck.id as string) === deckId);
    const first = draft.firstPlayerIndex === index || (draft.firstPlayerIndex === null && index === 0);
    return {
      index,
      name: option?.identityName ?? "?",
      meta: first ? t("tableSetup.firstPlayer") : t("tableSetup.seatN", { n: index + 1 }),
      chipLabel: index === 0 ? t("tableSetup.you") : t("tableSetup.seatShort", { n: index + 1 }),
      identityCardId: option?.deck.identityCardId as string | undefined,
      ...(option?.deck.identityPrinting !== undefined ? { identityPrinting: option.deck.identityPrinting } : {}),
      selected: first,
    };
  });
}

function buildModel(
  draft: SetupDraft,
  saved: readonly Deck[],
  options: readonly DeckOption[] | undefined,
  scope: ModularScope,
): TableModel {
  const settings = appSession().settings;
  const scenario = scenarioOf(draft);
  const deckOptions = options ?? deckOptionsOf(saved);
  // Room mode (#880): the heroes are not known yet, so the preview is dealt with stand-in precon heroes, one per seat.
  const players = roomSetupActive()
    ? deckOptions
        .filter((o) => o.seatable && o.deck.source.kind === "precon")
        .slice(0, draft.seats.length)
        .map((option) => corePlayerForSeat(option))
    : draft.seats
        .map((deckId) => deckOptions.find((o) => (o.deck.id as string) === deckId))
        .filter((o): o is DeckOption => o !== undefined)
        .map((option) => corePlayerForSeat(option, draft.deckSwaps));
  const cards = currentCardsById();
  // A Civil War build: the read-only summary stands in for the picker.
  const cw = civilWarTableSummaryOf(draft, {
    cards,
    scenarios: currentScenarios(),
    encounterSets: POOL_ENCOUNTER_SETS,
  });
  const requiredSets = cw ? [] : requiredEncounterSetsFor(scenario, cards);
  const modularOptions = cw
    ? []
    : modularSetOptionsFor(draft, scenario, cards, {
        scope: scope,
        allowMore: settings.allowExtraModularSets,
      });
  let dealBlocked = cw ? null : modularDealBlockOf(draft, scenario);
  // A seated hero's own nemesis set taken as a modular set (#1559): the flow takes it back out, so this only says why
  // Deal waits in the meantime, in the player's language, rather than the builder's refusal.
  const seatedNemesis = roomSetupActive()
    ? []
    : seatedNemesisSetIdsAmong(
        effectiveModularSetIds(draft, scenario),
        seatCellsOf(draft, deckOptions).flatMap((seat) => (seat.identityCardId ? [seat.identityCardId] : [])),
      );
  if (dealBlocked === null && seatedNemesis.length > 0)
    dealBlocked = t("tableSetup.nemesisAtTable", {
      sets: seatedNemesis.map((id) => POOL_SET_NAMES.get(id) ?? id).join(", "),
    });
  const allOptionRows = setupOptionRowsOf(draft, POOL_SET_NAMES, undefined, installedSetupHouseRules(), scope);
  const { setChoices, cards: optionRows } = splitOptionRows(allOptionRows);
  const hoodOptions = hasSetAsideModularChoice(scenario) ? hoodModularSetOptionsFor(draft, scenario, cards) : [];

  let compositionRows: readonly CompositionRow[] = [];
  let whatsInThereRows: readonly CompositionRow[] = [];
  let nemesis: NemesisStandby | null = null;
  let summaryRows: readonly GameSummaryRow[] = [];
  let encounterDeckSize = 0;
  let preview: TableSetupPreview | null = null;
  let startStage: number | undefined;
  if (players.length > 0 && dealBlocked === null) {
    // The cards the player's mod checklists switch off are out of every deck as the game deals it (#1443), and each seat
    // carries the player's deck builder lifts, as `withLoadedPacks` stamps them, so a lifted deck is judged as the game will.
    const dealt = playersAsDealt(players);
    const held = [...new Set(players.flatMap((seat) => switchedOffCardsHeldBy(seat)))];
    // A room plays by its own house rules, set in its lobby, not by this device's settings.
    const tableRules = roomSetupActive()
      ? tableRulesOn(seatContext()?.room.settings?.tableRules)
      : tableRulesOf(settings);
    const options = toSessionConfig(
      withHiddenSafeSetAside(draft, scope),
      dealt,
      currentScenarios().find((s) => s.id === scenario.id),
      tableRules,
    );
    // A builder refusal (a stale save, a house set the scenario cannot take) is shown on the screen, which keeps Deal off.
    let config: ReturnType<typeof buildScenarioWithLoadedPacks> | null = null;
    try {
      config = buildScenarioWithLoadedPacks(draft.scenarioId, options);
    } catch (error) {
      dealBlocked = error instanceof Error ? error.message : String(error);
    }
    // A deck the left-out cards would leave illegal is refused at Deal: say so here, naming them, before the press.
    if (config && held.length > 0) {
      // The seats' own pack cards are in the game's pool (`withLoadedPacks` carries the packs the seats use) but not in a
      // preview built for a base scenario, so the deck is judged over the loaded pool, the preview's own cards on top.
      const pool = Object.fromEntries([...cards, ...config.cards.map((card) => [card.id as string, card] as const)]);
      const refused = illegalDecksOf(config, pool);
      if (refused.length > 0) {
        dealBlocked = t("tableSetup.switchedOffBlocks", {
          names: held.map((id) => (cards.get(id) ? cardDisplayName(cards.get(id)!) : id)).join(", "),
          list: refused[0]!.problems.map((problem) => problem.message).join(" "),
        });
        config = null;
      }
    }
    if (config) {
      startStage = config.villainStartStageIndex;
      preview = tableSetupPreviewOf(
        config,
        scenario,
        draft.difficulty,
        cards,
        currentEncounterSets(),
        undefined,
        blindRevealOf(options, null),
        options.modes?.skirmish?.villainVersion,
        scenario.setupVariants?.find((variant) => variant.id === draft.setupVariantId)?.villainStages,
      );
      compositionRows = compositionRowsOf(preview.encounterDeck);
      whatsInThereRows = whatsInThereRowsOf(preview.encounterDeck);
      if (options.blind) whatsInThereRows = blindWhatsInThereRows(whatsInThereRows);
      // Which nemesis sets come in depends on the heroes, which a room's players choose later.
      nemesis = roomSetupActive() ? null : nemesisStandbyOf(preview.encounterDeck);
      summaryRows = gameSummaryRowsOf(preview, tableRules);
      encounterDeckSize = preview.encounterDeckSize;
    }
  }
  return {
    draft,
    scenario,
    villainName: scenarioDetailOf(scenario, cards, currentEncounterSets()).displayName,
    players,
    deckOptions,
    cw,
    requiredSets,
    modularOptions,
    dealBlocked,
    allOptionRows,
    setChoices,
    optionRows,
    towerDefense: hasTowerDefenseSetupDamageOption(scenario),
    hoodOptions,
    compositionRows,
    whatsInThereRows,
    nemesis,
    summaryRows,
    encounterDeckSize,
    preview,
    // The cards say where the game begins: Apocalypse's easier start moves the standard card's stage to I.
    difficultyCards: difficultyCardsFor(
      scenario,
      draft.difficulty === "standard" && draft.easierStart ? startStage : undefined,
    ),
    modularRight: cw
      ? cw.build
      : modularHeaderRightLabel(
          scenario,
          requiredSets.length,
          draft.seats.length,
          pickedSetCount(modularOptions),
          settings.allowExtraModularSets && houseModularAllowed(scenario) ? houseSetCount(modularOptions) : null,
        ),
    // Extra sets (house rule or Longshot-style) are not the scenario's modular sets, so the footer's count leaves them out.
    pickedCount: cw ? cw.setCount : pickedSetCount(modularOptions),
    randomSets: !cw && offersRandomModularSets(scenario, draft.seats.length),
    thematicRandom: settings.thematicRandomModular,
    combos:
      // Offered wherever the picker shows a set or an extra set (Longshot) to choose, even at a count of zero, and for
      // The Hood's own sets.
      cw || (!modularOptions.some((o) => o.kind !== "random") && hoodOptions.length === 0)
        ? null
        : {
            canSave: modularComboSetIdsOf(draft, scenario, settings.allowExtraModularSets).length > 0,
            saved: savedModularCombos().length,
          },
    seats: seatCellsOf(draft, deckOptions),
  };
}

/**
 * The view model for the draft, with its words in the app language. `options` are the seat options as judged so far (the
 * routed page asks the pool worker for them, `view/seatable-statuses.ts`); without them every deck is judged here.
 */
export const tableModelOf = (
  draft: SetupDraft,
  saved: readonly Deck[],
  options?: readonly DeckOption[],
  scope: ModularScope = progressionScope(),
): TableModel => localizeModel(buildModel(draft, saved, options, scope));
