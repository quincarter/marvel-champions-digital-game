/**
 * Settings (docs/phase4-screen-gaps.md §3 "W4"; design canvases D13, P16, L07).
 *
 * The canvases never draw Settings as its own full screen: D13/P16/L07 show its rows inline, under a "TABLE" heading,
 * inside Pause (`scenes/pause.ts` draws that same group). This overlay is the *standalone* door to the identical rows for a
 * caller with no paused game to attach them to (Title), and Pause offers it too, full-screen. `Back` or Escape always just
 * `this.scene.stop()`s this overlay, so it returns to whichever scene launched it without needing to know which.
 *
 * **The screen is one custom element**, `mc-settings-page` (`views/settings/`): an ink bar with the search toggle
 * and Close, the tabs (or the search field) on it, and one scrolling paper page of the tab's sections (`components/settings/`: each row
 * is the generic switch row, choice strip or tile strip of `@mc/ui`) or, with something typed, what the search found. Every
 * row, its wording and what its controls do is `scenes/settings/settings-items.ts`; the wording is `view/settings-rows.ts`'s.
 * This scene keeps the press shield, the entrance and exit, the focus route (its ring drawn in the panel layer), the search
 * worker, the Resolution row's pending pick and the screens it opens.
 *
 * Every setting here is a client-only presentation preference (`settings.ts`: "nothing here reaches the engine"), read live
 * off `appSession().settings` by whatever draws with it: this scene only changes fields on that one shared object.
 */
import Phaser from "phaser";
import "@mc/ui";
import "../views/settings/mc-settings-page/mc-settings-page.js";
import type { TransferCode } from "@mc/sync-worker/protocol";
import type { SettingsEventDetail, SettingsPageModel } from "../components/settings/settings.types.js";
import { ControlGlyphs } from "../dom/control-glyphs.js";
import { domFocusRing } from "../dom/dom-ring.js";
import { mountElement, type MountedElement } from "../dom/element-region.js";
import { SceneRender } from "../dom/scene-render.js";
import { sceneOpen } from "../dom/scene-open.js";
import { bindStopFocus, focusStopsOf } from "../dom/element-stops.js";
import { hintGlyphOf } from "../dom/hint-glyph.js";
import { readConsent } from "../global-stats/global-consent.js";
import { guidePrefs } from "../guide/guide-store.js";
import { t } from "../i18n/translate.js";
import { artLanguageNow } from "../art/art-source.js";
import { onLanguageChange } from "../language-change.js";
import { hasDesktopWindow, refreshDesktopMonitor } from "../platform/desktop-window.js";
import { inputDevice } from "../platform/input-device.js";
import { glyphsForShortcut } from "../view/input-glyph-model.js";
import { lineStep, type FocusDirection } from "../view/spatial-nav.js";
import { unlocks } from "../progression/progression.js";
import { appSession } from "../session.js";
import type { Resolution, Settings } from "../settings.js";
import type { SyncLinkAddress } from "../sync/sync-link.js";
import { setThemeSlot } from "../ui/theme-slot.js";
import { OverlayMotion } from "../ui/transitions.js";
import { addPressShield } from "../ui/press-shield.js";
import { formFactorFor } from "../view/layout.js";
import { cheatUnlockWarningOf, guideRowInfoOf, withChangesOf } from "../view/settings-rows.js";
import { SettingsSearchClient } from "../view/settings-search-client.js";
import type { SettingsSearchEntry, SettingsSearchResult } from "../view/settings-search.js";
import type { SettingsItemId, SettingsTabId } from "../view/settings-sections.js";
import { askToConfirm } from "./end-turn-confirm.js";
import { FocusRoute, type FocusStop } from "./focus-route.js";
import { SCENES } from "./keys.js";
import { controlsShown, settingsTabsFor } from "./settings-env.js";
import { SettingsDoors } from "./settings/settings-doors.js";
import { firstStopOf, resultsInputOf } from "./settings/settings-compose.js";
import { readSettingsEnvironment, watchSettingsEnvironment } from "./settings/settings-watch.js";
import { SettingsItems, type SettingsHost } from "./settings/settings-items.js";
import { bindTextFieldEscape } from "./text-field-escape.js";

