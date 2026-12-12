/**
 * The Trophy Room's decisions, off the routed page (`mc-trophy-room-route`): every `mc-trophy-room` press, the sort and the
 * open families, the filters, the achievement sheet, and the focus moves the pad and keyboard make (a screenful, a family's
 * heading, Home / End). It reads and writes `TrophyRoomStore` and leaves through the visit's `ScreenHost`, so a press after
 * the player left goes nowhere. A focus asked for after a change waits for the draw that shows it (`afterDraw`).
 */
import type { TrophyRoomEventDetail } from "../../components/trophy-room/shared/trophy-room-events.types.js";
import type { ControlGlyphs } from "../../dom/control-glyphs.js";
import { rememberTrophyRoomView } from "../../platform/trophy-room-view.js";
import { ACHIEVEMENTS, ACHIEVEMENT_FAMILIES, type AchievementFamily } from "../../progression/achievements.js";
import type { ScreenHost } from "../../services/screen-host.js";
import type { TrophyRoomStore } from "../../shared/stores/trophy-room.store.js";
import type { AfterDraw } from "../../view/draw-waiters.js";
import { familyTarget, pageTarget } from "../../view/focus-list.js";
import { isTrophySearch, type TrophySort, type TrophyView } from "../../view/trophy-room-model.js";
import { SCENES } from "../keys.js";
import type { PlayerStatsData } from "../player-stats.js";
import { keyOfAchievementRow, keyOfTrophyRow } from "./trophy-room-keys.js";
import { allExpanded, buildTrophyRoomPage, type TrophyRoomPageBuild } from "./trophy-room-page-model.js";
import type { TrophySearch } from "./trophy-search.js";

/** The page's focus, as the flow moves it. */
export interface TrophyFocus {
  readonly focused: () => string | null;
  readonly focusKey: (key: string) => void;
}

export interface TrophyRoomFlowDeps {
  readonly host: ScreenHost;
  readonly store: TrophyRoomStore;
  readonly focus: TrophyFocus;
  readonly afterDraw: AfterDraw;
  /** The search worker's side: asked on each new text, told what each draw listed, read for its last answer. */
  readonly search: Pick<TrophySearch, "request" | "sync" | "ids" | "rankedFor">;
  /** The list reads from its top on the next draw (a new search). */
  readonly resetScroll?: () => void;
}

export class TrophyRoomFlow {
  readonly #deps: TrophyRoomFlowDeps;

  constructor(deps: TrophyRoomFlowDeps) {
    this.#deps = deps;
  }

