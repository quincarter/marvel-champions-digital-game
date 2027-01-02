/**
 * Past games' decisions, off the routed page (`mc-past-games-route`): every `mc-past-games` press (Back, the tabs, a row, the
 * details' actions, the phone popup's close), the search text, the focus moves the pad and keyboard make, and the screen's
 * own saying at the foot. It reads and writes `PastGamesStore` and leaves through the visit's `ScreenHost`, so a press after
 * the player left goes nowhere. A focus asked for after a change waits for the draw that shows it (`afterDraw`).
 *
 * "Remove from history" (#1159) is one sheet (`st.removal`): one game's question, or the filters of several with a live
 * preview; confirming deletes through `deps.saves` and reads the saves again.
 *
 * Each action runs against the epoch it began in (`current`): Back bumps it, so a Share or Export still running stands down
 * rather than say or draw anything for a screen that has gone.
 */
import { assignedDeckNamesNow, hasAssignedDecks } from "../../view/assigned-decks-now.js";
import { latestOnly } from "../../view/latest-only.js";
import type { PastGamesEventDetail } from "../../components/past-games/shared/past-games-events.types.js";
import type { ControlGlyphs } from "../../dom/control-glyphs.js";
import type { PictureLeases } from "../../dom/picture-leases.js";
import type { SaveMeta } from "../../engine/game-storage.js";
import { defaultFaceFor } from "../../art/art-source.js";
import type { ScreenHost } from "../../services/screen-host.js";
import type { PastGamesStore } from "../../shared/stores/past-games.store.js";
import type { AfterDraw } from "../../view/draw-waiters.js";
import { cardInPacks } from "../../view/game-label-names.js";
import { tPlural, t } from "../../i18n/translate.js";
import { PAST_GAME_NAMES } from "../../view/game-label-names.js";
import {
  PAST_GAME_FILTERS,
  pastGameRowsOf,
  type AssignedDeckNames,
  type PastGameFilter,
  type PastGameRow,
} from "../../view/past-games-model.js";
import { SCENES } from "../keys.js";
import { PastGamesActions } from "./past-games-actions.js";
import { buildPastGamesPage, type Busy, type PastGamesPageBuild } from "./past-games-page-model.js";
import { dayBefore, newRemoval, removableRowsOf, removalSavesOf, type PastGamesRemoval } from "./past-games-removal.js";

/** How far a page (Page Up / Down, a shoulder button) scrolls, as a share of the scroller's height. */
const PAGE = 0.85;

/** The page's focus, as the flow moves it. */
export interface PastGamesFocus {
  readonly focusKey: (key: string) => void;
}

/** What the flow needs of the drawn page: its scrollers, and the row to bring to the middle. */
export interface PastGamesPageHandle {
  readonly listScroller: HTMLElement | null;
  readonly detailsScroller: HTMLElement | null;
  centerRow(id: string): void;
}

export interface PastGamesFlowDeps {
  readonly host: ScreenHost;
  readonly store: PastGamesStore;
  readonly focus: PastGamesFocus;
  readonly afterDraw: AfterDraw;
  /** The drawn page, or null before one is. */
  readonly page: () => PastGamesPageHandle | null;
  /** Runs `fn` after `ms` while the visit lasts. */
  readonly later: (fn: () => void, ms: number) => void;
  /** The saved games: "Remove from history" deletes finished ones (`SessionStore.deleteSaves`) and reads the list again. */
  readonly saves: {
    readonly delete: (gameIds: readonly string[]) => Promise<number>;
    readonly list: () => Promise<readonly SaveMeta[]>;
    /** Every game id the campaign logs hold: a campaign game outside them is kept by "Remove from history". */
    readonly folded: () => Promise<ReadonlySet<string>>;
  };
  /** The clock, for the "older than" presets. */
  readonly now?: () => number;
}

