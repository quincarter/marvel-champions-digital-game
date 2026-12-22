/**
 * The Mod Store's state and what it does (the routed page, `views/mod-store/mc-mod-store-route`, only draws it): which tab,
 * filter and pack are showing, the catalog and the installed packs, and the installs, updates and removals in flight. Nothing
 * here touches Phaser or the page: the visit says how to redraw, show the heads-up and move the focus through `ModStoreHooks`
 * (`attach`), and a visit that has ended has given them up.
 *
 * Whether a pack can be installed is `packs/pack-state.ts`'s; which packs a tab shows and what the buttons are is
 * `view/mod-store-model.ts`'s; the install itself, in a worker, is `packs/install-pack.ts`'s.
 */
import { reinstallPlanOf } from "../../save-data/mod-reinstall.js";
import { forgetInstalledMod, modsOnOtherDevices } from "../../save-data/synced-mods.js";
import { loadAccountSession } from "../../sync/account/account-session.js";
import { loadSyncCode } from "../../sync/sync-credentials.js";
import type { PackIndex } from "@mc/content";
import { loadCatalog } from "../../packs/catalog.js";
import { noteModRemoval } from "../../packs/mod-removals.js";
import { notePackUpdates } from "../../packs/pack-updates.js";
import { refreshUnlocks } from "../../progression/progression.js";
import { installPack, type InstallProgress } from "../../packs/install-pack.js";
import { brokenPackIdsOf, runInstallPlan } from "../../packs/install-plan-run.js";
import { packFetchFor } from "../../packs/pack-fetch.js";
import { ZipPrefetch, type PrefetchItem } from "../../packs/zip-prefetch.js";
import {
  activePackStatuses,
  refreshActivePacks,
  reloadActivePacks,
  sharedPackStore,
} from "../../packs/active-packs.js";
import type { InstalledPack, PackStorage } from "../../packs/pack-store.js";
import { SUPPORTED_DSL_FEATURES } from "../../packs/supported-features.js";
import { CLIENT_VERSION } from "../../version.js";
import { modNoticeSeen } from "../../platform/mod-notice-seen.js";
import { showNoticeBeforeInstall } from "../../view/mod-notice.js";
import { LatestRead } from "../../view/latest-read.js";
import {
  MOD_STORE_TABS,
  canInstallIn,
  errorTextOf,
  installedIncludesOf,
  installedRequiresOf,
  tilesOf,
  type ModStoreContext,
  type ModStoreTab,
  type ModStoreTile,
  type PackAction,
} from "../../view/mod-store-model.js";
import {
  EMPTY_FILTER,
  filterTiles,
  isFiltering,
  toggleTag,
  type CreatorCredit,
  type ModStoreFilter,
} from "../../view/mod-store-browse.js";
import {
  failedIdsOf,
  failureOf,
  updateAllBarOf,
  updateAllQueueOf,
  type UpdateAllBar,
  type UpdateAllItem,
  type UpdateAllResult,
  type UpdateAllRun,
} from "../../view/mod-store-update-all.js";
import { bulkBarOf, installableOf, selectedQueueOf, type BulkItem } from "../../view/mod-store-bulk-install.js";
import { ModStoreSelection, runQueue } from "./bulk-runs.js";
import {
  blockedTextOf,
  installPlanOf,
  partialTextOf,
  skippedTextOf,
  type InstallPlan,
  type InstallPlanItem,
  type InstallStep,
  type SetFailure,
} from "../../view/mod-store-box-set.js";

/** One install in flight, or the last one's failure, for the pack whose page is open. */
export interface InstallState {
  readonly id: string;
  readonly progress: InstallProgress | null;
  readonly error: string | null;
  /** Set while a pack the pressed one needs or includes is installing: which one, of how many. */
  readonly step?: InstallStep;
}

/** How the controller reaches the visit's page: redrawing, the heads-up and the focus. */
export interface ModStoreHooks {
  /** Draw now (a press changed what shows). */
  draw(): void;
  /** Draw once a frame, however many asked (a picture or a progress report arrived). */
  drawSoon(): void;
  /** Open the heads-up about mods; `onClose` carries on with what it held back. */
  showNotice(onClose?: () => void): void;
  /** Focuses the first of `key` (one, or several in order of preference) that is a stop on the page. */
  focusKey(key: string | readonly string[]): void;
  /** A pad or keyboard player has the focus ring on something. */
  hasFocus(): boolean;
  /** Leaves the store (Back from the browse view). */
  leave(): void;
}

/** What the controller reaches while no page is up: nothing is drawn, asked or left. */
const NO_PAGE: ModStoreHooks = {
  draw: () => undefined,
  drawSoon: () => undefined,
  showNotice: () => undefined,
  focusKey: () => undefined,
  hasFocus: () => false,
  leave: () => undefined,
};

/** How long a failed read of the installed packs waits before it tries once more. */
const READ_RETRY_MS = 1000;

export interface ModStoreStart {
  readonly catalogUrl?: string | undefined;
  readonly packId?: string | undefined;
}

/** Whether this device is linked for sync, by what is stored: the sync code itself is not loaded for this. */
function syncLinked(): boolean {
  try {
    return loadSyncCode(localStorage) !== null || loadAccountSession(localStorage) !== null;
  } catch {
    return false;
  }
}