/** The tab Settings last showed, so reopening it in the same session lands where the player left off. */
let lastTab: SettingsTabId = "gameplay";

/** Launch data: `receive` opens Save data straight onto Receive with that code (a scanned QR link). */
export interface SettingsSceneData {
  readonly receive?: TransferCode;
  /** `syncLink` opens Save data, then Sync across devices, asking to join with a scanned `#link=` (device sync, #276). */
  readonly syncLink?: SyncLinkAddress;
  /** Opens Controls straight away (the "Controller connected" toast's button), so it stacks over Settings as usual. */
  readonly openControls?: boolean;
  /** Opens on this row's tab with the focus ring on it: a Settings row Pause's search found but cannot change inline. */
  readonly focus?: { readonly item: SettingsItemId; readonly tab: SettingsTabId };
}

export class SettingsOverlay extends Phaser.Scene implements SettingsHost {
  readonly #render = new SceneRender(() => sceneOpen(this));
  #route: FocusRoute | null = null;
  /** The route's stops as last drawn. */
  #stops: ReadonlyMap<string, FocusStop> = new Map();
  /** Whether the Resolution list was open the last time the page was drawn. */
  #listDrawnOpen = false;
  #motion = new OverlayMotion();
  #anchor: Phaser.GameObjects.Graphics | null = null;
  #mounted: MountedElement<HTMLElementTagNameMap["mc-settings-page"]> | null = null;
  #glyphs!: ControlGlyphs;
  #items!: SettingsItems;
  #doors!: SettingsDoors;
  /** What each control key does this draw (every row's own `press`). */
  #press = new Map<string, () => void>();
  /** Each row's first stop, for a search result to land the ring on. */
  #firstStopOf = new Map<string, string>();
  /** The next draw starts the body from its top (another tab, a search result). */
  #bodyFromTop = false;
  /** The caret is in the search field: the focus route stands aside. */
  #typing = false;
  #searchOpen = false;
  #query = "";
  #searchClient: SettingsSearchClient | null = null;
  /** The newest answer for what is typed; null with nothing typed. */
  #searchResults: readonly SettingsSearchResult[] | null = null;
  /** The tabs drawn now, in order, for LB / RB. */
  #tabIds: SettingsTabId[] = [];
  #stamp = 0;
  /** The Resolution row's state (the size picked and not yet applied, and whether its list is open). */
  readonly resolution: { pending: Resolution | null; open: boolean } = { pending: null, open: false };

  constructor() {
    super(SCENES.settings);
  }