/** The input device at a draw: the pad is in use; a Steam pad's keyboard hint. */
export interface PastGamesDevice {
  readonly pad: boolean;
  readonly steam: boolean;
}

export class PastGamesFlow {
  readonly #deps: PastGamesFlowDeps;
  #epoch = 0;
  #assignedDeck: AssignedDeckNames | undefined;
  /** The latest read of the moved games' deck names: an older one that answers late writes nothing. */
  #namesRead: Promise<void> = Promise.resolve();
  /** The lists of saves: one still waiting for the names never replaces a newer one. */
  readonly #lists = latestOnly();
  readonly #actions: PastGamesActions;

  constructor(deps: PastGamesFlowDeps) {
    this.#deps = deps;
    this.#actions = new PastGamesActions({
      host: deps.host,
      current: (visit) => this.#current(visit),
      visit: () => this.#epoch,
      leaving: () => this.#st.leaving,
      busy: () => this.#st.busy,
      setBusy: (busy, visit = this.#epoch) => this.#setBusy(busy, visit),
      say: (text, ms) => this.#say(text, ms),
      sayIn: (visit, text, ms) => {
        if (this.#current(visit)) this.#say(text, ms);
      },
      rows: () => this.#st.rows,
      stopResizing: () => {
        this.#st.resizeStopped = true;
      },
      resumeResizing: (visit) => {
        if (this.#current(visit)) this.#st.resizeStopped = false;
      },
    });
  }

  get #st() {
    return this.#deps.store.st;
  }