export class ModStoreController {
  tab: ModStoreTab = "all";
  /** A phone's search box, sort and chips are showing (`toggleFinders`). */
  findersOpen = false;
  /** The search box, tag chips, creator and sort (`view/mod-store-browse.ts`), kept across tabs and visits. */
  filter: ModStoreFilter = EMPTY_FILTER;
  packId: string | null = null;
  /**
   * The pages a linked pack was reached through, oldest first (the first is the pack opened from the grid's tile), each with
   * the focus key of the link pressed on it (`link:<group>:<id>`, so a pack in both groups returns to the right one) and its
   * `pagePlace`: Back pops one at a time and, with none left, returns to the grid with the focus on the opened pack's tile.
   * Empty for a pack opened from the grid.
   */
  trail: { readonly id: string; readonly key: string | null; readonly place: string }[] = [];
  /**
   * What the open page's scroll place is kept under. Each opening has its own, so going forward to a pack starts at its top
   * however it was left before, and only Back takes up an earlier opening (two of one pack on the trail keep their own).
   */
  pagePlace = "";
  /** A pack link the desktop app would not open (a host outside its allow-list): its address is shown on the page to copy. */
  refusedLink: string | null = null;
  /**
   * Counts the pages shown and the links pressed on them, so a link's answer that comes late is never drawn on another page,
   * nor over a newer press.
   */
  pageVisit = 0;
  index: PackIndex | null = null;
  offline = false;
  status: "loading" | "ready" | "failed" = "loading";
  installed = new Map<string, InstalledPack>();
  install: InstallState | null = null;
  confirmingRemove = false;
  /** The last removal's failure, kept with its pack as `install` is (`removeErrorFor`): the player may be on another page by then. */
  #removeFailure: { readonly id: string; readonly text: string } | null = null;
  /** A removal is running: the buttons stay disabled until it ends. */
  removing = false;
  /** Update all (issue #957): the run going now, and how the last one ended. A run carries on across visits. */
  updateRun: UpdateAllRun | null = null;
  updateResult: UpdateAllResult | null = null;
  /** Install all and Install selected (issue #1274): the run going now, and how the last one ended. */
  installRun: UpdateAllRun | null = null;
  installResult: UpdateAllResult | null = null;
  /** Select mode (`selecting`, `pickedIds`): tiles that can be installed toggle in and out of the picks instead of opening their page. */
  readonly #picks = new ModStoreSelection();
  /** Goes up whenever a new filter sends the grid back to its top. */
  scrollFrom = 0;
  // The app's one store (`packs/active-packs.ts`), shared with the pool wiring. Not handled: another tab upgrading the
  // database (`onversionchange`), which `IdbPackStore` would have to close on.
  readonly store: PackStorage = sharedPackStore();
  /** A plan's run, from planning through checking its packs loaded (`#installWithPlan`). */
  #planRunning = false;
  /** Packs a run stored but could not check (the load check itself failed): offered again until a check passes. */
  #unverified = new Set<string>();
  #catalogUrl: string | undefined;
  /** Bumped for every catalog load and every opening; only the newest load publishes the catalog. */
  #loadGen = 0;
  /** Bumped for every install; only the newest run writes state, so a stale one finishing late changes nothing. */
  #installToken = 0;
  /**
   * The installed-pack reads (`view/latest-read.ts`): a load started before or during an Update all's refresh never
   * puts an older list back over a newer one.
   */
  readonly #installedReads = new LatestRead();
  /** A read of the installed packs has succeeded: until then `installed` being empty says nothing. */
  #installedKnown = false;
  #hooks: ModStoreHooks = NO_PAGE;
  /** A bulk run's downloads ahead (issue #1363): the next packs download while one installs. */
  #prefetch: ZipPrefetch | null = null;

