/**
 * Take your seats' screen, for its routed page: the state (`SeatsStore`), the presses (`SeatsActions`), the filters' fold
 * and areas, the glyphs and the pictures held, and the page model each draw builds (a full build when the store changed, a
 * light one when only the hover or the focus moved: the detail panel, the paging glyphs and the key hints). The page owns the
 * visit, the focus service and the DOM; this owns what the screen decides.
 */
import type { Deck } from "@mc/content";
import { PackLeases } from "../../art/pack-art.js";
import type { SeatsHintsModel, SeatsPageModel } from "../../components/seats/seats.types.js";
import type { ControlGlyphs } from "../../dom/control-glyphs.js";
import type { ScreenHost } from "../../services/screen-host.js";
import type { SeatsStore } from "../../shared/stores/seats.store.js";
import type { AfterDraw } from "../../view/draw-waiters.js";
import type { FocusTarget } from "../../view/focus-areas.js";
import { pruneSeats } from "../../view/setup-draft.js";
import type { SeatsData } from "../seats.js";
import { SeatsActions, type SeatsHost } from "./seats-actions.js";
import { cancelSeats } from "./seats-cancel.js";
import { FilterAreas } from "./seats-filter-areas.js";
import { goBack, goToTableSetup, unresolvedConflictsOf } from "./seats-flow.js";
import { hintsModelOf } from "./seats-hints-model.js";
import { deckIdOfStop, focusOrderOf } from "./seats-order.js";
import { buildSeatsPage, type PageBuild } from "./seats-page-model.js";
import { pagingGlyphsOf } from "./seats-paging.js";
import { detailModelOf } from "./seats-table-model.js";

export interface SeatsScreenDeps {
  readonly host: ScreenHost;
  readonly store: SeatsStore;
  readonly glyphs: ControlGlyphs;
  readonly target: FocusTarget;
  /** Resolves true once the next draw has settled and its stops are the page's, false once the page has gone before it. */
  readonly afterDraw: AfterDraw;
  readonly size: () => { readonly width: number; readonly height: number };
  /** What is typed in the search field now (its debounce lags behind the keys), or null. */
  readonly typed: () => string | null;
  /** The search field, to put the caret in. */
  readonly focusSearch: () => void;
  readonly scroller: () => HTMLElement | null;
  /** The roster's paging of a shelf (LT / RT): the first card now in view, or null. */
  readonly pageShelf: (shelfId: string, direction: 1 | -1) => string | null;
}

export class SeatsScreen {
  readonly actions: SeatsActions;
  readonly areas: FilterAreas;
  readonly leases = new PackLeases();
  readonly #deps: SeatsScreenDeps;
  readonly #backTo: SeatsData["backTo"] | null;
  /** The deck to seat in the active seat once the saved decks are read (`SeatsData.focusDeckId`), until then. */
  #arriving: string | null;
  #leaving = false;
  /** The last full build, which a light refresh patches. */
  build: PageBuild | null = null;
  #page: SeatsPageModel | null = null;
  /** Whether the last full build put the chips behind the Filters button. */
  #behind = false;

