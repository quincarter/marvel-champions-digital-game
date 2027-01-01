/**
 * What Choose a scenario does: the page's `mc-scenario-select` presses as changes to the screen state
 * (`ScenarioSelectStore`), the page model each draw builds from it and the pool, and where the screen leads (Take your seats,
 * Table setup in a room, the Civil War builder, Back). Overlays open and the screen leaves through the page's `ScreenHost`,
 * bound to its visit, so a press or a load finishing after the player left goes nowhere.
 */
import type { Scenario } from "@mc/content";
import { toggleMyPacks } from "../../progression/my-packs.js";
import type { ScenarioSelectDetail } from "../../components/scenario-select/scenario-select.types.js";
import { artLanguageNow } from "../../art/art-source.js";
import { currentCardsById, currentEncounterSets, currentScenarios } from "../../content/pool.js";
import { padInputTracked } from "../../platform/input-device.js";
import { unlocks } from "../../progression/progression.js";
import type { ScreenHost } from "../../services/screen-host.js";
import type { ScenarioSelectStore } from "../../shared/stores/scenario-select.store.js";
import { customizeEntryOf, isBuilderTile, isCivilWarScenario, type RosterEntry } from "../../view/civil-war-entry.js";
import type { AfterDraw } from "../../view/draw-waiters.js";
import type { FocusTarget } from "../../view/focus-areas.js";
import { formFactorFor } from "../../view/layout.js";
import { flattenShelves } from "../../view/roster-shelves.js";
import { scenarioDetailOf } from "../../view/scenario-detail.js";
import { selectionAmongVisible } from "../../view/scenario-selection.js";
import { clearScenarioFilter, setScenario, setScenarioFilter } from "../../view/setup-draft.js";
import { saveShelfFolds, toggleShelfFold, unfoldShelf } from "../../view/shelf-folds.js";
import { drillIntoPack, drillOut } from "../../view/shelf-drill.js";
import type { ScenarioSelectPageModel } from "../../views/scenario-select/mc-scenario-select-page/mc-scenario-select-page.types.js";
import type { McScenarioSelectPage } from "../../views/scenario-select/mc-scenario-select-page/mc-scenario-select-page.js";
import { civilWarLeaderOpen } from "../civil-war-open.js";
import type { PadFilters } from "../pad-filters.js";
import { unlockCostOf, unlockOrAsk } from "../unlock-confirm.js";
import { openScenarioCards } from "../scenario-cards-sheet.js";
import type { ScenarioFocus } from "./focus.js";
import type { ScenarioHints } from "./hints.js";
import { chooseHeroes, goBack, inspectScenario, openBuilder } from "./leave.js";
import { pageModelOf } from "./page-model.js";
import { recordTextOf } from "./picked-model.js";
import { randomOutcome, type RandomKind } from "./random.js";
import { chipsOf, rosterShelvesOf } from "./roster.js";
import { ScenarioSearch } from "./search.js";
import { rowOfKeyOf, shelvesModelOf } from "./shelves-model.js";
import { ScenarioTiles } from "./tiles.js";

export interface ScenarioFlowDeps {
  readonly host: ScreenHost;
  readonly store: ScenarioSelectStore;
  readonly hints: ScenarioHints;
  readonly padFilters: PadFilters;
  readonly focus: ScenarioFocus;
  readonly target: FocusTarget;
  readonly page: () => McScenarioSelectPage | null;
  /** Resolves true once the next draw has settled, false once the page has gone before it. */
  readonly afterDraw: AfterDraw;
  readonly hasStop: (key: string) => boolean;
}

export class ScenarioSelectFlow {
  readonly search = new ScenarioSearch();
  readonly tiles = new ScenarioTiles();
  readonly #deps: ScenarioFlowDeps;

  constructor(deps: ScenarioFlowDeps) {
    this.#deps = deps;
  }