  /**
   * A visit's page takes over the hooks; the returned function gives them up (a visit that has ended draws, asks and leaves
   * for nothing, though an install it started carries on). A newer visit's hooks are never taken back by an older one.
   */
  attach(hooks: ModStoreHooks): () => void {
    this.#hooks = hooks;
    return () => {
      if (this.#hooks === hooks) this.#hooks = NO_PAGE;
    };
  }

  /** Each opening of the store. The controller is made once, so an install still running from an earlier visit carries on. */
  begin(start: ModStoreStart): void {
    this.#catalogUrl = start.catalogUrl;
    this.#loadGen++;
    this.#showPage(start.packId ?? null);
    this.trail = [];
    // Only a stale failure goes.
    if (this.install?.error) this.install = null;
    this.#removeFailure = null;
    // How the last Update all ended is news for the visit it ran in; a run still going carries on.
    if (!this.updateRun) this.updateResult = null;
    if (!this.installRun) this.installResult = null;
    this.#picks.clear();
    this.removing = false;
    this.status = "loading";
  }

  context(): ModStoreContext {
    const broken = brokenPackIdsOf(activePackStatuses());
    for (const id of this.#unverified) broken.add(id);
    return {
      appVersion: CLIENT_VERSION,
      supportedDslFeatures: SUPPORTED_DSL_FEATURES,
      installed: this.installed,
      broken,
    };
  }

  tilesOf(tab: ModStoreTab): readonly ModStoreTile[] {
    return tilesOf(this.index, this.context(), tab);
  }

  /** The tile of the pack whose page is open, or null: the list shows, or the catalog the page waits for is still loading. */
  openTile(): ModStoreTile | null {
    return this.packId === null ? null : (this.tilesOf("all").find((one) => one.id === this.packId) ?? null);
  }

  // ---- Loading -------------------------------------------------------------------------------------------------

  async load(): Promise<void> {
    this.status = "loading";
    // The catalog asked for is fixed now: a slower load of an earlier visit's (a dev override) that ends after a newer visit
    // began never publishes its catalog, status or badge over the newer one's.
    const url = this.#catalogUrl;
    const gen = ++this.#loadGen;
    const stale = (): boolean => gen !== this.#loadGen;
    try {
      const [catalog, read] = await Promise.all([
        // A dev override must never overwrite the real catalog's saved copy.
        loadCatalog(url ? { url, storage: null } : {}),
        this.#readInstalled(),
      ]);
      if (stale()) return;
      // `null` when the read failed: the store shows nothing installed, but the Title's count is left as it was.
      const installed = read.installed;
      this.index = catalog.index;
      this.offline = catalog.offline;
      // A newer read was kept while this load waited (an update landed): its list stands, and the badge is counted
      // from it too, never from this older read.
      const current = this.#keep(read.ticket, installed);
      // A dev catalog override is not the real store's, so it never sets the Title's update badge.
      if (!url && installed) {
        notePackUpdates(catalog.index, current ? installed : [...this.installed.values()], catalog.offline);
      }
      this.status = "ready";
      this.#dropGonePages();
    } catch {
      if (stale()) return;
      // No network and no saved copy: still show what is installed.
      const read = await this.#readInstalled();
      if (stale()) return;
      this.#keep(read.ticket, read.installed);
      this.status = "failed";
      this.#dropGonePages();
    }
    this.#hooks.drawSoon();
  }

  /** Try again after a failed load, from a tap or the pad: one load at a time. */
  retry(): void {
    if (this.status === "loading") return;
    this.status = "loading";
    this.#hooks.draw();
    void this.load();
  }

  /**
   * Reads the installed packs with a ticket taken as the read is issued; `null` when it failed. `afterChange` (after an
   * install, update or removal) fences out every earlier read.
   */
  async #readInstalled(afterChange = false): Promise<{ ticket: number; installed: readonly InstalledPack[] | null }> {
    const ticket = this.#installedReads.issue();
    if (afterChange) this.#installedReads.fence(ticket);
    const installed = await this.store.list().catch(() => null);
    return { ticket, installed };
  }

  /**
   * Keeps a read's list unless a read issued after it was kept already; true when kept. A failed read (`null`) keeps
   * nothing and moves nothing on: the last list read stands, and an older read that succeeds later may still be kept.
   */
  #keep(ticket: number, installed: readonly InstalledPack[] | null): boolean {
    if (installed === null || !this.#installedReads.keep(ticket)) return false;
    this.installed = new Map(installed.map((pack) => [pack.id, pack]));
    this.#installedKnown = true;
    return true;
  }

  async #refreshInstalled(retry = true): Promise<void> {
    // Installed packs join the running game's pool (not awaited: the load is validated in a worker), after every change
    // to the store, whatever becomes of the list read below.
    void refreshActivePacks();
    // The store has changed: no read issued before this one may be kept now, even if this one fails.
    const { ticket, installed } = await this.#readInstalled(true);
    if (installed === null && retry) {
      // A failed read leaves the last list standing (stale): read once more shortly.
      // App data, not the page's: it lands whether or not a page is still up (the hooks it draws through are the page's).
      setTimeout(() => void this.#refreshInstalled(false), READ_RETRY_MS);
      return;
    }
    // A failed read, or one a newer read has already replaced, leaves the list (and the badge) to that one.
    if (!this.#keep(ticket, installed)) return;
    this.#dropGonePages();
    if (!this.#catalogUrl && installed) notePackUpdates(this.index ?? undefined, installed, this.offline);
    // The retry lands on its own, after the install has redrawn from the old list: draw the new one.
    if (!retry) this.#hooks.drawSoon();
  }

  /** Reads the installed packs again after something else (the Save data overlay) may have installed some. */
  async rereadInstalled(): Promise<void> {
    await this.#refreshInstalled();
    this.#hooks.drawSoon();
  }

  /**
   * How many mods of the player's other synced devices this one lacks and can get from the store; 0 while that cannot
   * be said or acted on.
   */
  syncedMissing(): number {
    if (!this.index || !this.#installedKnown || this.busy() || !syncLinked()) return 0;
    const missing = modsOnOtherDevices(new Set(this.installed.keys()));
    if (missing.length === 0) return 0;
    const context = this.context();
    return reinstallPlanOf(missing, this.index, this.installed, canInstallIn(context), context.broken).available.length;
  }

  // ---- Browsing ------------------------------------------------------------------------------------------------

  /** Back from a pack's page returns to the list; from the list, the store is left. */
  back(): void {
    // Select mode ends first: Back or Escape leaves the picking, not the store.
    if (this.selecting && this.packId === null) {
      const hadFocus = this.#hooks.hasFocus();
      this.cancelSelecting();
      // A pad or keyboard player is put on Select, which takes the place of the Cancel they would have pressed.
      if (hadFocus) this.#hooks.focusKey("bulk-select");
      return;
    }
    if (this.packId !== null) {
      const opened = this.packId;
      const hadFocus = this.#hooks.hasFocus();
      const entry = this.trail.pop() ?? null;
      this.#showPage(entry?.id ?? null, entry?.place);
      this.#hooks.draw();
      // Back from a page puts a pad or keyboard player on what they opened: the link on the page they came from, or the tile.
      // The exact link pressed, else that pack's tile in the other group.
      if (hadFocus) {
        this.#hooks.focusKey(
          entry
            ? [...new Set([...(entry.key ? [entry.key] : []), `link:requires:${opened}`, `link:includes:${opened}`])]
            : `tile:${opened}`,
        );
      }
      return;
    }
    this.#hooks.leave();
  }

  /**
   * Another page shows (null: the list), and nothing that was said or asked on the last one stays; why a pack could not be
   * installed or removed is the pack's, and shows on its page again. `place` is the earlier opening's (`pagePlace`) when the
   * player goes back to it; a page opened anew gets its own.
   */
  #showPage(id: string | null, place?: string): void {
    this.packId = id;
    this.refusedLink = null;
    this.pageVisit += 1;
    this.pagePlace = place ?? `page:${id}:${this.pageVisit}`;
    this.confirmingRemove = false;
  }

  /**
   * A pack the store has no tile for any more (removed here and no longer listed, or withdrawn) leaves the trail, and its
   * page, when that is the one showing, gives way to the page it was reached from. A page the player has moved on to since
   * stays. Run whenever what is listed or installed has changed; a page opened before the catalog is in waits for it.
   */
  #dropGonePages(): void {
    if (this.packId === null || this.status === "loading") return;
    const shown = new Set(this.tilesOf("all").map((tile) => tile.id));
    const pages = [...this.trail, { id: this.packId, key: null, place: this.pagePlace }]
      .filter((page) => shown.has(page.id))
      // Two visits of one page with only gone packs between them are one step back.
      .filter((page, at, all) => page.id !== all[at + 1]?.id);
    const showing = pages.pop();
    this.trail = pages;
    if (showing?.id !== this.packId) this.#showPage(showing?.id ?? null, showing?.place);
  }

  select(tab: ModStoreTab): void {
    if (tab === this.tab) return;
    this.tab = tab;
    this.#hooks.draw();
  }

  /** A new filter redraws the list from its top (a list scrolled down a long tab would show nothing). */
  setFilter(filter: ModStoreFilter): void {
    this.filter = filter;
    this.scrollFrom += 1;
    this.#hooks.drawSoon();
  }

  /** A chip: the creator's (`creator`, undoes that pick) or a tag's (`tag:<name>`). */
  pressChip(id: string): void {
    if (id === "creator") this.setFilter({ ...this.filter, creator: null });
    else if (id.startsWith("tag:")) this.setFilter({ ...this.filter, tags: toggleTag(this.filter.tags, id.slice(4)) });
  }

  clearFilter(): void {
    this.setFilter({ ...EMPTY_FILTER, sort: this.filter.sort });
  }

  toggleSort(): void {
    this.setFilter({ ...this.filter, sort: this.filter.sort === "name" ? "newest" : "name" });
  }

  /** A creator picked on Credits: every tab of theirs, from All. */
  showCreator(credit: Pick<CreatorCredit, "name">): void {
    this.filter = { ...this.filter, creator: credit.name };
    this.tab = "all";
    this.scrollFrom += 1;
    this.#hooks.draw();
    this.#hooks.focusKey("tab:all");
  }

  stepTab(direction: 1 | -1): void {
    if (this.packId !== null) return;
    const at = MOD_STORE_TABS.findIndex((tab) => tab.id === this.tab);
    const next = MOD_STORE_TABS[at + direction];
    if (next) this.select(next.id);
  }

  /** A phone's magnifier: the finders show, or fold away with whatever they narrowed. Returns whether they are now open. */
  toggleFinders(): boolean {
    const open = this.findersOpen || isFiltering(this.filter);
    this.findersOpen = !open;
    if (open) this.filter = { ...EMPTY_FILTER, sort: this.filter.sort };
    this.#hooks.draw();
    return !open;
  }

  /** `from` is the focus key of the link pressed (a pack tile of the grid has none), kept to return to on Back. */
  openPack(id: string, from?: string): void {
    // A link to the pack already open does nothing.
    if (this.packId === id) return;
    // A pack opened from another's page (a link) remembers that page on the trail; a tile of the grid starts afresh.
    this.trail =
      this.packId === null ? [] : [...this.trail, { id: this.packId, key: from ?? null, place: this.pagePlace }];
    this.#showPage(id);
    this.#hooks.draw();
  }

  /** A pack link is pressed: what an earlier one said goes. Returns the visit its answer is for (`refuseLink`). */
  pressLink(): number {
    this.pageVisit += 1;
    if (this.refusedLink !== null) {
      this.refusedLink = null;
      this.#hooks.draw();
    }
    return this.pageVisit;
  }

  /** A pack link the shell refused to open: the page says so and shows the address. */
  refuseLink(url: string, visit: number): void {
    // The player has left the page the link was on (Back, another pack, a fresh visit), or pressed another link since.
    if (visit !== this.pageVisit) return;
    this.refusedLink = url;
    this.#hooks.draw();
  }

  // ---- Installing ----------------------------------------------------------------------------------------------

  act(tile: ModStoreTile, action: PackAction): void {
    if (!action.enabled) return;
    if (action.id === "remove") {
      this.confirmingRemove = true;
      this.#hooks.draw();
    } else if (action.id === "cancel-remove") {
      this.confirmingRemove = false;
      this.#hooks.draw();
    } else if (action.id === "confirm-remove") {
      void this.#remove(tile);
    } else if (showNoticeBeforeInstall(modNoticeSeen())) {
      // An install the player never saw the warning for waits for it.
      this.#hooks.showNotice(() => void this.#installWithPlan(tile));
    } else {
      void this.#installWithPlan(tile);
    }
  }

  /**
   * Installs a pack with every pack it needs and, for a box set, every pack it includes (`installPlanOf`), one after
   * another on the pressed pack's page, each pinned to the catalog version the plan read. A pack whose needed pack
   * failed is not tried; a needed pack (of the pressed one) that fails stops the run. Once the run ends, the packs are
   * loaded and each one is checked: one that is stored but did not load is reported as not installed. Every install
   * path (a pack's Install or Update, a box set, Update all) goes through here.
   */
  async #installWithPlan(tile: Pick<ModStoreTile, "id">): Promise<boolean> {
    const index = this.index;
    if (!index || this.#planRunning || this.removing || (this.install && this.install.error === null)) return false;
    // The run holds the store from planning to its verdict: no other install or removal starts in between.
    this.#planRunning = true;
    try {
      return await this.#runPlan(tile.id, index);
    } finally {
      this.#planRunning = false;
      this.#hooks.drawSoon();
    }
  }

  async #runPlan(rootId: string, index: PackIndex): Promise<boolean> {
    const context = this.context();
    const plan = this.#planOf(rootId, index, context);
    if (plan.items.length === 0) return false;
    // A new run starts clean: an earlier run's failure on this pack does not outlive it.
    if (this.install?.id === rootId) this.install = null;
    this.#removeFailure = null;
    const fail = (error: string): false => {
      this.install = { id: rootId, progress: null, error };
      this.#hooks.drawSoon();
      return false;
    };
    const blocked = blockedTextOf(plan, index);
    if (blocked) return fail(blocked);
    const skipped = skippedTextOf(plan, index);
    const items = this.#fetchItems(plan, context);
    const failedIds = new Set<string>();
    const failures: SetFailure[] = [];
    const installedNames: string[] = [];
    const nameOf = (id: string): string => plan.items.find((one) => one.id === id)?.name ?? id;
    const turns = runInstallPlan(items, (item, at) => {
      const step = items.length > 1 ? { name: item.name, at: at + 1, of: items.length } : undefined;
      return this.#installTile(item, rootId, step, item);
    });
    for await (const turn of turns) {
      const { item } = turn;
      if (turn.installed) {
        installedNames.push(item.name);
        continue;
      }
      const needs = turn.tried ? undefined : turn.needs;
      let why: string | null;
      if (turn.tried) why = this.install?.error ?? null;
      else if (turn.cameWith !== undefined) why = `came with ${nameOf(turn.cameWith)}`;
      else why = `needs ${nameOf(turn.needs!)}`;
      failedIds.add(item.id);
      if (item.role !== "included") {
        const text =
          item.role === "self"
            ? (why ?? "Could not install this pack.")
            : `Could not install ${item.name}, which this pack needs. ${why ?? ""}`.trim();
        return fail(withEarlierInstalls(text, installedNames));
      }
      // The page's full error sentence is too long for the list; the pack's own page shows it on a retry.
      failures.push({ name: item.name, why: needs === undefined ? "could not be installed" : why! });
    }

    // Stored is not enough: every pack of the set, installed before or now, must also load (the loader skips a pack
    // whose own needs are missing or whose data fails validation). A pack the loader did not report on has not loaded.
    // A load that failed answers null, never the statuses from before this run (they would vouch for the old copies).
    const statuses = (await reloadActivePacks(this.store)) ?? [];
    if (statuses.length === 0) {
      for (const member of plan.members) if (this.installed.has(member.id)) this.#unverified.add(member.id);
      return fail("Installed, but the game could not check that the packs load. Try again.");
    }
    // A pack waiting on a check is cleared only by a status that vouches for the copy it has stored.
    for (const id of [...this.#unverified]) {
      const status = statuses.find((one) => one.id === id);
      if (status?.loaded && status.version === this.installed.get(id)?.version) this.#unverified.delete(id);
    }
    const statusOf = new Map(statuses.map((one) => [one.id, one]));
    const failedNames = new Set(failures.map((one) => one.name));
    // What this run stored is checked at the version it stored: a status from before it (a loader that failed and
    // answered with its last statuses) does not vouch for it.
    const storedVersion = new Map(
      items.filter((item) => !failedIds.has(item.id)).map((item) => [item.id, item.version] as const),
    );
    for (const member of plan.members) {
      const status = statusOf.get(member.id);
      const expected = storedVersion.get(member.id);
      if (status?.loaded && (expected === undefined || status.version === expected)) continue;
      const reason = status?.loaded ? "did not load" : (status?.reason ?? "did not load");
      if (member.role === "included") {
        if (!failedNames.has(member.name)) failures.push({ name: member.name, why: reason });
        continue;
      }
      const what = member.role === "self" ? "this pack" : member.name;
      return fail(`Installed, but ${what} did not load: ${reason}.`);
    }
    const partial = [partialTextOf(failures), skipped].filter((line) => line !== null).join(" ");
    if (partial) {
      this.install = { id: rootId, progress: null, error: partial };
      this.#hooks.drawSoon();
    }
    return true;
  }

  /** The plan to install a pack: the one every install path (and the bulk estimate) reads. */
  #planOf(rootId: string, index: PackIndex, context: ModStoreContext): InstallPlan {
    return installPlanOf(
      index,
      rootId,
      installedRequiresOf(this.installed),
      canInstallIn(context),
      context.broken,
      installedIncludesOf(this.installed),
    );
  }

