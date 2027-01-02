/**
 * Your stats' decisions, off whatever draws the page (the routed page `mc-player-stats-route`, or the overlay the scene
 * mounts over Settings or Pause, `player-stats/overlay.ts`): every `mc-player-stats` press, the reads of the saves, the
 * tabs, the You / Everyone switch, the filters, the Matchups choices, Share, the moves the pad and keyboard make, Back, and
 * the page's model. It reads and writes `PlayerStatsStore` (and `mem`, what outlives a visit) and leaves or launches only
 * through its host, so a press after the player left goes nowhere. A focus asked for after a change waits for the draw that
 * shows it (`afterDraw`), and moves nothing when the page went first.
 */
import type { SyncChipInput } from "../../components/sync/mc-sync-chip/mc-sync-chip.types.js";
import type { StatsEventDetail, StatsMode } from "../../components/player-stats/shared/stats-events.types.js";
import { currentCardsById } from "../../content/pool.js";
import type { ControlGlyphs } from "../../dom/control-glyphs.js";
import type { PictureLeases } from "../../dom/picture-leases.js";
import { readConsent } from "../../global-stats/global-consent.js";
import type { ScreenHost } from "../../services/screen-host.js";
import type { PlayerStatsStore } from "../../shared/stores/player-stats.store.js";
import type { AfterDraw } from "../../view/draw-waiters.js";
import {
  settleSource,
  statsTabsFor,
  switchSource,
  type SourceState,
  type StatsSource,
} from "../../view/global-stats-ui.js";
import { formFactorFor } from "../../view/layout.js";
import type { MatchupKind, MatchupView } from "../../view/matchup-grid.js";
import type { PlayerStats, StatsFilter } from "../../view/player-stats-model.js";
import { shownGridOf } from "../../view/player-stats-matchup-model.js";
import { SIDE_LIST_MIN_SCREEN, statsPageModelOf } from "../../view/player-stats-page-model.js";
import { heroAt, statsTabsOf, type StatsTab } from "../../view/player-stats-tabs.js";
import type { StatsPageModel } from "../../views/player-stats/mc-player-stats-page/mc-player-stats-page.types.js";
import { SCENES } from "../keys.js";
import type { PastGamesSceneData } from "../past-games.js";
import { statsInputOf } from "../player-stats-input.js";
import { playerStatsLooks } from "../player-stats-looks.js";
import { cursorOf, mem, nextFilterOf, setCursor } from "../player-stats-state.js";
import { listKeysOf, pagedKeyOf, revealListStop, type StatsListPage } from "../player-stats-stops.js";
import { artLanguageNow } from "../../art/art-source.js";
import { assignDeckGames, unassignDeckGames } from "../../platform/deck-assignments.js";
import { assignModelOf, deckActionsOf, isLoose, playedDeckOf, type AssignState } from "./deck-actions.js";
import { historyModelOf, versionShowcaseOf, type HistoryState } from "./deck-history-panel.js";
import { readDeckHistory, saveRecordKept } from "../../view/deck-history-now.js";
import { cardNamesReady, loadCardNames, localizedNameOf } from "../../view/card-names.js";
import { cardDisplayName } from "../../view/hero-names.js";
import { showcaseFromStats, withCurrentNames, type StatsDecks } from "./deck-showcase.js";

/** The page's focus, as the flow moves it. */
export interface StatsFocus {
  readonly focused: () => string | null;
  readonly focusKey: (key: string) => void;
  /** Whether `key` is a stop of the page as last drawn. */
  readonly has: (key: string) => boolean;
}

/** What the flow reads of the drawn page: the Matchups grid (paging and Home / End walk its cells) and the list. */
export interface StatsFlowPage extends StatsListPage {
  readonly grid: { page(direction: 1 | -1): void; edge(edge: "home" | "end"): void } | null;
  /** A strip's open "Show more" popup (#1135), or null. */
  readonly more?: unknown;
  /** Closes the popup; false when none was open. */
  closeMore?(): boolean;
  /** The popup's scrolling body while it is open: paging and Home / End move it, not the list under it. */
  readonly moreScroller?: HTMLElement | null;
}