  create(data: SettingsSceneData = {}): void {
    this.#render.reopen();
    this.#motion = new OverlayMotion();
    this.input.enabled = true;
    this.#searchOpen = false;
    this.#searchResults = null;
    this.#query = "";
    this.#typing = false;
    this.resolution.pending = null;
    this.resolution.open = false;
    this.#items = new SettingsItems(this);
    this.#doors = new SettingsDoors(this, {
      redraw: () => this.#redrawIfOpen(),
      refreshSearch: () => this.#refreshSearch(),
      exit: (done) => this.#motion.exit(this, done),
    });
    if (data.focus) {
      lastTab = data.focus.tab;
      this.#bodyFromTop = true;
    }
    const { width, height } = this.scale.gameSize;
    // Swallows every press that lands on no control of this overlay's own, so a lift after a touch scroll over blank space
    // never reaches Title, Pause or the Board underneath.
    addPressShield(this, { x: 0, y: 0, width, height });
    // Nothing drawn: the entrance and exit tween this, and the panel rises and fades with it (`DomRegion.follow`).
    this.#anchor = this.add.graphics();
    const mounted = mountElement(this, "mc-settings-page", { x: 0, y: 0, width, height }, { overlay: true });
    this.#mounted = mounted;
    mounted.region.follow(this.#anchor);
    const { element } = mounted;
    element.addEventListener("mc-settings", (event) => this.#heard(event.detail));
    element.addEventListener("mc-search", (event) => {
      const { value } = event.detail;
      this.#query = value;
      this.#onSearchChange(value);
    });
    element.addEventListener("mc-search-focus", (event) => {
      this.#typing = event.detail.focused;
    });
    const unbind = bindStopFocus(element, (key) => this.#route?.focusKey(key));
    this.#glyphs = new ControlGlyphs(this, () => this.#draw());
    // Before the route: A, B or Start takes the caret out of the search field.
    bindTextFieldEscape(
      this,
      () => {
        const field = this.#mounted?.element.searchField;
        return field ? { focused: field.isFocused, blur: () => field.blurInput() } : null;
      },
      () => this.#covered(),
    );
    this.#route = new FocusRoute(this, {
      onScroll: (_dx, dy) => this.#scroller()?.scrollBy({ top: dy }),
      ring: domFocusRing,
      // Up from a left-hand tab reaches the search and Close, which sit at the bar's right end.
      reachAcross: (direction) => direction === "up" && (this.#route?.focused?.startsWith("tab:") ?? false),
      // Left and Right keep to the line they are on (the bar, the tabs, one row's options): a full-width switch above or
      // below a row of options is never "to the left" of them.
      onSideways: (step) => {
        const from = this.#route?.focused ?? null;
        if (from === null || !this.#stops.has(from)) return false;
        const rectOf = (key: string) => {
          const rect = this.#stops.get(key)?.rect;
          return typeof rect === "function" ? rect() : rect;
        };
        const next = lineStep([...this.#stops.keys()], rectOf, from, step);
        if (next !== null) this.#route?.focusKey(next);
        return true;
      },
      // Y opens and shuts the search where a controller is in use; the keyboard's Inspect key stays Inspect.
      onInspect: (source) => {
        if (source === "key" || inputDevice().mode !== "pad" || this.resolution.open) return false;
        this.#toggleSearch();
        return true;
      },
      // LB / RB (R / F on the keyboard) step through the tabs, wrapping at the ends.
      onTab: (direction) => {
        const ids = this.#tabIds;
        if (ids.length === 0 || this.resolution.open) return;
        const at = Math.max(0, ids.indexOf(lastTab));
        const next = ids[(at + direction + ids.length) % ids.length]!;
        this.#setTab(next);
        // The ring goes onto the new tab, as a press on it would leave it.
        this.#route?.focusKey(`tab:${next}`);
      },
      onPage: (direction) =>
        this.#scroller()?.scrollBy({ top: direction * (this.#scroller()?.clientHeight ?? 0) * 0.85 }),
      onHomeEnd: (edge) => this.#scroller()?.scrollTo({ top: edge === "home" ? 0 : Number.MAX_SAFE_INTEGER }),
      blocked: () => this.#covered() || this.#typing,
      onCancel: () => {
        if (this.resolution.open) this.#closeResolutionList(true);
        else if (this.#searchOpen) this.#closeSearch();
        else this.#close();
      },
    });
    // In the desktop app a resize can also be a move to another monitor, whose sizes the Resolution row lists.
    const onResize = (): void => {
      this.#draw();
      // A turned phone or a resized window can show other rows (Card hover, Inspect card).
      this.#refreshSearch();
      if (hasDesktopWindow()) void refreshDesktopMonitor().then(() => this.#redrawIfOpen());
    };
    this.scale.on("resize", onResize, this);
    const unwatch = watchSettingsEnvironment(() => this.#redrawIfOpen());
    // A language switch rewords the pages the search indexes: index them again.
    const offLanguage = onLanguageChange(() => {
      this.#refreshSearch();
      this.#redrawIfOpen();
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.#render.close();
      offLanguage();
      this.scale.off("resize", onResize, this);
      unwatch();
      unbind();
      setThemeSlot(this.scene.key, null);
      this.#glyphs.dispose();
      this.#searchClient?.destroy();
      this.#searchClient = null;
      this.#mounted = null;
    });
    this.#draw(() => {
      if (data.focus) this.#focusRow(data.focus.item);
    });
    // Phaser hands a later launch with no data this same object again, so take the code once.
    const { receive, syncLink } = data;
    this.sys.settings.data = {};
    if (receive || syncLink) this.#doors.openSaveData(receive, syncLink);
    if (data.openControls === true) this.#doors.openControls();
    readSettingsEnvironment(this, () => this.#redrawIfOpen());
  }

  #scroller(): HTMLElement | null {
    return this.#mounted?.element.scroller ?? null;
  }

  #redrawIfOpen(): void {
    if (this.sys.isActive()) this.#draw();
  }

  /** True while a page opened from here is over this one. */
  #covered(): boolean {
    return (
      this.scene.isActive(SCENES.unlocks) ||
      this.scene.isActive(SCENES.saveData) ||
      this.scene.isActive(SCENES.playerStats) ||
      this.scene.isActive(SCENES.controls) ||
      this.scene.isActive(SCENES.steamUpdate) ||
      this.scene.isActive(SCENES.rules) ||
      // The warning before turning on Undo past your turn or Manual adjust (`afterWarning`).
      this.scene.isActive(SCENES.endTurnConfirm)
    );
  }

  #close(): void {
    this.#motion.exit(this, () => this.scene.stop());
  }

  #heard(detail: SettingsEventDetail): void {
    // Closing already (its exit is playing): a second tap must not change a setting or open another screen.
    if (this.#motion.leaving) return;
    switch (detail.type) {
      case "back":
        return this.#close();
      case "search":
        return this.#toggleSearch();
      case "tab":
        return this.#setTab(detail.id as SettingsTabId);
      case "press":
        return this.#press.get(detail.key)?.();
      case "result": {
        const entry = this.#searchResults?.find((result) => result.entry.id === detail.id)?.entry;
        if (entry) this.#openResult(entry);
      }
    }
  }

  // ---- search ----

  #toggleSearch(): void {
    if (this.#searchOpen) this.#closeSearch();
    else this.#openSearch();
  }

  #openSearch(): void {
    this.#searchOpen = true;
    this.#searchResults = null;
    this.#query = "";
    this.#draw(() => {
      this.#indexForSearch();
      this.#mounted?.element.searchField?.focusInput();
      this.#route?.focusKey("search-field");
    });
  }

  /** Back to the tab the search was opened over. */
  #closeSearch(focus: string | null = "search-toggle"): void {
    this.#searchOpen = false;
    this.#searchResults = null;
    this.#query = "";
    this.#searchClient?.cancel();
    this.#draw(() => {
      if (focus) this.#route?.focusKey(focus);
    });
  }

  /** After a page or the window changed what the results say: reads the index again and asks again. */
  #refreshSearch(): void {
    if (!this.#searchOpen) return;
    this.#indexForSearch();
    this.#onSearchChange(this.#query);
  }

  /** What the rows say now: the worker reads the pages under Settings itself. */
  #indexForSearch(): void {
    const { width, height } = this.scale.gameSize;
    const settings = appSession().settings;
    const guideRows = guideRowInfoOf(guidePrefs());
    const rows = this.#items.build(settings, guideRows);
    const { progress, prefs, devUnlockAll, achievementPoints } = unlocks();
    this.#searchClient ??= new SettingsSearchClient();
    this.#searchClient.index({
      tabs: settingsTabsFor(this.game, width, height, settings, guideRows),
      rows: [...rows].map(([id, { title, detail }]) => [id, { title, detail }] as const),
      settings,
      pad: inputDevice().pad,
      unlocks: { progress, prefs, devUnlockAll, achievementPoints },
      globalConsent: readConsent(),
      controls: controlsShown(),
      language: artLanguageNow(),
    });
  }

  #onSearchChange(value: string): void {
    if (value.trim() === "") {
      this.#searchClient?.cancel();
      this.#searchResults = null;
      this.#draw();
      return;
    }
    this.#searchClient?.search(value, (results) => {
      this.#searchResults = results;
      this.#bodyFromTop = true;
      this.#redrawIfOpen();
    });
  }

  /** A press on a result: its page, on the spot it was found. The search stays open behind a page, for the way back. */
  #openResult(entry: SettingsSearchEntry): void {
    this.#mounted?.element.searchField?.blurInput();
    const target = entry.target;
    switch (target.kind) {
      case "setting":
        lastTab = target.tab;
        this.#bodyFromTop = true;
        this.#searchOpen = false;
        this.#searchResults = null;
        this.#searchClient?.cancel();
        this.#draw(() => this.#focusRow(target.item));
        return;
      case "rules":
        return this.#doors.openRules({
          initialTab: target.tab,
          initialScope: "all",
          ...(target.query !== undefined ? { initialQuery: target.query } : {}),
        });
      case "unlocks":
        return this.#doors.openUnlocks({
          ...(target.row !== undefined ? { row: target.row } : {}),
          ...(target.guideSection !== undefined ? { guideSection: target.guideSection } : {}),
        });
      case "saveData":
        return this.#doors.openSaveData(undefined, undefined, target.row);
      case "controls":
        return this.#doors.openControls(target.tab);
      case "stats":
        return this.#doors.openStats(target.tab);
      case "pause":
        // Only Pause's search indexes its own rows.
        return;
    }
  }

  /** Brings a row into view and puts the ring on its first control. */
  #focusRow(item: SettingsItemId): void {
    this.#mounted?.element.showRow(item);
    this.#route?.focusKey(this.#firstStopOf.get(item) ?? `row:${item}`);
  }

  // ---- state ----

  #setTab(id: SettingsTabId): void {
    if (id === lastTab) return;
    lastTab = id;
    this.#bodyFromTop = true;
    this.#draw();
  }

  /** Closes the Resolution list; `refocus` (pad or keyboard) puts the ring back on the field it opened from. */
  #closeResolutionList(refocus = false): void {
    this.resolution.open = false;
    this.#draw(() => {
      if (refocus) this.#route?.focusKey("row:resolution:field");
    });
  }

  // ---- SettingsHost: what only this scene can do for a row ----

  redraw(): void {
    this.#draw();
  }

  /**
   * Applies `next` straight away, or, where it turns on a way for a game to stop counting (Undo past your turn, Manual
   * adjust), only once the player has read the warning and said yes (`cheatUnlockWarningOf`).
   */
  afterWarning(next: Settings, apply: (next: Settings) => void): void {
    const before = appSession().settings;
    const warning = cheatUnlockWarningOf(before, next);
    if (!warning) return apply(next);
    askToConfirm(this, warning.title, warning.sentence, warning.confirmLabel, () => {
      if (this.#motion.leaving) return;
      apply(withChangesOf(appSession().settings, before, next));
    });
  }

  /** The doors out of Settings (`settings/settings-doors.ts`), for the rows that open another screen. */
  get doors(): SettingsDoors {
    return this.#doors;
  }

  // ---- drawing ----

  #draw(after?: () => void): void {
    const mounted = this.#mounted;
    // Already fading out for the close: a redraw mid-fade (a toggle fired just before it, a resize) would only flash new chrome.
    if (this.#motion.leaving || !mounted) return;
    const { region, element } = mounted;
    const { width, height } = this.scale.gameSize;
    const stamp = ++this.#stamp;
    const form = formFactorFor(width, height);
    const phone = form === "phone" || form === "phoneLandscape";
    const settings = appSession().settings;
    const guideRows = guideRowInfoOf(guidePrefs());
    const items = this.#items.build(settings, guideRows);
    const tabs = settingsTabsFor(this.game, width, height, settings, guideRows);
    const active = tabs.find((tab) => tab.id === lastTab) ?? tabs[0]!;
    this.#tabIds = this.#searchOpen ? [] : tabs.map((tab) => tab.id);
    // With something typed the results replace the rows; until then the tab stays under the field.
    const results = this.#searchOpen ? this.#searchResults : null;
    this.#press = new Map([...items.values()].flatMap((item) => Object.entries(item.press)));
    this.#firstStopOf = new Map([...items].map(([id, item]) => [id, firstStopOf(item, id)]));
    this.#glyphs.reset();
    const model: SettingsPageModel = {
      phone,
      bar: {
        title: t("settings.title"),
        backLabel: t(phone ? "common.close" : "settings.close"),
        backGlyph: hintGlyphOf(this.#glyphs.glyph("back", ["cancel"], "ink", 44)),
        // Y opens the search on a pad only: the keyboard's Inspect key does not (`onInspect`).
        searchLabel: t("settings.searchPlaceholder"),
        searchGlyph:
          this.#glyphs.glyph("search", [], "ink", 22, "inside", (_set, { state, settings }) =>
            state.mode === "pad" ? glyphsForShortcut("inspect", state, settings, null) : null,
          ) ?? null,
      },
      searchOpen: this.#searchOpen,
      search: { value: this.#query, placeholder: t("settings.searchPlaceholder"), clearLabel: t("decks.clearSearch") },
      tabs: tabs.map((tab) => ({ id: tab.id, label: tab.label })),
      tab: active.id,
      tabGlyph: this.#glyphs.glyph("tabs", ["zonePrevious", "zoneNext"], "ink", 22) ?? null,
      sections: results
        ? []
        : active.sections.map((section) => ({
            id: section.id,
            // A tab's only section is already named by the tab itself.
            title: active.sections.length > 1 ? section.title : "",
            rows: section.items.flatMap((id) => {
              const item = items.get(id);
              return item ? [item.row] : [];
            }),
          })),
      results: results ? resultsInputOf(results) : null,
    };
    this.#glyphs.settled();
    region.setRect({ x: 0, y: 0, width, height });
    element.model = model;
    this.#motion.enter(this, { scrim: [], panels: this.#anchor ? [this.#anchor] : [] });
    void this.#render.render(element, () => {
      if (stamp !== this.#stamp || !this.#mounted) return;
      if (this.#bodyFromTop) element.scroller?.scrollTo({ top: 0 });
      this.#bodyFromTop = false;
      if (this.resolution.open) element.showPickedResolution();
      const stops = focusStopsOf(element, (target) => region.rectOf(target));
      const keys = [...stops.keys()];
      // The open Resolution list owns the pad and keyboard: the route holds only its sizes, so the d-pad never reaches the
      // rows behind it. A picks and closes, B closes unchanged.
      const order = this.resolution.open
        ? keys.filter((key) => key.startsWith("list:"))
        : keys.filter((key) => !key.startsWith("list:"));
      // Down from any tab opens on the page's first control, which can sit off to the right of a left-hand tab.
      const first = order.find((key) => key.startsWith("row:"));
      this.#stops = new Map(
        order.map((key) => {
          const stop = stops.get(key)!;
          if (first === undefined || !key.startsWith("tab:")) return [key, stop];
          const steer = (direction: FocusDirection): boolean => {
            if (direction === "down") this.#route?.focusKey(first);
            return direction === "down";
          };
          return [key, { ...stop, steer }];
        }),
      );
      this.#route?.set(order, this.#stops);
      // Opening the list puts the ring on the size in use (as the Phaser list did), so the d-pad has somewhere to start.
      if (this.resolution.open && !this.#route?.focused?.startsWith("list:")) {
        const row = model.sections.flatMap((section) => section.rows).find((r) => r.kind === "resolution");
        const picked = row?.kind === "resolution" ? row.resolution.options.findIndex((o) => o.selected) : 0;
        this.#route?.focusKey(`list:${Math.max(0, picked)}`);
      } else if (!this.resolution.open && this.#listDrawnOpen) {
        // A size picked (or the list shut): the ring goes back to the field the list opened from.
        this.#route?.focusKey("row:resolution:field");
      }
      this.#listDrawnOpen = this.resolution.open;
      after?.();
    });
  }
}