  get #st() {
    return this.#deps.store.st;
  }

  #changed(): void {
    this.#deps.store.changed();
  }

  /** A press the page raised. Leaving already: a second tap must not act. */
  heard(detail: ScenarioSelectDetail): void {
    const st = this.#st;
    if (st.leaving) return;
    if (detail.type === "search") {
      st.draft = setScenarioFilter(st.draft, { ...st.draft.scenarioFilter, text: detail.value });
      this.requestSearch(detail.value);
      return;
    }
    const { key } = detail;
    if (detail.type === "inspect") {
      const entry = st.entries.get(key.replace(/^entry:/, ""));
      if (entry && !isBuilderTile(entry)) inspectScenario(this.#deps.host, entry);
      return;
    }
    if (key.startsWith("entry:")) {
      const entry = st.entries.get(key.slice("entry:".length));
      if (entry) this.#activateEntry(entry);
    } else if (key.startsWith("fold:")) this.#toggleFold(key.slice("fold:".length));
    else if (key.startsWith("all:")) this.#drillInto(key.slice("all:".length));
    else if (key === "scenario-chip:my-packs") this.#toggleMyPacks();
    else if (key.startsWith("scenario-chip:")) this.#toggleChip(key.slice("scenario-chip:product:".length));
    else if (key === "clear") this.#clearFilters();
    else if (key === "back") this.back();
    else if (key === "drill-back") this.drillOut();
    else if (key === "scenario-search-toggle") this.#toggleSearch();
    else if (key === "filters-toggle") this.#deps.focus.toggleFilters();
    else if (key === "stages-toggle") this.#toggleStages();
    else if (key === "scenario-cards") this.#everyCard();
    else if (key === "random-box" || key === "random-scenario" || key === "random-villain") this.#random(key);
    else if (key === "customize") this.#customize();
    else if (key === "next") this.next();
  }

  back(): void {
    const st = this.#st;
    if (st.leaving) return;
    st.leaving = true;
    goBack(this.#deps.host);
  }

  drillOut(): void {
    this.#st.drill = drillOut();
    this.#changed();
  }

  #shelves(): ReturnType<typeof rosterShelvesOf> {
    const st = this.#st;
    return rosterShelvesOf({
      ranking: this.search.ranking,
      product: st.draft.scenarioFilter.product ?? null,
      pickedId: st.picked ? (st.draft.scenarioId as string) : null,
      folded: st.folded,
    });
  }

  /** The page model for a page of this size, from the state and the pool; what a press reads back is kept in the state. */
  model(width: number, height: number): ScenarioSelectPageModel {
    const st = this.#st;
    const { padFilters, hints } = this.#deps;
    this.tiles.leases.begin();
    const factor = formFactorFor(width, height);
    const wide = factor === "desktop" || factor === "tabletLandscape";
    // The phone's bar and gutters (`campaignFrameOf`): a phone held either way.
    const phone = factor === "phone" || factor === "phoneLandscape";
    // The selection is always something the shelf shows: a chip or a search that hides it moves it to the first
    // scenario still visible; with none visible, "Choose heroes" is disabled.
    const shelves = this.#shelves();
    const flat = flattenShelves(shelves);
    const selection = selectionAmongVisible(
      st.picked ? (st.draft.scenarioId as string) : null,
      flat.filter((entry): entry is Scenario => !isBuilderTile(entry)).map((entry) => entry.id as string),
    );
    const scenario = currentScenarios().find((candidate) => (candidate.id as string) === selection.selectedId);
    // Nothing is picked until the player picks one: the draft is left alone (its scenarioId is only a placeholder).
    if (selection.selectedId !== null) st.draft = setScenario(st.draft, scenario, selection.selectedId);
    st.entries = new Map(flat.map((entry) => [entry.id as string, entry]));
    const drilled = st.drill.packId;
    st.rowOfKey = rowOfKeyOf(shelves, drilled);
    const lock = scenario ? unlocks().scenarioLock(scenario) : null;
    const behindButton = padFilters.behindButton(width);
    st.chipsFolded = padFilters.folded(width);
    const detail = scenario
      ? scenarioDetailOf(scenario, currentCardsById(), currentEncounterSets(), artLanguageNow())
      : null;
    const record = st.history.get(st.draft.scenarioId as string) ?? null;
    st.recordText = detail ? recordTextOf(record) : "";
    st.canContinue = selection.canContinue;
    return pageModelOf({
      width,
      wide,
      phone,
      hints,
      padMode: padFilters.padMode,
      behindButton,
      folded: st.chipsFolded,
      searchOpen: st.searchOpen,
      stagesOpen: st.stagesOpen,
      filter: { text: st.draft.scenarioFilter.text, product: st.draft.scenarioFilter.product ?? null },
      chips: chipsOf(st.draft.scenarioFilter.product ?? null),
      shelves: shelvesModelOf({
        shelves,
        drilledPack: drilled,
        tiles: this.tiles,
        selectedId: selection.selectedId !== null && st.picked ? selection.selectedId : null,
      }),
      selection,
      scenario,
      detail,
      difficulty: st.draft.difficulty,
      record,
      lock,
      unlockCost: unlockCostOf(this.#unlockTarget(scenario)),
      customize: lock === null ? (customizeEntryOf(scenario)?.label ?? null) : null,
    });
  }

  /** After a draw settled: the pictures it no longer shows are let go, and a Random pick is brought into view. */
  drawn(): void {
    this.tiles.leases.end();
    const st = this.#st;
    const id = st.revealId;
    if (id === null) return;
    st.revealId = null;
    this.#deps.page()?.roster?.elementOf(`entry:${id}`)?.scrollIntoView({ block: "nearest", inline: "nearest" });
    if (padInputTracked() && this.#deps.hasStop(`scenario:${id}`)) this.#deps.target.focusKey(`scenario:${id}`);
  }

  /** The first settled draw: arriving by pad, focus is on the picked villain (back from Seats) or else the topmost one. */
  arrived(): void {
    if (!padInputTracked()) return;
    const st = this.#st;
    const picked = st.picked ? `scenario:${st.draft.scenarioId}` : null;
    const key = picked !== null && this.#deps.hasStop(picked) ? picked : this.#deps.focus.firstTileKey;
    if (key !== null) this.#deps.target.focusKey(key);
  }

  #unlockTarget(scenario: Scenario | undefined) {
    return { kind: "scenario", scenarioId: (scenario?.id ?? this.#st.draft.scenarioId) as string } as const;
  }

  #toggleFold(shelfId: string): void {
    const st = this.#st;
    st.folded = toggleShelfFold(st.folded, shelfId);
    saveShelfFolds("scenario-select", st.folded);
    this.#changed();
  }

  #toggleChip(code: string): void {
    const st = this.#st;
    // The folded chosen-box chip leaves with its filter: a keyboard or pad user on it lands on the Filters toggle.
    const onActiveChip = this.#deps.target.focused === "scenario-active-chip";
    const filter = st.draft.scenarioFilter;
    st.draft = setScenarioFilter(st.draft, { ...filter, product: filter.product === code ? null : code });
    this.#changed();
    if (!onActiveChip) return;
    void this.#deps.afterDraw().then((drawn) => {
      if (drawn && this.#deps.host.alive()) this.#deps.target.focusKey("filters-toggle");
    });
  }

  /** The shared "My packs" switch (issue #1302): kept on this device, read by every roster. */
  #toggleMyPacks(): void {
    // Folded with no box chosen, "My packs" is the active chip: turning it off sends the focus to the Filters toggle.
    const onActiveChip = this.#deps.target.focused === "scenario-active-chip";
    toggleMyPacks();
    this.#changed();
    if (!onActiveChip) return;
    void this.#deps.afterDraw().then((drawn) => {
      if (drawn && this.#deps.host.alive()) this.#deps.target.focusKey("filters-toggle");
    });
  }

  #clearFilters(): void {
    this.#st.draft = clearScenarioFilter(this.#st.draft);
    this.search.clear();
    this.#changed();
  }

  /** "Every card ▸": the picked scenario's villain stages and its own and recommended sets, in one sheet (#1387). */
  #everyCard(): void {
    const st = this.#st;
    if (!st.picked) return;
    const scenario = currentScenarios().find((candidate) => candidate.id === st.draft.scenarioId);
    if (!scenario) return;
    openScenarioCards((key, data) => this.#deps.host.launch(key, data), scenario, {
      from: this.#deps.host.key,
      recommended: true,
    });
  }

  #toggleStages(): void {
    this.#st.stagesOpen = !this.#st.stagesOpen;
    this.#changed();
  }

  #drillInto(shelfId: string): void {
    this.#st.drill = drillIntoPack(shelfId);
    this.#changed();
  }

  /** A Random button: opens a box as a grid, or picks a scenario (opening its shelf if it was folded, so the pick is seen). */
  #random(kind: RandomKind): void {
    const st = this.#st;
    const outcome = randomOutcome(kind, this.#shelves(), st.drill.packId);
    if (outcome?.kind === "box") return this.#drillInto(outcome.shelfId);
    if (!outcome) return;
    if (st.folded.has(outcome.shelfId)) {
      st.folded = unfoldShelf(st.folded, outcome.shelfId);
      saveShelfFolds("scenario-select", st.folded);
    }
    st.revealId = outcome.entry.id as string;
    this.#activateEntry(outcome.entry);
  }

  /** Asks the search worker to rank the scenarios; the page draws again when the newest answer arrives. */
  requestSearch(text: string): void {
    this.search.run(
      text,
      () => this.#changed(),
      () => this.#deps.host.alive(),
    );
  }

  #toggleSearch(): void {
    const st = this.#st;
    st.searchOpen = !st.searchOpen;
    // Shutting the field also clears its text: a filter whose field you can no longer see must not keep hiding
    // scenarios. The product chips are their own visible controls and stay as they were.
    if (!st.searchOpen && st.draft.scenarioFilter.text) {
      st.draft = setScenarioFilter(st.draft, { ...st.draft.scenarioFilter, text: "" });
      this.search.clear();
    }
    this.#changed();
    if (st.searchOpen)
      void this.#deps.afterDraw().then((drawn) => {
        const field = drawn && this.#deps.host.alive() ? this.#deps.page()?.searchField : null;
        // The field draws its input a frame later: the caret goes in only while this visit still shows that field.
        if (field)
          void field.updateComplete.then(() => {
            if (this.#deps.host.alive() && this.#deps.page()?.searchField === field) field.focusInput();
          });
      });
  }

  /** Inspect's "Play this villain": the scenario becomes the pick. */
  chooseFromInspect(rowId: string): void {
    const s = currentScenarios().find((candidate) => (candidate.id as string) === rowId);
    if (!s) return;
    this.#st.draft = setScenario(this.#st.draft, s, s.id as string);
    this.#changed();
  }

  /** A roster entry's tap: a scenario becomes the draft's pick; the "Build your own" tile opens the builder. */
  #activateEntry(entry: RosterEntry): void {
    if (isBuilderTile(entry)) {
      const first = currentScenarios().find((s) => isCivilWarScenario(s));
      if (first) this.#openBuilder("build", first.id as string);
      return;
    }
    this.#st.draft = setScenario(this.#st.draft, entry, entry.id as string);
    this.#changed();
  }

  #customize(): void {
    const st = this.#st;
    const scenario = currentScenarios().find((s) => (s.id as string) === (st.draft.scenarioId as string));
    const entry = customizeEntryOf(scenario);
    if (entry && civilWarLeaderOpen(entry.scenarioId)) this.#openBuilder("customize", entry.scenarioId);
  }

  #openBuilder(kind: "build" | "customize", scenarioId: string): void {
    const st = this.#st;
    st.leaving = true;
    openBuilder(this.#deps.host, st.draft, st.seedDecks, kind, scenarioId);
  }

  /** "Choose heroes ▸": locked, it becomes the door to unlocking this one scenario with champion points, right here. */
  next(): void {
    const st = this.#st;
    if (st.leaving || !st.canContinue) return;
    const scenario = currentScenarios().find((s) => (s.id as string) === (st.draft.scenarioId as string));
    if (scenario && unlocks().scenarioLock(scenario)) {
      unlockOrAsk(this.#deps.host, this.#unlockTarget(scenario), () => this.#changed());
      return;
    }
    st.leaving = true;
    chooseHeroes(this.#deps.host, st.draft, st.seedDecks);
  }

  destroy(): void {
    this.tiles.leases.dispose();
    this.search.destroy();
  }
}
