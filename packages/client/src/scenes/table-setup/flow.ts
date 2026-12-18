/**
 * What Set up the table does: the page's `mc-setup` events as changes to the draft (`changes.ts`), the page input each draw
 * builds from the view model, Back, the seed field, the set sheets, Inspect, and "Deal it out". Overlays open and the
 * screen leaves through the page's `ScreenHost`, bound to its visit, so a press, a deal or a load finishing after the player
 * left goes nowhere.
 */
import { defaultFaceFor } from "../../art/art-source.js";
import type { PackLeases } from "../../art/pack-art.js";
import type { SetupEventDetail, SetupMode } from "../../components/table-setup/shared/setup-events.types.js";
import { currentCardsById } from "../../content/pool.js";
import type { ControlGlyphs } from "../../dom/control-glyphs.js";
import { t } from "../../i18n/translate.js";
import type { ScreenHost } from "../../services/screen-host.js";
import { appSession } from "../../session.js";
import type { TableSetupStore } from "../../shared/stores/table-setup.store.js";
import { houseModularSetIdsOf, withHouseModularSetIds } from "../../view/house-modular-sets.js";
import { leaveRoomSetup, roomSetupActive } from "../../view/room-table-setup.js";
import type { SeatableStatuses } from "../../view/seatable-statuses.js";
import { parseSeed } from "../../view/seed.js";
import {
  comboSetNameOf,
  defaultModularComboName,
  loadModularCombo,
  modularComboSetIdsOf,
  type NemesisComboContext,
} from "../../view/modular-combos.js";
import { saveModularCombo, savedModularCombos } from "../../platform/modular-combos.js";
import {
  currentHiddenModularSets,
  hiddenModularSetsAt,
  type HiddenModularSets,
} from "../../packs/hidden-modular-sets.js";
import { loadedPacks } from "../../packs/pack-registry.js";
import { withoutHiddenModularSets } from "../../view/modular-sets.js";
import { randomDrawOptionsOf, withoutNemesisModularSets } from "../../view/modular-random.js";
import { progressionScope } from "../../progression/progression-scope.js";
import type { ModularCombosData } from "../modular-combos.js";
import { reportRoomSetup } from "../room-setup-report.js";
import { comboLoadNotice } from "./combo-notice.js";
import { setSeed } from "../../view/setup-draft.js";
import type { ModularScope } from "../../view/modular-candidates.js";
import { withHiddenSafeSetAside } from "../../view/setup-options.js";
import type { TableSetupPageInput } from "../../views/table-setup/mc-table-setup-page/mc-table-setup-page.types.js";
import type { CivilWarBuilderData } from "../civil-war-builder.js";
import type { InspectData } from "../inspect.js";
import { SCENES } from "../keys.js";
import type { SeatsData } from "../seats.js";
import { openScenarioCards } from "../scenario-cards-sheet.js";
import { applySetupEvent, type ChangeHost } from "./changes.js";
import { dealIt } from "./deal.js";
import { scenarioOf, tableModelOf } from "./model.js";
import { pageInputOf } from "./page-input.js";
import { openSetCards, openSetsSheet, type OpenOverlay } from "./set-sheets.js";

/** From this width the page is the wide layout (the ink sidebar beside the body); below it, the phone's single page. */
export const WIDE_FROM = 900;

export interface TableFlowDeps {
  readonly host: ScreenHost;
  /** The visit's signal, which cancels a deal still queued behind another open when the visit ends. */
  readonly signal: AbortSignal;
  readonly store: TableSetupStore;
  readonly leases: PackLeases;
  readonly glyphs: ControlGlyphs;
  /** The seat options as the pool worker has judged them (the seated decks at once); null judges every deck here. */
  readonly statuses: SeatableStatuses | null;
  /** Opens an overlay over the screen, above everything else drawn. */
  readonly open: OpenOverlay;
}

export class TableSetupFlow {
  readonly #deps: TableFlowDeps;
  readonly changes: ChangeHost;
  readonly #hidden: HiddenModularSets;