  /**
   * The plan's packs a run fetches. An installed pack at the planned version that loads is not fetched again (a box whose
   * missing packs are being installed); one that did not load is, so a run whose check failed can be tried again.
   */
  #fetchItems(plan: InstallPlan, context: ModStoreContext): readonly InstallPlanItem[] {
    const loaded = new Set(
      activePackStatuses()
        .filter((one) => one.loaded)
        .map((one) => one.id),
    );
    return plan.items.filter(
      (item) =>
        item.role !== "self" ||
        this.installed.get(item.id)?.version !== item.version ||
        !loaded.has(item.id) ||
        context.broken?.has(item.id) === true,
    );
  }

  /**
   * What a bulk run does with a queued pack when its turn comes, by the single install's own definitions: one installed and
   * playable (no missing needed pack, loading fine) is satisfied and skipped; one that can be installed or repaired (an
   * Install, or an Install again on an installed pack that does not load or misses a pack) runs; one the store no longer
   * offers (gone from the catalog or needing a newer game) fails with why. A withdrawn pack that is not installed never
   * reaches here as a tile: `tilesOf` leaves it out, so it counts as gone.
   */
  #checkInstall(id: string): "run" | "skip" | { readonly fail: string } {
    const tile = this.tilesOf("all").find((one) => one.id === id);
    if (!tile) return { fail: "This pack is no longer in the store." };
    if (tile.state === "install") return "run";
    if (tile.state === "needs-app-update" && !tile.installed) {
      return { fail: tile.reason ?? "This pack needs a newer version of the game." };
    }
    return tile.installed && ((tile.extraInstalls ?? 0) > 0 || tile.broken === true) ? "run" : "skip";
  }

  /**
   * Installs or updates one pack; true once it is in. `pageId` is the page that shows the progress (the pressed pack's,
   * while a pack it needs installs), `step` says which pack of a plan this is, and `pinned` is the catalog entry and
   * version a plan read, installed as it was even if the catalog has changed since.
   */
  async #installTile(
    tile: Pick<ModStoreTile, "id">,
    pageId: string = tile.id,
    step?: InstallStep,
    pinned?: Pick<InstallPlanItem, "entry" | "version">,
  ): Promise<boolean> {
    const entry = pinned?.entry ?? this.index?.packs.find((one) => one.id === tile.id);
    // Only a RUNNING install blocks another; a failed one's error is stale the moment a new run starts.
    if (!entry || (this.install && this.install.error === null)) return false;
    const token = ++this.#installToken;
    const installedVersion = this.installed.get(tile.id)?.version;
    this.install = { id: pageId, progress: null, error: null, ...(step ? { step } : {}) };
    this.#hooks.draw();
    try {
      await installPack(
        entry,
        {
          store: this.store,
          ...(this.#prefetch ? { fetch: this.#prefetch.fetch } : {}),
          onProgress: (progress) => {
            if (token !== this.#installToken) return;
            this.install = { id: pageId, progress, error: null, ...(step ? { step } : {}) };
            this.#hooks.drawSoon();
          },
        },
        pinned?.version ?? entry.latest,
      );
      if (token !== this.#installToken) return false;
      await this.#refreshInstalled();
      // The install is noted for the "install a mod" achievements (docs/custom-content-packs.md section 11.12).
      void refreshUnlocks().catch(() => false);
      if (token !== this.#installToken) return false;
      this.install = null;
      this.#hooks.drawSoon();
      return true;
    } catch (error) {
      if (token !== this.#installToken) return false;
      // A failed install leaves nothing installed (§7.2.3), and a failed update leaves the old version: say so.
      this.install = { id: pageId, progress: null, error: errorTextOf(error, installedVersion) };
      this.#hooks.drawSoon();
      return false;
    }
  }

  /** An install or a removal is running (Update all's own included). */
  busy(): boolean {
    return (
      (this.install !== null && this.install.error === null) ||
      this.#planRunning ||
      this.removing ||
      this.updateRun !== null ||
      this.installRun !== null
    );
  }

  async #remove(tile: ModStoreTile): Promise<void> {
    // A press drawn before an install started does not remove from under it.
    if (this.busy()) return;
    this.confirmingRemove = false;
    this.removing = true;
    this.#removeFailure = null;
    this.#hooks.draw();
    try {
      await this.store.remove(tile.id);
      noteModRemoval();
      forgetInstalledMod(tile.id);
      await this.#refreshInstalled();
    } catch (error) {
      this.#removeFailure = { id: tile.id, text: errorTextOf(error) };
    }
    this.removing = false;
    this.#hooks.drawSoon();
  }

  // ---- Update all (issue #957) ---------------------------------------------------------------------------------

  /** Every installed pack with an update, one after another. A failed pack keeps its old version; Stop ends the run after the one going. */
  async updateAll(): Promise<void> {
    if (this.busy()) return;
    const queue = updateAllQueueOf(this.tilesOf("all"));
    if (queue.length === 0) return;
    if (showNoticeBeforeInstall(modNoticeSeen())) {
      this.#hooks.showNotice(() => void this.updateAll());
      return;
    }
    this.updateResult = null;
    this.updateResult = await this.#withPrefetch(queue, () =>
      runQueue({
        queue,
        get: () => this.updateRun,
        set: (run) => (this.updateRun = run),
        // Through the plan, so a new version that needs another pack brings it along. Why it failed is kept with the
        // result: the next pack's install replaces `install`. A box set that updated but left part of its set out counts
        // as failed.
        work: (item) => this.#work(item),
        changed: () => this.#hooks.drawSoon(),
      }),
    );
    this.#hooks.drawSoon();
  }

  /** One pack of a run, through the plan; `error` is what its page would say. */
  async #work(item: { readonly id: string }): Promise<{ ok: boolean; error: string | null }> {
    const installed = await this.#installWithPlan(item);
    const error = this.install?.id === item.id ? this.install.error : null;
    return { ok: installed && error === null, error };
  }

  /**
   * Runs a bulk run with its downloads going ahead (issue #1363): every zip the run's later plans fetch, in run order, a
   * few at a time, so the run is not one download after another. The installs themselves stay one at a time.
   */
  async #withPrefetch<T>(queue: readonly { readonly id: string }[], run: () => Promise<T>): Promise<T> {
    const index = this.index;
    const prefetch = new ZipPrefetch(packFetchFor());
    if (index) {
      const context = this.context();
      const wanted: PrefetchItem[] = [];
      // The first pack is left to its own install, which streams it and so shows its download's progress (#860).
      for (const { id } of queue.slice(1)) {
        for (const item of this.#fetchItems(this.#planOf(id, index, context), context)) {
          const info = item.entry.versions[item.version];
          if (info && !item.entry.withdrawn) wanted.push({ url: info.zip, bytes: info.zipBytes });
        }
      }
      prefetch.want(wanted);
    }
    this.#prefetch = prefetch;
    try {
      return await run();
    } finally {
      if (this.#prefetch === prefetch) this.#prefetch = null;
      prefetch.close();
    }
  }

  stopUpdateAll(): void {
    if (!this.updateRun || this.updateRun.stopping) return;
    this.updateRun = { ...this.updateRun, stopping: true };
    this.#hooks.drawSoon();
  }

  /** Stop on the bar: ends whichever run is going (Update all, Install all or Install selected) after its current pack. */
  stopRun(): void {
    this.stopUpdateAll();
    if (!this.installRun || this.installRun.stopping) return;
    this.installRun = { ...this.installRun, stopping: true };
    this.#hooks.drawSoon();
  }

  // ---- Install all and Install selected (issue #1274) ----------------------------------------------------------

  /** The packs the grid shows now (this tab, the search, the tags) that can be installed, in the grid's order. */
  shownInstallable(): readonly BulkItem[] {
    return installableOf(filterTiles(this.tilesOf(this.tab), this.filter));
  }

  /** Every pack that can be installed, whatever the tab or search. */
  #allInstallable(): readonly BulkItem[] {
    return installableOf(this.tilesOf("all"));
  }

  /** Select mode is on. */
  get selecting(): boolean {
    return this.#picks.active;
  }

  /** The picks that can still be installed. */
  pickedIds(): ReadonlySet<string> {
    return this.#picks.picked(this.#allInstallable());
  }

  startSelecting(): void {
    if (this.busy() || this.#picks.active) return;
    this.#picks.start();
    this.#hooks.draw();
  }

  cancelSelecting(): void {
    if (!this.#picks.active) return;
    this.#picks.clear();
    this.#hooks.draw();
  }

  /** A tap or Enter on a tile in Select mode; a pack that cannot be installed is not pickable. */
  toggleSelect(id: string): void {
    this.#picks.toggle(id, this.#allInstallable());
    this.#hooks.draw();
  }

  /** Select all picks every installable pack shown. */
  selectAllShown(): void {
    this.#picks.selectShown(this.shownInstallable(), this.#allInstallable());
    this.#hooks.draw();
  }

  /** Select none drops the packs shown; picks hidden by the tab or search stay. */
  selectNone(): void {
    this.#picks.clearShown(this.shownInstallable(), this.#allInstallable());
    this.#hooks.draw();
  }

  /** Every installable pack the grid shows, one after another. */
  async installAll(): Promise<void> {
    if (this.busy()) return;
    await this.#installRun(this.shownInstallable(), () => void this.installAll());
  }

  /** The picked packs, one after another. */
  async installSelected(): Promise<void> {
    if (this.busy()) return;
    const picked = this.pickedIds();
    await this.#installRun(selectedQueueOf(picked, this.#allInstallable()), () => void this.installSelected());
  }

  /**
   * The run of both: like Update all's (a failed pack is marked and the run goes on, Stop ends it after the pack going),
   * through the plan so a pack's needed packs and a box set's contents come along. A pack that got installed earlier in the
   * run (a box set brought it) is skipped, neither counted nor failed.
   */
  async #installRun(queue: readonly BulkItem[], again: () => void): Promise<void> {
    if (queue.length === 0) return;
    if (showNoticeBeforeInstall(modNoticeSeen())) {
      this.#hooks.showNotice(again);
      return;
    }
    this.#picks.clear();
    this.installResult = null;
    this.installResult = await this.#withPrefetch(queue, () =>
      runQueue({
        queue,
        get: () => this.installRun,
        set: (run) => (this.installRun = run),
        check: (item) => this.#checkInstall(item.id),
        work: (item) => this.#work(item),
        changed: () => this.#hooks.drawSoon(),
      }),
    );
    this.#hooks.drawSoon();
  }

  /**
   * The install state a pack's page shows: its own install or update, else (no install of it since) why the last
   * Update all could not update it, until a retry lands.
   */
  installStateFor(id: string): InstallState | null {
    if (this.install?.id === id) return this.install;
    const error =
      failureOf(this.updateResult, this.#stillFailing(this.updateResult), id) ??
      failureOf(this.installResult, this.#stillFailingInstalls(), id);
    return error ? { id, progress: null, error } : null;
  }

  /** Why a pack could not be removed, for its own page, until the next install or removal. */
  removeErrorFor(id: string): string | null {
    return this.#removeFailure?.id === id ? this.#removeFailure.text : null;
  }

  /**
   * Whether a pack's page holds its buttons: its own install or update is running, or a removal or Update all is (the pack
   * Update all is on shows its own progress).
   */
  pageBusy(id: string): boolean {
    const running = this.installStateFor(id);
    return (
      (running !== null && running.error === null) ||
      this.#planRunning ||
      this.removing ||
      this.updateRun !== null ||
      this.installRun !== null
    );
  }

  /** The packs the last Update all could not update that still can be: their tiles say so. */
  failedIds(): ReadonlySet<string> {
    return new Set([
      ...failedIdsOf(this.updateResult, this.#stillFailing(this.updateResult)),
      ...failedIdsOf(this.installResult, this.#stillFailingInstalls()),
    ]);
  }

  /**
   * What an Update all failure can still be about: a pack that still has an update, or a box whose own update landed
   * but which still misses or cannot load part of its set (a partial run), until that is repaired.
   */
  #stillFailing(
    result: UpdateAllResult | null,
    pending?: readonly { readonly id: string }[],
  ): readonly { readonly id: string }[] {
    // Nothing failed: nothing to keep marked, and no plan to build on a bar draw.
    if (!result || result.failed.length === 0) return [];
    pending ??= updateAllQueueOf(this.tilesOf("all"));
    const index = this.index;
    const context = this.context();
    const repair = this.tilesOf("all").filter(
      (tile) =>
        tile.installed &&
        ((tile.extraInstalls ?? 0) > 0 ||
          tile.broken === true ||
          // A box set whose included pack the store cannot offer (gone, withdrawn, needing a newer game) installed without
          // it: the planner leaves it out of its steps, so the set stays incomplete (`skippedTextOf`) until the store can.
          (tile.boxSet === true &&
            index !== null &&
            this.#planOf(tile.id, index, context).unavailable.some((one) => one.role === "included"))),
    );
    return [...pending, ...repair.map((tile) => ({ id: tile.id }))];
  }

  /**
   * What an Install all failure can still be about: a pack still to install, or an installed one still to repair. A pack
   * the store dropped has no tile to mark or retry: the bar names it apart (`#droppedInstalls`).
   */
  #stillFailingInstalls(): readonly { readonly id: string }[] {
    if (!this.installResult || this.installResult.failed.length === 0) return [];
    const unmet = this.tilesOf("all")
      .filter((tile) => !tile.installed)
      .map((tile) => ({ id: tile.id }));
    return this.#stillFailing(this.installResult, unmet);
  }

  /** The packs of the last Install all the store stopped offering during the run: named on the bar, with no tile. */
  #droppedInstalls(): readonly UpdateAllItem[] {
    const failed = this.installResult?.failed ?? [];
    if (failed.length === 0) return [];
    const known = new Set(this.tilesOf("all").map((tile) => tile.id));
    return failed.filter((one) => !known.has(one.id)).map((one) => ({ id: one.id, name: one.name }));
  }

  updateAllBar(): UpdateAllBar | null {
    const pending = updateAllQueueOf(this.tilesOf("all"));
    const run = this.updateRun;
    const current = run ? run.queue[run.done]?.id : undefined;
    return updateAllBarOf({
      pending,
      stillFailing: this.#stillFailing(this.updateResult, pending),
      run,
      progress: current !== undefined && this.install?.id === current ? this.install.progress : null,
      result: this.updateResult,
      busy: this.busy(),
      shown: new Set(filterTiles(this.tilesOf(this.tab), this.filter).map((tile) => tile.id)),
    });
  }

  /** The bar over the grid: Update all's, with Install all and Select joined in (`view/mod-store-bulk-install.ts`). */
  storeBar(): UpdateAllBar | null {
    const run = this.installRun;
    const current = run ? run.queue[run.done]?.id : undefined;
    return bulkBarOf({
      update: this.updateAllBar(),
      shown: this.shownInstallable(),
      installable: this.#allInstallable(),
      shownIds: new Set(filterTiles(this.tilesOf(this.tab), this.filter).map((tile) => tile.id)),
      selecting: this.selecting,
      selection: this.pickedIds(),
      bytesOf: (items) => this.#downloadBytes(items),
      stillFailing: this.#stillFailingInstalls(),
      unavailable: this.#droppedInstalls(),
      run,
      progress: current !== undefined && this.install?.id === current ? this.install.progress : null,
      result: this.installResult,
      busy: this.busy(),
    });
  }

  /**
   * What installing these packs downloads: each one's plan (the packs it needs, a box set's contents), a pack in two plans
   * once, fetched by the same rules the run uses (`#fetchItems`: a same-version repair counts, a blocked root counts nothing).
   */
  #downloadBytes(items: readonly BulkItem[]): number {
    const index = this.index;
    if (!index) return items.reduce((sum, item) => sum + item.bytes, 0);
    const context = this.context();
    const seen = new Map<string, number>();
    for (const item of items) {
      const plan = this.#planOf(item.id, index, context);
      // The run's own rules: a root the plan cannot start (`blockedTextOf`) downloads nothing; else what `#runPlan` fetches.
      if (plan.items.length === 0 || blockedTextOf(plan, index) !== null) continue;
      for (const step of this.#fetchItems(plan, context)) {
        if (!seen.has(step.id)) seen.set(step.id, step.entry.versions[step.version]?.zipBytes ?? 0);
      }
    }
    return [...seen.values()].reduce((sum, bytes) => sum + bytes, 0);
  }

  /** "Show failed installs" on the install side: failed packs the tab or search hid are on All, with nothing narrowing it. */
  showFailedInstalls(): void {
    this.filter = { ...EMPTY_FILTER, sort: this.filter.sort };
    this.findersOpen = false;
    this.tab = "all";
    this.scrollFrom += 1;
    this.#hooks.draw();
  }

  /**
   * "Show them" on the Update all bar: failed packs the tab or the search hid. Installed lists every one of them, so it
   * opens with the search, tags and creator cleared (the sort stays), from its top.
   */
  showFailed(): void {
    this.filter = { ...EMPTY_FILTER, sort: this.filter.sort };
    this.findersOpen = false;
    this.tab = "installed";
    this.scrollFrom += 1;
    this.#hooks.draw();
  }
}

/** A run that stops after installing some packs must not say nothing was installed: it names what was. */
export function withEarlierInstalls(text: string, installedNames: readonly string[]): string {
  if (installedNames.length === 0) return text;
  const cleaned = text
    .replace(/\s*Nothing was (installed|changed)\.\s*/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return `${cleaned} Installed before it: ${installedNames.join(", ")}.`;
}