  constructor(deps: SeatsScreenDeps, data: SeatsData) {
    this.#deps = deps;
    this.#backTo = data.backTo ?? null;
    this.#arriving = data.focusDeckId ?? null;
    const st = deps.store.st;
    st.draft = data.draft;
    st.book.savedDecks = data.seedDecks ?? [];
    this.areas = new FilterAreas(deps.host, () => this.#changed());
    const hooks: SeatsHost = {
      rebuild: () => this.#changed(),
      back: () => this.back(),
      goToTableSetup: () => {
        if (this.#leave()) goToTableSetup(deps.host, deps.store.st.draft);
      },
      leave: () => void this.#leave(),
      toggleFilters: () => this.toggleFilters(),
      focusSearchField: () => void deps.afterDraw().then((drawn) => drawn && deps.host.alive() && deps.focusSearch()),
      focusedKey: () => deps.target.focused,
      size: deps.size,
      returnTrip: () => ({ draft: deps.store.st.draft, ...(this.#backTo ? { backTo: this.#backTo } : {}) }),
    };
    this.actions = new SeatsActions(deps.host, st, hooks);
  }

  get leaving(): boolean {
    return this.#leaving;
  }

  #changed(): void {
    this.#deps.store.changed();
  }

  /** The screen is leaving: later presses do nothing. False when it already was. */
  #leave(): boolean {
    if (this.#leaving) return false;
    this.#leaving = true;
    return true;
  }

  back(): void {
    const st = this.#deps.store.st;
    if (this.#leave()) goBack(this.#deps.host, st.draft, st.book.savedDecks, this.#backTo);
  }

  toggleFilters(): void {
    this.areas.toggle(this.#deps.target, () => this.#changed(), this.#deps.afterDraw);
  }

  /** Y / B between the filters and the list: focus moves, and B scrolls the list to its start. */
  jumpAreas(fromBack: boolean): void {
    this.areas.jump(this.#deps.target, fromBack, this.#deps.scroller(), () => this.#changed(), this.#deps.afterDraw);
  }

  /** B / Escape (`seats-cancel.ts`): the first step that applies. */
  cancel(): void {
    cancelSeats({
      st: this.#deps.store.st,
      focused: this.#deps.target.focused,
      areas: this.areas.areas,
      rebuild: () => this.#changed(),
      jumpToFilters: () => this.jumpAreas(true),
      drillOut: () => this.actions.drillOut(),
      back: () => this.back(),
    });
  }

  /** LT / RT: pages the shelf row focus is in, as its chevron would, and moves focus to the first card in view. */
  pageRow(direction: 1 | -1): void {
    const shelfId = this.build?.shelfOfKey.get(this.#deps.target.focused ?? "");
    const first = shelfId === undefined ? null : this.#deps.pageShelf(shelfId, direction);
    if (first !== null) this.#deps.target.focusKey(first);
    this.#deps.store.lightChanged();
  }

  /** The focus moved: the detail panel follows it, and moving off the open tip's own "i" (and its link) shuts the tip. */
  focusChanged(key: string | null): void {
    const st = this.#deps.store.st;
    st.focusDeckId = key === null ? null : deckIdOfStop(key);
    this.#deps.store.lightChanged();
    if (
      st.tipAspect !== null &&
      key !== null &&
      key !== `hero-chip-info:${st.tipAspect}` &&
      key !== "aspect-tip-link"
    ) {
      st.tipAspect = null;
      this.#changed();
    }
  }

  /** The mouse is over a hero tile of this deck (or none): the detail panel explains it. */
  hover(deckId: string | null): void {
    const st = this.#deps.store.st;
    if (deckId === st.hoverDeckId) return;
    st.hoverDeckId = deckId;
    this.#deps.store.lightChanged();
  }

  /** The heading and key hints: the Y word follows where focus is now. */
  #hintsNow(): SeatsHintsModel {
    return hintsModelOf({
      glyphs: this.#deps.glyphs,
      activeSeat: this.#deps.store.st.draft.activeSeatIndex,
      focused: this.#deps.target.focused,
      areas: this.areas.areas,
      padMode: this.areas.pad.padMode,
    });
  }

  /** LT before and RT after the focused shelf's row, on a pad only. */
  #pagingOf(): Pick<SeatsPageModel["roster"], "pagingHintShelf" | "pagingGlyphs"> {
    const shelfId = this.build?.shelfOfKey.get(this.#deps.target.focused ?? "");
    const glyphs = shelfId === undefined ? null : pagingGlyphsOf(this.#deps.glyphs.snapshot);
    return glyphs
      ? { pagingHintShelf: shelfId ?? null, pagingGlyphs: glyphs }
      : { pagingHintShelf: null, pagingGlyphs: null };
  }

  /** The full page model from the state (a resize, a pick, a filter, a verdict from a worker). */
  fullModel(width: number, height: number): SeatsPageModel {
    const st = this.#deps.store.st;
    this.leases.begin();
    st.book.draft = st.draft;
    const options = st.book.deckOptions();
    st.draft = pruneSeats(st.draft, new Set(options.map((o) => o.deck.id as string)), options[0]?.deck.id as string);
    st.book.draft = st.draft;
    st.book.ranking = st.search.ranking;
    st.book.folded = st.folded;
    st.search.sync(options, st.draft.heroFilter.text);
    const behindButton = this.areas.pad.behindButton(width);
    this.#behind = behindButton;
    const folded = this.areas.pad.folded(width);
    this.areas.folded = folded;
    const built = buildSeatsPage({
      st,
      leases: this.leases,
      glyphs: this.#deps.glyphs,
      width,
      height,
      phone: this.actions.phone(),
      behindButton,
      folded,
      typed: this.#deps.typed(),
      paging: this.#pagingOf(),
      hints: () => this.#hintsNow(),
    });
    this.build = built;
    this.#page = built.page;
    return built.page;
  }

  /** The last full model with the parts that follow the hover and the focus read again; nothing is composed. */
  lightModel(): SeatsPageModel | null {
    const page = this.#page;
    if (!page) return null;
    const { book, draft } = this.#deps.store.st;
    const st = this.#deps.store.st;
    const detail = detailModelOf(draft, book.deckOptions(), book.insightsNow(), st.hoverDeckId ?? st.focusDeckId);
    const roster = { ...page.roster, ...this.#pagingOf() };
    this.#page = { ...page, detail, roster, hints: page.wide ? this.#hintsNow() : null };
    return this.#page;
  }

  /** The order of the page's stops for the last full build, and the filters and the list as two areas of it. */
  orderOf(): readonly string[] {
    const page = this.#page;
    const build = this.build;
    if (!page || !build) return [];
    const chips = this.areas.folded ? [] : page.filters.chips;
    const { order, areas } = focusOrderOf({
      keys: build.keys,
      chipIds: chips.map((chip) => chip.id),
      infoChipIds: new Set(chips.filter((chip) => chip.info).map((chip) => chip.id)),
      narrow: !build.wide,
      filtersToggle: this.#behind,
      teamToggle: page.team != null,
      hasNotice: build.conflicts > 0,
      tipAspect: page.filters.tipChipId?.slice("aspect:".length) ?? null,
    });
    this.areas.areas = areas;
    return order;
  }

  /** The saved decks arrived: a clash still open (Deck check's Start game with one) opens its sheet once. */
  decksLoaded(decks: readonly Deck[], promptConflicts: boolean): void {
    const st = this.#deps.store.st;
    st.book.savedDecks = decks;
    this.#changed();
    // Back from building or importing the Tinkerer's deck (#1558): it takes this seat, once.
    const arriving = this.#arriving;
    this.#arriving = null;
    if (arriving !== null) this.actions.seatArrived(arriving);
    if (promptConflicts && unresolvedConflictsOf(st.draft, st.book.deckOptions()).length > 0)
      this.actions.openConflictSheet();
  }

  destroy(): void {
    this.leases.dispose();
  }
}