  constructor(deps: TableFlowDeps) {
    this.#deps = deps;
    const st = deps.store.st;
    // A pack setting turned on since the picks were made hides its sets: they leave the picks like an uninstalled pack's.
    // Read once for this visit, so the setting is not re-read on every redraw; a game dealt keeps what was picked.
    this.#hidden = currentHiddenModularSets();
    const dropped = withoutHiddenModularSets(
      st.draft,
      hiddenModularSetsAt(this.#hidden, scenarioOf(st.draft), loadedPacks()),
    );
    if (dropped !== st.draft) {
      st.draft = dropped;
      // The lobby of a hosted room shows the table step the host is on (set-aside has no report of its own).
      reportRoomSetup("table", dropped.scenarioId as string);
    }
    // In room mode a deal keeps the draft (`keepRoomDraft`) with the drawn set-aside in it, so the room's game uses it.
    this.changes = {
      draft: () => st.draft,
      setDraft: (draft) => (st.draft = draft),
      scenario: () => scenarioOf(st.draft),
      scope: () => this.#scope(),
      allowMoreModular: () => appSession().settings.allowExtraModularSets,
      randomOptions: () => randomDrawOptionsOf(appSession().settings, this.#seatedIdentityIds(), roomSetupActive()),
      redraw: () => this.#changed(),
      openGroups: () => st.openGroups,
      rerolled: (seed) => {
        st.seedText = String(seed);
        st.status = "";
      },
      toggleWatch: () => {
        st.watchable = !st.watchable;
        this.#changed();
      },
      openSetCards: (setId) => openSetCards(deps.open, st.model, setId),
      openSetsSheet: () => openSetsSheet(deps.open, st.model),
      openVillainCards: () => openScenarioCards(deps.open, scenarioOf(st.draft), { from: SCENES.setup }),
      saveCombo: () => this.#saveCombo(),
      loadCombo: () => this.#loadCombo(),
      clearComboNotice: () => (st.comboNotice = ""),
      editScenario: () => {
        if (st.leaving) return;
        st.leaving = true;
        deps.host.leave(SCENES.civilWarBuilder, { draft: st.draft, step: 5 } satisfies CivilWarBuilderData);
      },
      deal: () => void this.deal(),
      back: () => this.back(),
      seedInput: (value) => this.#seedInput(value),
      seedFocus: (focused) => (st.seedFocused = focused),
    };
  }

  #scope(): ModularScope {
    return { ...progressionScope(), hiddenSets: this.#hidden };
  }

  /** The heroes at the table, by identity card id, as the last page input saw them. */
  #seatedIdentityIds(): string[] {
    return (this.#deps.store.st.model?.seats ?? []).flatMap((seat) =>
      seat.identityCardId ? [seat.identityCardId] : [],
    );
  }

  #changed(): void {
    this.#deps.store.changed();
  }

  /** A section's `mc-setup` press. Leaving already: it does nothing. */
  heard(detail: SetupEventDetail): void {
    if (!this.#deps.store.st.leaving) applySetupEvent(this.changes, detail);
  }

  /** The set sheet's "Add this set" / "Remove this set": the same toggle a tap on the tile makes. */
  setCardsAction(setId: string): void {
    this.heard({ type: "modular-toggle", id: setId });
  }

  back(): void {
    const st = this.#deps.store.st;
    if (st.starting || st.leaving) return;
    st.leaving = true;
    // Room mode (#880): there is no hero step (players bring their own decks), so Back returns to the lobby.
    if (roomSetupActive()) {
      leaveRoomSetup();
      this.#deps.host.leave(SCENES.roomLobby);
      return;
    }
    this.#deps.host.leave(SCENES.seats, { draft: st.draft } satisfies SeatsData);
  }

  /** A set's name as the picker shows it now (in the app language), or null when this scenario does not list it. */
  #setNameOf(setId: string): string | null {
    const m = this.#deps.store.st.model;
    return (
      m?.modularOptions.find((o) => o.id === setId)?.name ??
      m?.hoodOptions.find((o) => o.id === setId)?.name ??
      m?.requiredSets.find((s) => s.id === setId)?.name ??
      null
    );
  }