  get #st() {
    return this.#deps.store.st;
  }

  /** Whether an achievement's sheet is up. */
  get sheetOpen(): boolean {
    return this.#st.open !== null;
  }

  /** The page's model from the achievements and the state; a sheet whose achievement is no longer listed closes. */
  build(size: { readonly width: number; readonly height: number }, glyphs: ControlGlyphs): TrophyRoomPageBuild {
    const st = this.#st;
    const search = this.#deps.search;
    const build = buildTrophyRoomPage({
      size,
      view: st.view,
      query: st.query,
      ranking: search.ids ? { ids: search.ids, current: search.rankedFor === st.query } : null,
      filtersOpen: st.filtersOpen,
      openId: st.open,
      glyphs,
    });
    search.sync(build.statuses, st.query);
    st.rows = build.rows;
    if (!build.sheetRow) st.open = null;
    return build;
  }

  heard(detail: TrophyRoomEventDetail): void {
    switch (detail.type) {
      case "back":
        return this.back();
      case "stats":
        return this.openStats();
      case "filters-toggle":
        return this.toggleFilters();
      case "expand-all":
        return this.expandAll();
      case "sort":
        return this.#setView({ ...this.#st.view, sort: detail.sort satisfies TrophySort });
      case "direction":
        return this.#setView({ ...this.#st.view, descending: detail.descending });
      case "hide-earned":
        return this.#setView({ ...this.#st.view, hideEarned: !this.#st.view.hideEarned });
      case "search":
        return this.search(detail.text);
      case "family":
        return this.#toggleFamily(detail.id);
      case "achievement":
        if (this.#st.open === null) this.#openSheet(detail.id);
        return;
      case "close":
        return this.closeSheet();
    }
  }

  /** The search field took new text: the list shows its matches, from the top. */
  search(text: string): void {
    const st = this.#st;
    if (text === st.query) return;
    st.query = text;
    // The worker ranks off the main thread; its answer draws the list again (`TrophySearch`).
    this.#deps.search.request(text);
    this.#deps.resetScroll?.();
    this.#deps.store.changed();
  }

  back(): void {
    this.#deps.host.leave(SCENES.title);
  }

  /** B or Escape: an open sheet closes first, then the room is left. */
  cancel(): void {
    if (this.#st.open !== null) this.closeSheet();
    else this.back();
  }

  openStats(): void {
    if (this.#st.open !== null) return;
    this.#deps.host.leave(SCENES.playerStats, { from: SCENES.trophyRoom } satisfies PlayerStatsData);
  }

  /** Y (and the Inspect key) shows or folds the filters: no row here has anything else to inspect. */
  inspect(): boolean {
    if (this.#st.open === null) this.toggleFilters();
    return true;
  }

  /** R3 (and the Expand key) opens every family, or folds them all once every one is open; not while a search lists. */
  expand(): void {
    if (this.#st.open === null && !isTrophySearch(this.#st.query)) this.expandAll();
  }

  toggleFilters(): void {
    this.#st.filtersOpen = !this.#st.filtersOpen;
    this.#deps.store.changed();
  }

  expandAll(): void {
    const view = this.#st.view;
    this.#setExpanded(allExpanded(view) ? new Set() : new Set(ACHIEVEMENT_FAMILIES.map((f) => f.id)));
  }

  focusChanged(key: string | null): void {
    if (key?.startsWith("row:")) this.#st.lastRow = key;
  }

  /** PageUp / PageDown: focus moves a screenful of rows (`listHeight`, the list's own height in pixels). */
  pageFocus(direction: 1 | -1, listHeight: number): void {
    if (this.#st.open !== null) return;
    const step = Math.max(1, Math.floor((listHeight || 300) / 70) - 1);
    this.#focusRow(pageTarget(this.#rowIndexes(), this.#focusedIndex(), direction, step));
  }

  /** LB / RB: the next family's heading; back, this family's heading, then the previous. */
  jumpFamily(direction: 1 | -1): void {
    if (this.#st.open !== null) return;
    const headings: number[] = [];
    this.#st.rows.forEach((row, index) => {
      if (row.kind === "section") headings.push(index);
    });
    this.#focusRow(familyTarget(headings, this.#focusedIndex(), direction));
  }

  homeEnd(edge: "home" | "end"): void {
    const all = this.#rowIndexes();
    this.#focusRow(edge === "home" ? all[0] : all.at(-1));
  }

  closeSheet(): void {
    const st = this.#st;
    st.open = null;
    this.#deps.store.changed();
    void this.#deps.afterDraw().then((drawn) => {
      if (drawn && st.focusOnClose && st.lastRow) this.#deps.focus.focusKey(st.lastRow);
    });
  }

  #openSheet(id: string): void {
    const st = this.#st;
    const key = keyOfAchievementRow(id);
    st.focusOnClose = this.#deps.focus.focused() === key;
    st.lastRow = key;
    st.open = id;
    this.#deps.store.changed();
  }

  #setView(view: TrophyView): void {
    this.#st.view = view;
    rememberTrophyRoomView(view);
    this.#deps.store.changed();
  }

  /**
   * Opens or folds families. Stops are keyed by what they show, so focus stays on its row while others come and go; a
   * focused achievement folded away hands focus to its family's heading.
   */
  #setExpanded(expanded: ReadonlySet<AchievementFamily>): void {
    const focused = this.#deps.focus.focused();
    // A pack's own achievement (`pack:<id>/<name>`) is not in ACHIEVEMENTS: it always sits in Mods.
    const family: AchievementFamily | undefined =
      focused === null
        ? undefined
        : (ACHIEVEMENTS.find((a) => keyOfAchievementRow(a.id) === focused)?.family ??
          (focused.startsWith(keyOfAchievementRow("pack:")) ? "mods" : undefined));
    this.#setView({ ...this.#st.view, expanded });
    if (family !== undefined && !expanded.has(family))
      void this.#deps.afterDraw().then((drawn) => {
        if (drawn) this.#deps.focus.focusKey(`sec:${family}`);
      });
  }

  #toggleFamily(id: AchievementFamily): void {
    const expanded = new Set(this.#st.view.expanded);
    if (!expanded.delete(id)) expanded.add(id);
    this.#setExpanded(expanded);
  }

  /** Every list row's index: headings and achievements, all of them stops. */
  #rowIndexes(): number[] {
    return this.#st.rows.map((_, index) => index);
  }

  #focusRow(index: number | undefined): void {
    const row = index === undefined ? undefined : this.#st.rows[index];
    if (row && this.#st.open === null) this.#deps.focus.focusKey(keyOfTrophyRow(row));
  }

  /** The list index of the focused stop, or null when focus is on the bar, Back or nowhere. */
  #focusedIndex(): number | null {
    const key = this.#deps.focus.focused();
    const index = this.#st.rows.findIndex((row) => keyOfTrophyRow(row) === key);
    return index === -1 ? null : index;
  }
}