export interface PlayerStatsFlowDeps {
  readonly host: Pick<ScreenHost, "leave" | "launch">;
  readonly store: PlayerStatsStore;
  readonly focus: StatsFocus;
  readonly afterDraw: AfterDraw;
  /** Whether the visit is still on: a read that answers after it ended writes nothing. */
  readonly alive: () => boolean;
  /** Reads the saves and folds them under a filter (`read.ts`). */
  readonly read: (filter: StatsFilter) => Promise<PlayerStats>;
  /** Whether the keyboard or a pad (not a finger or a mouse) is the input in use: only then does focus follow a change. */
  readonly byKeys: () => boolean;
  /** The decks the Decks tab names and opens the Showcase of (`deck-showcase.ts`; the overlay shows no Showcase button). */
  readonly decks?: () => Promise<StatsDecks>;
  /** The page as drawn, or null. */
  readonly page: () => StatsFlowPage | null;
  /** Closes the overlay (Back over Settings or Pause). */
  readonly close: () => void;
  /** Device sync's chip press. */
  readonly syncNow?: () => void;
  /** Moves a record's games to a deck and back (`platform/deck-assignments.ts`, #1827); false when not saved. */
  readonly assign?: (from: string, to: string) => boolean;
  readonly unassign?: (from: string) => boolean;
  /** Counts a deck's history, and stores whether a copy keeps its record (`view/deck-history-now.ts`, #1827). */
  readonly history?: typeof readDeckHistory;
  readonly keepRecord?: typeof saveRecordKept;
}

export interface StatsPageBuild {
  readonly model: StatsPageModel;
  readonly mode: StatsMode;
}

export class PlayerStatsFlow {
  readonly #deps: PlayerStatsFlowDeps;
  /** The strip whose "Show more" popup is open; the page builds only its list. */
  #moreId: string | null = null;
  #decks: StatsDecks = new Map();
  /** How many times a deck was saved here: a read of the decks begun before it is out of date. */
  #saves = 0;
  /** "These games belong to a deck", while it is up. */
  #assign: AssignState | null = null;
  /** A deck's History, while it is up, and its latest count: an older one that answers last is dropped. */
  #history: HistoryState | null = null;
  #counts = 0;
  /** Whether what the visit opened on (tab, hero, focus) is still to apply: the first read to publish does it. */
  #opening = true;

  constructor(deps: PlayerStatsFlowDeps) {
    this.#deps = deps;
  }