  /** True while `visit` is still this flow's epoch and the screen is neither leaving nor gone. */
  #current(visit: number): boolean {
    return this.#deps.host.alive() && !this.#st.leaving && this.#epoch === visit;
  }

  /** Whether a phone's popup is up. */
  get popupOpen(): boolean {
    return this.#st.popupOpen;
  }

  /** The page's model from the saves and the state; a picked game no longer listed is forgotten. */
  build(
    size: { readonly width: number; readonly height: number },
    leases: PictureLeases,
    glyphs: ControlGlyphs,
    device: PastGamesDevice,
  ): PastGamesPageBuild {
    const st = this.#st;
    const build = buildPastGamesPage({
      size,
      saves: st.saves,
      filter: st.kept.filter,
      query: st.kept.query,
      selectedId: st.kept.selectedId,
      busy: st.busy,
      status: st.status && st.status.until > Date.now() ? st.status.text : "",
      fromStats: st.backTo?.from === SCENES.playerStats,
      steam: device.steam,
      pad: device.pad,
      leases,
      glyphs,
      removal: st.removal,
      folded: st.folded,
      assignedDeck: this.#assignedDeck,
    });
    if (build.dropSelection) st.kept.selectedId = null;
    st.rows = build.rows;
    st.popupOpen = build.popup;
    st.records.clear();
    for (const [id, card] of build.records) st.records.set(id, card);
    return build;
  }

  /** The saves are read: draw them, and bring a linked game to the middle of the list once its row is drawn. */
  loaded(saves: readonly SaveMeta[]): void {
    if (this.#st.leaving) return;
    const isLatest = this.#lists.next();
    // Games moved to a deck are listed under its name from the first draw: a search for that deck, kept from the last
    // visit, would otherwise find nothing and forget the picked game.
    if (!hasAssignedDecks()) return this.#show(saves);
    const visit = this.#epoch;
    void this.#readAssigned().then(() => {
      if (this.#current(visit) && isLatest()) this.#show(saves);
    });
  }

  /** Reads the names again: a pack loaded or removed, or a sync, can change which deck moved games count in. */
  async refreshNames(): Promise<void> {
    const visit = this.#epoch;
    await this.#readAssigned();
    if (this.#current(visit)) this.#deps.store.changed();
  }

  #show(saves: readonly SaveMeta[]): void {
    const st = this.#st;
    st.saves = saves;
    this.#deps.store.changed();
    void this.#deps.afterDraw().then((drawn) => {
      if (drawn) this.#revealSelected();
    });
    void this.#readFolded();
  }

  /** Names the decks games were moved to; a read that fails leaves each row with its own record. */
  #readAssigned(): Promise<void> {
    const visit = this.#epoch;
    const read: Promise<void> = assignedDeckNamesNow().then((names) => {
      // A newer read was asked for meanwhile: wait for its answer instead.
      if (read !== this.#namesRead) return this.#namesRead;
      if (this.#current(visit)) this.#assignedDeck = names;
    });
    this.#namesRead = read;
    return read;
  }

  /** Reads which games the campaign logs hold; unread (or failed) leaves campaign games out of every removal. */
  async #readFolded(): Promise<void> {
    const visit = this.#epoch;
    try {
      const folded = await this.#deps.saves.folded();
      if (!this.#current(visit)) return;
      this.#st.folded = folded;
    } catch {
      return;
    }
    this.#deps.store.changed();
  }

  /** Scrolls a linked game (`revealId`) to the middle of the list, once its row exists. */
  #revealSelected(): void {
    const st = this.#st;
    const id = st.revealId;
    if (!id) return;
    st.revealId = null;
    if (st.rows.some((row) => row.id === id)) this.#deps.page()?.centerRow(id);
  }

  heard(detail: PastGamesEventDetail): void {
    if (this.#st.leaving) return;
    switch (detail.type) {
      case "back":
        return this.back();
      case "open-file":
        return void this.#actions.openFile();
      case "export-tracker":
        return void this.#actions.exportTracker();
      case "filter":
        return this.setFilter(detail.filter);
      case "select": {
        const row = this.#st.rows.find((r) => r.id === detail.id);
        if (row && !this.#st.popupOpen) this.#select(row);
        return;
      }
      case "close":
        return this.closePopup();
      case "action": {
        const row = this.#st.rows.find((r) => r.id === detail.id);
        if (!row) return;
        if (detail.action === "remove") return this.#askRemove(newRemoval("one", row.id));
        this.#actions.act(row, detail.action);
        return;
      }
      case "remove-open":
        return this.#askRemove(newRemoval("many"));
      case "remove-toggle":
        return this.#toggleRemoval(detail.group, detail.value);
      case "remove-day":
        return this.#dayRemoval(detail.edge, detail.day);
      case "remove-older":
        return this.#olderRemoval(detail.days);
      case "remove-confirm":
        return void this.#confirmRemoval();
      case "remove-cancel":
        return this.#closeRemoval();
    }
  }

  /** Every listed game, whatever the tab and the search: the removal sheet's candidates. */
  #candidates(): readonly PastGameRow[] {
    return removableRowsOf(pastGameRowsOf(this.#st.saves ?? [], PAST_GAME_NAMES, "all"), this.#st.folded);
  }

  #askRemove(removal: PastGamesRemoval): void {
    const st = this.#st;
    // Nothing starts while an action runs, and one question at a time.
    if (st.busy || st.removal) return;
    st.removal = removal;
    this.#deps.store.changed();
    void this.#deps.afterDraw().then((drawn) => {
      if (drawn) this.#deps.focus.focusKey("remove:cancel");
    });
  }

  #toggleRemoval(group: "platform" | "device", value: string): void {
    const removal = this.#st.removal;
    if (!removal || removal.busy) return;
    const chosen = group === "platform" ? removal.platforms : removal.devices;
    if (!chosen.delete(value)) chosen.add(value);
    this.#deps.store.changed();
    this.#refocus(`remove:${group}:${value}`);
  }

  #dayRemoval(edge: "from" | "to", day: string): void {
    const removal = this.#st.removal;
    if (!removal || removal.busy) return;
    removal[edge] = day;
    if (edge === "to") removal.older = null;
    this.#deps.store.changed();
  }

  /** A preset names a "to" day that many days back; pressed again it clears it. */
  #olderRemoval(days: number): void {
    const removal = this.#st.removal;
    if (!removal || removal.busy) return;
    const on = removal.older === days;
    removal.older = on ? null : days;
    removal.to = on ? "" : dayBefore((this.#deps.now ?? Date.now)(), days);
    this.#deps.store.changed();
    this.#refocus(`remove:older:${days}`);
  }

  /** The redraw rebuilds the sheet's controls: the ring goes back to the one just pressed. */
  #refocus(key: string): void {
    void this.#deps.afterDraw().then((drawn) => {
      if (drawn) this.#deps.focus.focusKey(key);
    });
  }

  #closeRemoval(): void {
    const st = this.#st;
    const removal = st.removal;
    if (!removal || removal.busy) return;
    st.removal = null;
    this.#deps.store.changed();
    this.#refocus(removal.mode === "one" ? "action:remove" : "remove-open");
  }

  /**
   * Deletes the games the sheet says (the engine's `deleteSaves`: their records go, so stats and every synced device lose
   * them), reads the saves again and says how many went. A failure keeps the sheet up with the reason.
   */
  async #confirmRemoval(): Promise<void> {
    const st = this.#st;
    const removal = st.removal;
    if (!removal || removal.busy) return;
    const ids = removalSavesOf(removal, this.#candidates()).map((save) => save.id);
    if (ids.length === 0) return;
    const visit = this.#epoch;
    removal.busy = true;
    removal.error = "";
    this.#deps.store.changed();
    let deleted: number;
    let saves: readonly SaveMeta[];
    try {
      deleted = await this.#deps.saves.delete(ids);
      saves = await this.#deps.saves.list();
    } catch (cause) {
      if (!this.#current(visit)) return;
      // A partial failure may have deleted some games: read the list again so the counts are not stale.
      const left = await this.#deps.saves.list().catch(() => null);
      if (!this.#current(visit)) return;
      if (left) {
        this.#lists.next();
        st.saves = left;
      }
      removal.busy = false;
      removal.error = t("pastGames.remove.failed", { reason: cause instanceof Error ? cause.message : String(cause) });
      this.#deps.store.changed();
      return;
    }
    if (!this.#current(visit)) return;
    st.removal = null;
    this.#lists.next();
    st.saves = saves;
    this.#deps.store.changed();
    this.#say(tPlural("pastGames.removed", deleted));
    this.#refocus(removal.mode === "one" ? "filter:all" : "remove-open");
  }

  /** The search box's text changed. */
  search(value: string): void {
    const kept = this.#st.kept;
    if (value === kept.query) return;
    kept.query = value;
    this.#resetScroll();
    this.#deps.store.changed();
  }

  back(): void {
    const st = this.#st;
    if (st.leaving) return;
    // A replay being put on the board (Watch, or a picked file) is not walked away from: once it is installed on the session
    // only the board's own shutdown takes it down, and a Title fade already running would swallow the board's start.
    if (st.busy?.action === "watch") return;
    // Anything else still waiting (a Share, an Export) stands down from here, not from the fade's end, and nothing new
    // starts during the fade.
    st.leaving = true;
    this.#epoch += 1;
    const back = st.backTo;
    st.backTo = null;
    if (back) this.#deps.host.leave(back.from, back.backData);
    else this.#deps.host.leave(SCENES.title);
  }

  /** B / Escape: closes the phone's popup first, then leaves. */
  cancel(): void {
    if (this.#st.removal) return this.#closeRemoval();
    if (this.#st.popupOpen) return this.closePopup();
    this.back();
  }

  closePopup(): void {
    const kept = this.#st.kept;
    const id = kept.selectedId;
    kept.selectedId = null;
    this.#deps.store.changed();
    void this.#deps.afterDraw().then((drawn) => {
      if (drawn && id) this.#deps.focus.focusKey(`game:${id}`);
    });
  }

  #select(row: PastGameRow): void {
    this.#st.kept.selectedId = row.id;
    this.#deps.store.changed();
    void this.#deps.afterDraw().then((drawn) => {
      if (drawn) this.#deps.focus.focusKey("action:watch");
    });
  }

  setFilter(filter: PastGameFilter): void {
    const kept = this.#st.kept;
    if (filter === kept.filter) return;
    kept.filter = filter;
    this.#resetScroll();
    this.#deps.store.changed();
    void this.#deps.afterDraw().then((drawn) => {
      if (drawn) this.#deps.focus.focusKey(`filter:${filter}`);
    });
  }

  /** LB / RB and the zone keys: the next or previous tab (none under the phone's popup). */
  stepFilter(direction: 1 | -1): void {
    if (this.#st.popupOpen || this.#st.removal) return;
    const at = PAST_GAME_FILTERS.indexOf(this.#st.kept.filter);
    this.setFilter(PAST_GAME_FILTERS[(at + direction + PAST_GAME_FILTERS.length) % PAST_GAME_FILTERS.length]!);
  }

  /** A hold on a card picture: its Inspect sheet, over this screen. */
  inspect(cardId: string, face: unknown): void {
    const card = this.#st.records.get(cardId) ?? cardInPacks(undefined, cardId);
    if (card) this.#deps.host.launch(SCENES.inspect, { card: { cardId, face: face ?? defaultFaceFor(card) } });
  }

  focusChanged(key: string | null): void {
    this.#st.focusKey = key;
  }

  /** The scroller the stick and the Page keys move: the details', or the list (never under the phone's popup). */
  activeScroller(): HTMLElement | null {
    const page = this.#deps.page();
    if (this.#st.removal) return null;
    if (this.#st.popupOpen || (this.#st.focusKey?.startsWith("action:") ?? false)) return page?.detailsScroller ?? null;
    return page?.listScroller ?? null;
  }

  pageScroll(direction: 1 | -1): void {
    const scroller = this.activeScroller();
    scroller?.scrollBy({ top: direction * scroller.clientHeight * PAGE });
  }

  homeEnd(edge: "home" | "end"): void {
    this.activeScroller()?.scrollTo({ top: edge === "home" ? 0 : Number.MAX_SAFE_INTEGER });
  }

  /** Where the list was left, to put it back when the page is made again. */
  listMoved(top: number): void {
    this.#st.kept.listTop = top;
  }

  /** Puts the list back where it was left, or at its top when a new filter or search reset it. Returns whether to listen. */
  placeList(scroller: HTMLElement | null, alreadyListening: boolean): boolean {
    const st = this.#st;
    if (!scroller) return false;
    if (st.listFromTop) {
      scroller.scrollTop = 0;
      st.listFromTop = false;
    }
    if (alreadyListening) return false;
    scroller.scrollTop = st.kept.listTop;
    return true;
  }

  /** Says something at the foot of the screen for a while: a link copied, or why an action failed. */
  #say(text: string, ms = 4000): void {
    if (!this.#deps.host.alive()) return;
    const st = this.#st;
    const status = { text, until: Date.now() + ms };
    st.status = status;
    this.#deps.store.changed();
    this.#deps.later(() => {
      if (st.status !== status) return;
      st.status = null;
      this.#deps.store.changed();
    }, ms);
  }

  /** Sets what is running, for `visit` only. */
  #setBusy(busy: Busy | null, visit: number): void {
    if (!this.#current(visit)) return;
    this.#st.busy = busy;
    this.#deps.store.changed();
  }

  /** The list reads from its top on the next draw (a new filter or search). */
  #resetScroll(): void {
    const st = this.#st;
    st.kept.listTop = 0;
    st.listFromTop = true;
    const scroller = this.#deps.page()?.listScroller;
    if (scroller) scroller.scrollTop = 0;
  }
}