  /** Save: names the sets chosen now and keeps them under the name the player gives. */
  #saveCombo(): void {
    const st = this.#deps.store.st;
    if (st.leaving) return;
    const setIds = modularComboSetIdsOf(st.draft, scenarioOf(st.draft), appSession().settings.allowExtraModularSets);
    if (setIds.length === 0) return;
    const setNames = setIds.map((id) => this.#setNameOf(id) ?? id);
    this.#deps.open(SCENES.modularCombos, {
      mode: "save",
      name: defaultModularComboName(setNames, savedModularCombos()),
      setNames,
      onSave: (name) => {
        const result = saveModularCombo(name, setIds, setNames);
        if (result !== "saved") return result;
        st.comboNotice = t("tableSetup.comboSaved", { name });
        this.#changed();
        return result;
      },
    } satisfies ModularCombosData);
  }

  /** Load: lists the saved combinations; the one picked replaces the sets, as far as this scenario can take them. */
  #loadCombo(): void {
    const st = this.#deps.store.st;
    if (st.leaving) return;
    this.#deps.open(SCENES.modularCombos, {
      mode: "load",
      nameOf: (setId) => this.#setNameOf(setId),
      onLoad: (combo) => {
        if (st.leaving) return;
        const scenario = scenarioOf(st.draft);
        // A saved nemesis set (#1559) comes back only with its house option on, outside an online room.
        const nemesis: NemesisComboContext = !appSession().settings.nemesisModularSets
          ? { kind: "off" }
          : roomSetupActive()
            ? { kind: "room" }
            : { kind: "on", seatedIdentityIds: this.#seatedIdentityIds() };
        const load = loadModularCombo(
          st.draft,
          scenario,
          currentCardsById(),
          combo.setIds,
          { scope: this.#scope(), allowMore: appSession().settings.allowExtraModularSets },
          nemesis,
        );
        st.draft = load.draft;
        st.comboNotice = comboLoadNotice(combo.name, load, (id) =>
          comboSetNameOf(combo, id, (set) => this.#setNameOf(set)),
        );
        this.#changed();
        reportRoomSetup("modular", st.draft.scenarioId as string);
      },
    } satisfies ModularCombosData);
  }

  /** The seed field's text: digits only, nine at most; the field is set straight if it held a character it cannot take. */
  #seedInput(value: string): void {
    const st = this.#deps.store.st;
    const digits = value.replace(/\D/g, "").slice(0, 9);
    st.seedText = digits;
    const parsed = parseSeed(digits);
    if (parsed !== null) st.draft = setSeed(st.draft, parsed);
    const status = digits.length > 0 && parsed === null ? t("tableSetup.seedError") : "";
    if (status !== st.status || digits !== value) {
      st.status = status;
      this.#changed();
    }
  }

  /** The page's layout at this width. */
  modeOf(width: number): SetupMode {
    return width >= WIDE_FROM ? "wide" : "phone";
  }

  /** The page input from the draft (the view model is kept for the presses that read it back). */
  input(width: number): TableSetupPageInput {
    const { store, leases, glyphs, statuses } = this.#deps;
    const st = store.st;
    // Turning the "extra modular sets" setting off takes the sets beyond the count out of the table.
    if (!appSession().settings.allowExtraModularSets && houseModularSetIdsOf(st.draft).length > 0)
      st.draft = withHouseModularSetIds(st.draft, []);
    // Turning "Nemesis sets as modular sets" off takes a nemesis pick out too (#1559); the count then asks for one more.
    // An online room seats its heroes later, so it takes no nemesis set at all.
    if (!appSession().settings.nemesisModularSets || roomSetupActive()) st.draft = withoutNemesisModularSets(st.draft);
    const options = statuses?.optionsOf(st.saved, new Set(st.draft.seats));
    let m = tableModelOf(st.draft, st.saved, options, this.#scope());
    // A nemesis set the table no longer takes goes back out: a hero seated after Random drew their own set (a hero's own
    // set is never modular), or a villain chosen after it whose nemesis set it is (Bullseye with Daredevil's).
    const kept = withoutNemesisModularSets(st.draft, {
      scenario: scenarioOf(st.draft),
      cardsById: currentCardsById(),
      seatedIdentityIds: m.seats.flatMap((seat) => (seat.identityCardId ? [seat.identityCardId] : [])),
    });
    if (kept !== st.draft) {
      st.draft = kept;
      m = tableModelOf(st.draft, st.saved, options, this.#scope());
    }
    st.model = m;
    leases.begin();
    glyphs.reset();
    const input = pageInputOf(
      m,
      {
        seedText: st.seedText,
        watchable: st.watchable,
        starting: st.starting,
        status: st.status,
        openGroups: st.openGroups,
        comboNotice: st.comboNotice,
      },
      leases,
      glyphs,
      this.modeOf(width) === "wide",
    );
    glyphs.settled();
    leases.end();
    return input;
  }

  /** A hold or right-click on a card picture: the card's own Inspect sheet. */
  inspect(cardId: string, face: unknown): void {
    const card = currentCardsById().get(cardId);
    if (!card) return;
    this.#deps.open(SCENES.inspect, {
      card: { cardId: cardId as never, face: (face ?? defaultFaceFor(card)) as never },
    } satisfies InspectData);
  }

  /** Whether Start / Menu (and A with nothing focused) deals now. */
  get canDeal(): boolean {
    const st = this.#deps.store.st;
    return !st.starting && !st.leaving;
  }

  async deal(): Promise<void> {
    const st = this.#deps.store.st;
    const m = st.model;
    if (!m || st.starting || st.leaving) return;
    await dealIt({
      screen: this.#deps.host,
      signal: this.#deps.signal,
      draft: this.#hidden.size > 0 ? withHiddenSafeSetAside(st.draft, this.#scope()) : st.draft,
      seedText: st.seedText,
      players: m.players,
      deckOptions: m.deckOptions,
      watchable: st.watchable,
      blocked: m.dealBlocked,
      working: (on) => {
        st.starting = on;
        this.#changed();
      },
      leaving: () => (st.leaving = true),
      stopRedraw: () => (st.leaving = true),
      status: (text) => {
        st.status = text === "seed" ? t("tableSetup.seedError") : text;
        this.#changed();
      },
    });
  }
}