  get #st() {
    return this.#deps.store.st;
  }

  #changed(): void {
    if (this.#deps.alive()) this.#deps.store.changed();
  }

  /** Focus `key` once the draw that shows it has settled (a page that went first moves nothing). */
  #focusAfterDraw(key: string): void {
    void this.#deps.afterDraw().then((drawn) => {
      if (drawn) this.#deps.focus.focusKey(key);
    });
  }

  /** Reads the saves and folds them; the first read to publish also applies the tab, hero and focus the visit opened on. */
  async load(): Promise<void> {
    const st = this.#st;
    // Only the latest read may publish: an older fold (an earlier filter) that answers last is dropped.
    const token = ++st.loads;
    const decks = this.#loadDecks();
    this.#loadNames();
    if (this.#history) void decks.then(() => this.#countHistory());
    let first = false;
    try {
      const stats = await this.#deps.read(mem.filter);
      if (!this.#deps.alive() || token !== st.loads) return;
      st.stats = stats;
      st.failed = false;
      const data = st.data;
      first = this.#opening;
      this.#opening = false;
      if (first && data.tab) {
        // Opened on a named tab (Cards by hero): your own numbers.
        mem.tab = data.tab;
        mem.source = "you";
        mem.cameFrom = null;
      }
      const hero = first && data.heroId ? stats.heroCards.findIndex((h) => h.identityCardId === data.heroId) : -1;
      if (hero >= 0) mem.hero = hero;
    } catch {
      if (!this.#deps.alive() || token !== st.loads) return;
      st.failed = true;
    }
    if (token !== st.loads) return;
    this.#changed();
    const { focusKey } = st.data;
    if (!first || !focusKey) return;
    // A Showcase button is there once the decks are in too.
    await decks;
    if (!this.#deps.alive()) return;
    if (this.#deps.byKeys()) return this.#focusAfterDraw(focusKey);
    if (!(await this.#deps.afterDraw())) return;
    const page = this.#deps.page();
    if (page) revealListStop(page, focusKey);
  }

  /** Reads the decks, for their names and Showcase buttons; a read that fails keeps the ones already known. */
  async #loadDecks(): Promise<void> {
    const saves = this.#saves;
    const decks = await this.#deps.decks?.().catch(() => null);
    if (!decks || !this.#deps.alive() || saves !== this.#saves) return;
    this.#decks = decks;
    this.#changed();
    // Once the startup packs are in, their precons are decks too.
    void decks.packsPending?.then(() => this.#loadDecks());
  }

  /** The page's model from the saves and the choices, laid out for `size`; settles what a change left out of place. */
  build(
    size: { readonly width: number; readonly height: number },
    env: { readonly leases: PictureLeases; readonly glyphs: ControlGlyphs; readonly sync: SyncChipInput | null },
  ): StatsPageBuild {
    const st = this.#st;
    st.size = size;
    const factor = formFactorFor(size.width, size.height);
    const phone = factor === "phone" || factor === "phoneLandscape";
    const stats = st.stats;
    if (stats) {
      // Everyone kept from an earlier visit on a tab it lacks moves to Villains (Overview comes back with You).
      this.#applySource(settleSource(this.#sourceState()));
      const tabs = statsTabsFor(mem.source, statsTabsOf(stats));
      if (!tabs.some((tab) => tab.id === mem.tab)) mem.tab = tabs[0]?.id ?? "overview";
      if (mem.source === "everyone" && st.everyone.wantsRead) void this.#fetchGlobal();
    }
    st.everyone.noteShare(mem.source === "everyone" && readConsent() !== "on");
    if (stats && mem.tab === "matchups" && stats.matchups) {
      const matchup = shownGridOf(stats.matchups[mem.grid], mem.flipped);
      const cursor = cursorOf();
      // A flip or a filter changes the grid's shape under the cursor: keep it on the grid.
      setCursor({
        row: Math.min(Math.max(0, matchup.rows.length - 1), cursor.row),
        column: Math.min(Math.max(0, matchup.columns.length - 1), cursor.column),
      });
    }
    env.leases.begin();
    const lang = artLanguageNow();
    const named = stats && withCurrentNames(stats, this.#decks, lang);
    const assign = this.#assign && named ? assignModelOf(this.#assign, named, this.#decks, lang) : null;
    // A sync or a deleted deck can take the row or the picked deck away under the question.
    if (named && !assign) this.#assign = null;
    const looks = playerStatsLooks(env.leases);
    const isCard = (cardId: string): boolean => currentCardsById().has(cardId);
    const input = statsInputOf({
      stats: named,
      failed: st.failed,
      global: st.everyone.global,
      shareFailed: st.everyone.shareFailed,
      overlay: st.data.overlay === true,
      from: st.data.from,
      phone,
      width: size.width,
      glyphs: env.glyphs,
      looks,
      sync: env.sync,
      moreId: this.#moreId,
      deckActions: (deckKey) => {
        const view = named?.decks.find((deck) => deck.id === deckKey);
        if (!view) return [];
        return deckActionsOf(view, this.#decks, { lang, showcase: st.data.overlay !== true, isCard });
      },
    });
    const history =
      this.#history &&
      historyModelOf(this.#history, {
        lang,
        showcase: st.data.overlay !== true,
        isCard,
        cardName: (cardId) => {
          const card = currentCardsById().get(cardId);
          if (!card) return null;
          const english = cardDisplayName(card);
          return lang === "en" ? english : (localizedNameOf(cardId, lang) ?? english);
        },
        cardPicture: (cardId) => looks.deps.cardPicture(cardId),
      });
    return { model: { ...statsPageModelOf(input), assign, history }, mode: phone ? "phone" : "wide" };
  }

  /** The page said something (a tap, or the focus's press on a stop). */
  heard(detail: StatsEventDetail): void {
    switch (detail.type) {
      case "back":
        return this.back();
      case "source":
        return this.chooseSource(detail.source, false);
      case "tab":
        return this.#setTab(detail.tab, false);
      case "filter":
        return this.#filter(detail.filter);
      case "share":
        return void this.share();
      case "sync":
        return this.#deps.syncNow?.();
      case "hero-step":
        return this.#stepHero(detail.direction, false);
      case "focus-step":
        return this.#stepFocus(cursorOf().row + detail.direction);
      case "focus-row":
        return this.#stepFocus(detail.row);
      case "open-focus":
        return this.#openFocus(detail.row);
      case "view":
        mem.view = detail.view satisfies MatchupView;
        return this.#changed();
      case "grid":
        return this.#setGrid(detail.kind, false);
      case "grid-toggle":
        if (detail.toggle === "counts") mem.counts = !mem.counts;
        else if (detail.toggle === "played") mem.played = !mem.played;
        else mem.flipped = !mem.flipped;
        return this.#changed();
      case "grid-cursor":
        setCursor({ row: detail.row, column: detail.column });
        return;
      case "hide-signature":
        mem.hideSignature = !mem.hideSignature;
        return this.#changed();
      case "open-game":
        return this.#openGame(detail.gameId);
      case "showcase":
        return this.#openShowcase(detail.deckKey);
      case "assign":
        return this.#ask({ from: detail.deckKey, to: null });
      case "assign-pick":
        return this.#assign ? this.#ask({ from: this.#assign.from, to: detail.deckKey }) : undefined;
      case "assign-confirm":
        return void this.#confirmAssign();
      case "assign-cancel":
        return this.#closeAssign();
      case "unassign":
        return void this.#unassign(detail.deckKey);
      case "history":
        return this.#openHistory(detail.deckKey);
      case "history-keep":
        return void this.#keepRecord(detail.keep);
      case "history-showcase":
        return this.#openVersion(detail.version);
      case "history-close":
        return this.#closeHistory();
      case "card":
        return this.inspectCard(detail.cardId, detail.face);
    }
  }

  /** Back and B: the overlay closes; the screen goes back where it was opened from (the Trophy Room by default). */
  back(): void {
    // A "Show more" popup open over the list closes first (Esc, B): Back leaves the screen only with none.
    if (this.#deps.page()?.closeMore?.()) return;
    // The deck question next: back to the list from its second step, then closed.
    if (this.#assign?.to) return this.#ask({ from: this.#assign.from, to: null });
    if (this.#assign) return this.#closeAssign();
    if (this.#history) return this.#closeHistory();
    const data = this.#st.data;
    if (data.overlay) return this.#deps.close();
    this.#deps.host.leave(data.from ?? SCENES.trophyRoom, data.backData ?? {});
  }

  /** LB / RB and the zone keys: the next or previous tab, focused. */
  stepTab(direction: 1 | -1): void {
    if (this.moreOpen()) return;
    const tabs = this.#tabs();
    if (tabs.length === 0) return;
    const at = Math.max(0, tabs.indexOf(mem.tab));
    this.#setTab(tabs[(at + direction + tabs.length) % tabs.length]!, true);
  }

  /** LT / RT: on Matchups the heroes or modulars grid; on Cards by hero the previous or next hero. */
  trigger(trigger: "lt" | "rt"): void {
    if (this.moreOpen()) return;
    if (mem.tab === "matchups") this.#setGrid(trigger === "lt" ? "heroes" : "modulars", true);
    else this.#stepHero(trigger === "lt" ? -1 : 1, true);
  }

  /** View on a pad and Shift+B / Shift+N: the other side of the You / Everyone switch. */
  toggleSource(): void {
    if (this.moreOpen()) return;
    this.chooseSource(mem.source === "you" ? "everyone" : "you", true);
  }

  chooseSource(source: StatsSource, focus: boolean): void {
    const st = this.#st;
    if (mem.source === source || !st.stats) return;
    const own = statsTabsOf(st.stats).map((tab) => tab.id);
    this.#applySource(switchSource(this.#sourceState(), source, own));
    // A failed read is tried again each time Everyone is chosen.
    if (source === "everyone") st.everyone.retryIfUnavailable();
    this.#changed();
    if (focus) this.#focusAfterDraw(`source:${source}`);
  }

  /** X (G / H): to the filter chips, opening them on a phone (on Everyone, which has none, to the You / Everyone chips). */
  focusFilters(): void {
    if (this.moreOpen()) return;
    const { focus } = this.#deps;
    if (focus.has("filter:toggle") && !mem.filtersOpen) {
      mem.filtersOpen = true;
      this.#changed();
      this.#focusAfterDraw("filter:hero");
      return;
    }
    if (focus.has("filter:hero")) focus.focusKey("filter:hero");
    else if (focus.has(`source:${mem.source}`)) focus.focusKey(`source:${mem.source}`);
  }

  /** PageUp / PageDown: the grid pages its cursor; a list moves focus a screenful. */
  pageFocus(direction: 1 | -1): void {
    const page = this.#deps.page();
    if (!page) return;
    const popup = page.moreScroller;
    if (popup) {
      popup.scrollBy({ top: direction * popup.clientHeight * 0.9 });
      return;
    }
    if (page.grid) {
      page.grid.page(direction);
      this.#deps.focus.focusKey("grid:cell");
      return;
    }
    const key = pagedKeyOf(page, this.#deps.focus.focused(), direction);
    if (key) this.#deps.focus.focusKey(key);
  }

  /** Home / End: the grid's first or last cell; a list's first or last stop. */
  focusEdge(edge: "home" | "end"): void {
    const page = this.#deps.page();
    const popup = page?.moreScroller;
    if (popup) {
      popup.scrollTo({ top: edge === "home" ? 0 : popup.scrollHeight });
      return;
    }
    if (page?.grid) {
      page.grid.edge(edge);
      this.#deps.focus.focusKey("grid:cell");
      return;
    }
    const keys = page ? listKeysOf(page) : [];
    const key = edge === "home" ? keys[0] : keys.at(-1);
    if (key) this.#deps.focus.focusKey(key);
  }

  /** Whether a strip's "Show more" popup is open over the page (#1135). */
  moreOpen(): boolean {
    return this.#assign !== null || this.#history !== null || this.#deps.page()?.more != null;
  }

  /** The popup opened or closed: keeps which strip (only that one's list is built) and, on keys, moves the focus ring. */
  moreChanged(id: string | null, previous: string | null): void {
    if (this.#moreId === id) return;
    this.#moreId = id;
    // Keys in use: the ring goes into the popup's Close, and back to the strip's button when it closes.
    const wanted = id ? "more:close" : previous ? `more:${previous}` : null;
    if (wanted && this.#deps.byKeys()) this.#focusAfterDraw(wanted);
    this.#changed();
  }

  /** One press turns sharing on, as the Settings row does; only games finished from now on are ever shared. */
  async share(): Promise<void> {
    const saved = await this.#st.everyone.share();
    if (saved === null || !this.#deps.alive()) return;
    this.#changed();
    if (saved && this.#deps.byKeys()) this.#focusAfterDraw(`source:${mem.source}`);
  }

  /** A card the stats name, opened in Inspect (A or Y on its picture or its row): the pad's way to read it large. */
  inspectCard(cardId: string, face?: unknown): void {
    if (!currentCardsById().has(cardId)) return;
    this.inspectHeld(cardId, face);
  }

  /** A hold or right-click on a card picture: its Inspect sheet. */
  inspectHeld(cardId: string, face: unknown): void {
    this.#deps.host.launch(SCENES.inspect, { card: { cardId, face: face ?? { kind: "front" } } });
  }

  // ---- state ------------------------------------------------------------------------------------------------------

  #sourceState(): SourceState {
    return { source: mem.source, tab: mem.tab, cameFrom: mem.cameFrom };
  }

  #applySource(state: SourceState): void {
    mem.source = state.source;
    mem.tab = state.tab;
    mem.cameFrom = state.cameFrom;
  }

  #tabs(): readonly StatsTab[] {
    const stats = this.#st.stats;
    return stats ? statsTabsFor(mem.source, statsTabsOf(stats)).map((tab) => tab.id) : [];
  }

  #setTab(tab: StatsTab, focus: boolean): void {
    mem.tab = tab;
    this.#changed();
    if (focus) this.#focusAfterDraw(`tab:${tab}`);
  }

  /** `byKeys`: LT / RT moved focus to the hero's chip; a tapped arrow keeps its own focus. */
  #stepHero(direction: 1 | -1, byKeys: boolean): void {
    const stats = this.#st.stats;
    const count = stats?.heroCards.length ?? 0;
    if (!stats || mem.tab !== "cards" || count < 2) return;
    mem.hero = (((mem.hero + direction) % count) + count) % count;
    this.#changed();
    if (byKeys) this.#focusAfterDraw(`hero:${heroAt(stats, mem.hero)!.identityCardId}`);
  }

  #setGrid(kind: MatchupKind, focus: boolean): void {
    mem.grid = kind;
    this.#changed();
    if (focus) this.#focusAfterDraw(`grid:${kind}`);
  }

  /** Opens the Focus view on `row`; a keyboard or pad lands on its side list (or its stepper where there is none). */
  #openFocus(row: number): void {
    setCursor({ ...cursorOf(), row });
    mem.view = "focus";
    this.#changed();
    if (this.#deps.byKeys())
      this.#focusAfterDraw(this.#st.size.width < SIDE_LIST_MIN_SCREEN ? "focus:next" : `side:${row}`);
  }

  /** Picks the row the Focus view shows, by the side list or the stepper. */
  #stepFocus(row: number): void {
    const matchups = this.#st.stats?.matchups;
    if (!matchups) return;
    const count = shownGridOf(matchups[mem.grid], mem.flipped).rows.length;
    if (count === 0) return;
    setCursor({ ...cursorOf(), row: ((row % count) + count) % count });
    this.#changed();
  }

  /** The filter chips step through what your games hold, from All; a change folds the games again. */
  #filter(which: "hero" | "villain" | "difficulty" | "clear" | "toggle"): void {
    if (which === "toggle") {
      mem.filtersOpen = !mem.filtersOpen;
      return this.#changed();
    }
    const options = this.#st.stats?.filterOptions;
    if (!options) return;
    // The filter asked for, not the last one folded: a second chip pressed before the first fold answers builds on it.
    mem.filter = nextFilterOf(options, mem.filter, which);
    mem.hero = 0;
    // The chips show the new choice at once; the stats follow when the fold answers.
    this.#changed();
    void this.load();
  }

  /** Reads everyone's numbers (the first time Everyone is shown) and draws again when they arrive. */
  async #fetchGlobal(): Promise<void> {
    await this.#st.everyone.read(() => this.#changed());
  }

  /** Opens a deck's Showcase; closing it comes back to the Decks tab. */
  #openShowcase(deckKey: string): void {
    const saved = this.#decks.get(deckKey);
    const view = saved ? undefined : this.#st.stats?.decks.find((deck) => deck.id === deckKey);
    // No deck to go back to: the list its newest game recorded (#1827), under the name its row has.
    const deck =
      saved ?? (view && isLoose(view, this.#decks) ? playedDeckOf(view, (id) => currentCardsById().has(id)) : null);
    if (!deck) return;
    const asPlayed = view?.played ? { at: view.played.at, usage: { deckKey } } : undefined;
    this.#deps.host.leave(SCENES.deckCheck, showcaseFromStats(deck, deckKey, this.#st.data, asPlayed));
  }

  /** Shows a step of the question; the keys land on its first deck, or on the answer. */
  #ask(state: AssignState): void {
    const back = this.#assign?.to;
    this.#assign = state;
    this.#changed();
    if (!this.#deps.byKeys()) return;
    const first = this.#st.stats && assignModelOf(state, this.#st.stats, this.#decks, artLanguageNow())?.choices[0];
    if (state.undoFailed) return this.#focusAfterDraw("assign:cancel");
    this.#focusAfterDraw(state.to ? "assign:confirm" : `assign-to:${back ?? first?.deckKey}`);
  }

  #closeAssign(): void {
    if (!this.#assign) return;
    const { from, undoFailed } = this.#assign;
    this.#assign = null;
    this.#changed();
    if (this.#deps.byKeys()) this.#focusAfterDraw(`${undoFailed ? "unassign" : "assign"}:${from}`);
  }

  async #confirmAssign(): Promise<void> {
    const state = this.#assign;
    if (!state?.to) return;
    if (!(this.#deps.assign ?? assignDeckGames)(state.from, state.to)) {
      this.#assign = { ...state, failed: true };
      return this.#changed();
    }
    this.#assign = null;
    this.#changed();
    // As for an undo: a filter can leave the moved row off the list.
    await this.#readThenShow(`unassign:${state.from}`, `row:deck:${state.to}`, "tab:decks");
  }

  async #unassign(from: string): Promise<void> {
    const left = this.#st.stats?.decks.find((deck) => deck.assigned.some((moved) => moved.from === from))?.id;
    if (!(this.#deps.unassign ?? unassignDeckGames)(from)) return this.#ask({ from, to: null, undoFailed: true });
    // A filter can leave the row the games went back to off the list: then the one they left, else the tab.
    await this.#readThenShow(`assign:${from}`, ...(left ? [`row:deck:${left}`] : []), "tab:decks");
  }

  /** The cards' names in the player's language, fetched once; the page shows the English ones until then. */
  #loadNames(): void {
    const lang = artLanguageNow();
    if (cardNamesReady(lang)) return;
    void loadCardNames(lang).then((loaded) => {
      if (loaded && this.#deps.alive()) this.#changed();
    });
  }

  #openHistory(deckKey: string): void {
    const { stats } = this.#st;
    const view =
      stats && withCurrentNames(stats, this.#decks, artLanguageNow()).decks.find((deck) => deck.id === deckKey);
    if (!view) return;
    this.#history = { view, deck: this.#decks.get(deckKey) ?? null, read: null };
    this.#changed();
    if (this.#deps.byKeys()) this.#focusAfterDraw("history-close");
    void this.#countHistory();
  }

  /** Counts the open History's games, over every game whatever the filter. */
  async #countHistory(): Promise<void> {
    const open = this.#history;
    if (!open) return;
    const count = ++this.#counts;
    const key = open.view.id;
    const deck = this.#decks.get(key) ?? open.deck;
    const read = await (this.#deps.history ?? readDeckHistory)(key, deck).catch(() => null);
    const now = this.#history;
    if (count !== this.#counts || now?.view.id !== key) return;
    // A count that fails keeps the one on screen.
    this.#history = { ...now, deck, read: read ?? now.read, failed: read === null };
    this.#changed();
  }

  #closeHistory(): void {
    const open = this.#history;
    if (!open) return;
    this.#history = null;
    this.#changed();
    // A copy started fresh with no game of its own has left the list.
    if (this.#deps.byKeys()) void this.#show(`history:${open.view.id}`, "tab:decks");
  }

  /** "Keep the record of <deck>", ticked or not: stored on the deck, then everything counted again. */
  async #keepRecord(keep: boolean): Promise<void> {
    const open = this.#history;
    if (!open?.deck) return;
    const saved = await (this.#deps.keepRecord ?? saveRecordKept)(open.deck.id as string, keep).catch(() => null);
    if (!this.#deps.alive()) return;
    if (saved) {
      // The reads and counts under way have the answer before this one.
      this.#saves++;
      this.#counts++;
      const all = this.#decks.saved?.map((deck) => (deck.id === saved.id ? saved : deck));
      this.#decks = Object.assign(new Map(this.#decks).set(open.view.id, saved), all ? { saved: all } : {});
    }
    if (this.#history?.view.id === open.view.id)
      this.#history = { ...this.#history, deck: saved ?? open.deck, saveFailed: saved === null };
    this.#changed();
    if (saved) await this.load();
  }

  /** A version's Showcase; closing it comes back to the row's History button. */
  #openVersion(at: number): void {
    const open = this.#history;
    const isCard = (id: string): boolean => currentCardsById().has(id);
    const shown = open && versionShowcaseOf(open, at, { lang: artLanguageNow(), isCard });
    if (!shown) return;
    const key = open.view.id;
    const data = showcaseFromStats(shown.deck, key, this.#st.data, shown.asPlayed, `history:${key}`);
    this.#deps.host.leave(SCENES.deckCheck, data);
  }

  /**
   * Folds the games again, then brings `stop` (the row they are on now) into view, focused for the keys; the first of
   * `fallbacks` the page has, when it is not there.
   */
  async #readThenShow(stop: string, ...fallbacks: readonly string[]): Promise<void> {
    await this.load();
    if (this.#deps.alive()) await this.#show(stop, ...fallbacks);
  }

  async #show(stop: string, ...fallbacks: readonly string[]): Promise<void> {
    if (!(await this.#deps.afterDraw())) return;
    const shown = [stop, ...fallbacks].find((key) => this.#deps.focus.has(key)) ?? stop;
    if (this.#deps.byKeys()) return this.#deps.focus.focusKey(shown);
    const page = this.#deps.page();
    if (page) revealListStop(page, shown);
  }

  /** Opens a record's game in Game review (Past games); its Back comes back here, to the same tab. */
  #openGame(gameId: string): void {
    this.#deps.host.leave(SCENES.pastGames, {
      gameId,
      from: SCENES.playerStats,
      backData: { ...this.#st.data, tab: mem.tab },
    } satisfies PastGamesSceneData);
  }
}
