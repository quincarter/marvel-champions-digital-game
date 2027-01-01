import { SignalWatcher } from "@lit-labs/signals";
import { overlays } from "../../../services/overlays.js";
import { PAGE_LIVE_EVENT, pageHeld } from "../../../services/overlay-layer.js";
import { onSceneLifecycle } from "../../../services/scene-lifecycle.js";
import { html, nothing, type PropertyDeclarations, type TemplateResult } from "lit";
import "../../../components/title/mc-title-art/mc-title-art.js";
import "../mc-title-page/mc-title-page.js";
import type { McTitlePage } from "../mc-title-page/mc-title-page.js";
import { SYNC_NOW_STOP } from "../../../components/sync/mc-sync-chip/mc-sync-chip.types.js";
import { TitleArtVisits } from "../../../art/title-art-visit.js";
import { ControlGlyphs } from "../../../dom/control-glyphs.js";
import { settleElements } from "../../../dom/element-settle.js";
import type { SaveMeta } from "../../../engine/game-storage.js";
import { setGuideRunLevelOverride } from "../../../guide/guide-store.js";
import { t } from "../../../i18n/translate.js";
import { lastRankSeen, rememberRankSeen } from "../../../platform/rank-seen.js";
import { pictureDensity } from "../../../platform/screen-settings.js";
import { steamAdd } from "../../../platform/steam-add.js";
import {
  earnedAchievementIds,
  lifetimeChampionPoints,
  onProgressRead,
  refreshUnlocks,
} from "../../../progression/progression.js";
import { openReplay, replayErrorKey } from "../../../replay/replay-files.js";
import { hasImportNews } from "../../../save-data/pending-mods.js";
import { takeReceiveLink, takeSyncLink } from "../../../save-data/receive-link.js";
import type { GamesListOverlayData } from "../../../scenes/games-list.js";
import { SCENES } from "../../../scenes/keys.js";
import type { SaveDataSceneData } from "../../../scenes/save-data.js";
import { maybeAskGlobalStats } from "../../../scenes/global-ask-launch.js";
import { introReplay } from "../../../scenes/replay-entry.js";
import { maybeAskAboutPicture } from "../../../scenes/graphics-check.js";
import { maybeShowRendererNotice } from "../../../scenes/renderer-notice-launch.js";
import { maybeShowSyncSetupPrompt } from "../../../scenes/sync-setup-prompt-launch.js";
import { showTableChoice, tableChoiceWanted } from "../../../scenes/table-choice-launch.js";
import { titleActionsOf } from "../../../scenes/title-actions.js";
import { titleBannerFor, type TitleBanner } from "../../../scenes/title-banner.js";
import { titleFactsOf } from "../../../scenes/title-facts.js";
import { resumeSave } from "../../../scenes/title-resume.js";
import { watchTitleWorld } from "../../../scenes/title-world.js";
import { whenTitleVisit, type TitleVisit } from "../../../scenes/title.js";
import { FocusStopsController } from "../../../services/focus/focus-stops.js";
import { hostOfScene, visitScreenHost, type ScreenHost } from "../../../services/screen-host.js";
import { McRoutePage } from "../../../router/route-page.js";
import type { RouteVisit } from "../../../router/route-visit.js";
import { appSession } from "../../../session.js";
import { TitleStore } from "../../../shared/stores/title.store.js";
import { watchSyncChip, type SyncChipWatch } from "../../../sync/sync-chip-watch.js";
import { setChromeDrawnByDom } from "../../../ui/dom-chrome.js";
import { PageFade } from "../../../ui/page-fade.js";
import { motion } from "../../../tokens.js";
import { forgetDecksView } from "../../../view/deck-list-open.js";
import { artPanelOf } from "../../../view/title-art-panel.js";
import { titlePageInputOf } from "../../../view/title-page-model.js";
import { rankUpAnnouncementOf } from "../../../view/title-rank-badge.js";
import { installTitleRouteHooks, publishChromeSlots } from "./title-route-hooks.js";
import { titleFocusHandlers, titleStopsOf, type TitleStops } from "./title-route-focus.js";

/** One art picker for the whole session: a visit never shows the picture the last one did. */
const artVisits = new TitleArtVisits();

const RANK_UP_MS = 5000;
const REPLAY_PROBLEM_MS = 6000;
/** How long after the Title opens the next visit's picture starts loading. */
const NEXT_ART_PRELOAD_MS = 1500;

/**
 * # Title route
 * The Title as a routed page: a signal watcher over `TitleStore` that draws the art column (`mc-title-art`) and the page
 * (`mc-title-page`) over the void, with the Title's own fade, and wires the focus service, the chrome slots and the one-time
 * prompts. It replaces what the Title scene did (`scenes/title.ts` is now only the scene identity); it launches overlays and
 * leaves for other screens through the scene (`ScreenHost`), so the fades, the chrome slots and Back keep working unchanged.
 *
 * @element mc-title-route
 */
export class McTitleRoute extends SignalWatcher(McRoutePage) {
  static override properties: PropertyDeclarations = {
    size: { state: true },
    ready: { state: true },
    focused: { state: true },
    popups: { state: true },
    starting: { state: true },
    statusText: { state: true },
    rankUp: { state: true },
    problem: { state: true },
    redraws: { state: true },
  };

  declare size: { width: number; height: number };
  declare ready: boolean;
  declare focused: string | null;
  declare popups: { language: boolean; music: boolean };
  declare starting: boolean;
  declare statusText: string | null;
  declare rankUp: string | null;
  declare problem: string | null;
  /** Bumped to draw again with nothing else changed (a glyph set moving, a banner closed). */
  declare redraws: number;

  readonly #focus = new FocusStopsController(this, () => ({
    stops: this.#stops?.stops ?? [],
    handlers: this.#handlers,
  }));
  /** The Title scene this visit draws over, once it has created it. */
  #screen: TitleVisit | null = null;
  /** The scene as a host for this visit only (`visitScreenHost`): nothing it launches or leaves for outlives the visit. */
  #host: ScreenHost | null = null;
  #feeds: TitleStore | null = null;
  #glyphs: ControlGlyphs | null = null;
  #sync: SyncChipWatch | null = null;
  #banner: TitleBanner | null = null;
  #fade: PageFade | null = null;
  #stops: TitleStops | null = null;
  #handlers = {};
  #actions = new Map<string, () => void>();
  #art: { readonly url: string } | null = null;
  #gameIds: readonly string[] = [];
  #civilWar = false;
  #onlinePanel = false;
  #wide = true;
  #wiring = 0;
  /** Resolves when the art column has painted (or failed, or there is none). */
  #artPromise: Promise<void> = Promise.resolve();
  #resolveArt: () => void = () => undefined;
  #reads = false;
  #popupState = { language: false, music: false };

  constructor() {
    super();
    this.size = { width: 0, height: 0 };
    this.ready = false;
    this.focused = null;
    this.popups = { language: false, music: false };
    this.starting = false;
    this.statusText = null;
    this.rankUp = null;
    this.problem = null;
    this.redraws = 0;
  }

  /** The shell draws in the light DOM; the page and the art are this element's children. */
  protected override createRenderRoot(): HTMLElement {
    return this;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    Object.assign(this.style, { position: "absolute", inset: "0", display: "block", overflow: "hidden" });
    this.dataset.scene = SCENES.title;
    // Back on the title screen: the next Decks & Collection visit opens as its setting says (#1348).
    forgetDecksView();
    // Each connect is a new visit: what the last one left (a Continue it was starting when it ended, its reveal) is not this
    // one's.
    this.starting = false;
    this.ready = false;
    this.#reads = false;
    this.#fade = new PageFade(this);
    const visit = this.visit;
    visit.then(whenTitleVisit(), (screen) => this.#start(screen, visit));
  }

  override disconnectedCallback(): void {
    // Ends the visit: its timers, listeners and teardowns stop, and its host launches and leaves for nothing more.
    super.disconnectedCallback();
    this.#screen = null;
    this.#host = null;
    this.#fade?.destroy();
    this.#fade = null;
    setChromeDrawnByDom(SCENES.title, false);
    publishChromeSlots(null);
  }

  #start(screen: TitleVisit, visit: RouteVisit): void {
    // The hand-off can land after the page left, or after a restart gave it a new visit: start nothing for an old one.
    if (!visit.alive || !this.isConnected || this.visit !== visit) return;
    this.#screen = screen;
    const scene = screen.scene;
    const host = visitScreenHost(hostOfScene(scene), visit);
    this.#host = host;
    const alive = (): boolean => visit.alive && this.isConnected && this.#screen === screen && scene.sys.isActive();
    const feeds = new TitleStore(alive);
    this.#feeds = feeds;
    feeds.reset();
    this.#measure();
    const resize = new ResizeObserver(() => this.#measure());
    resize.observe(this);
    visit.add(() => resize.disconnect());
    this.#glyphs = new ControlGlyphs(
      {
        now: () => performance.now(),
        nextFrame: (fn) => void requestAnimationFrame(() => fn()),
        cancelFrame: () => undefined,
        onEnd: (fn) => void visit.add(fn),
        offEnd: () => undefined,
      },
      () => this.requestUpdate(),
    );
    const glyphs = this.#glyphs;
    visit.add(() => glyphs.dispose());
    const sync = watchSyncChip(() => this.requestUpdate());
    this.#sync = sync;
    visit.add(() => sync.stop());
    visit.add(
      watchTitleWorld(
        scene,
        () => this.requestUpdate(),
        () => void feeds.refreshSaves(),
      ),
    );
    // The screen's own fade: a camera fade-out (goToScreen) is mirrored over the page for the same length and colour.
    const camera = scene.cameras.main;
    const fadeOut = (_c: unknown, _e: unknown, duration: number, r: number, g: number, b: number): void =>
      this.#fade?.out(duration, { r, g, b });
    camera.on("camerafadeoutstart", fadeOut);
    visit.add(() => camera.off("camerafadeoutstart", fadeOut));
    setChromeDrawnByDom(SCENES.title, true);
    this.#artPromise = new Promise((resolve) => (this.#resolveArt = resolve));
    this.#choose();
    if (this.#art === null) this.#resolveArt();
    this.#checkRankUp();
    // Pop-ups' open state and the chrome slots, read now and then: no frame loop drives this page.
    visit.listen(window, PAGE_LIVE_EVENT, () => this.requestUpdate());
    // The pop-ups' state follows the scenes' lifecycle; the row moves when a web font arrives or the box resizes.
    visit.add(onSceneLifecycle(() => this.#watch()));
    const fonts = document.fonts;
    // Not every engine has a font set to listen to.
    if (typeof fonts?.addEventListener === "function") visit.listen(fonts, "loadingdone", () => this.#watch());
    visit.setTimeout(
      () => artVisits.preloadNext(artPanelOf(this.size.width, this.size.height), pictureDensity()),
      NEXT_ART_PRELOAD_MS,
    );
    if (screen.data.replayProblem) this.#replayProblem(t(screen.data.replayProblem));
    // Opened from a Send screen's QR code or a device-sync link: straight to Settings (read and cleared once).
    const receive = takeReceiveLink();
    if (receive) overlays.openSettings({ receive });
    const syncLink = takeSyncLink();
    if (syncLink) overlays.openSettings({ syncLink });
    // An import has just run, and its file lists mods this device lacks, or it failed: Save data opens on that.
    else if (!receive && hasImportNews()) host.launch(SCENES.saveData, { offerMods: true } satisfies SaveDataSceneData);
    // The one-time questions. The table first, on a visit of its own; then, on a later one, the renderer notice, device
    // sync and the global win rates.
    else if (!receive && tableChoiceWanted()) void showTableChoice(host);
    else if (!receive && !maybeShowRendererNotice(host))
      visit.then(
        maybeAskAboutPicture(host, SCENES.title).then((asked) => asked || maybeShowSyncSetupPrompt(host)),
        (asked) => void maybeAskGlobalStats(host, asked),
      );
    const unsubscribeProgress = onProgressRead(() => {
      if (!alive()) return;
      this.#checkRankUp();
      this.requestUpdate();
    });
    visit.add(unsubscribeProgress);
    void steamAdd();
    feeds.start((teardown) => void visit.add(teardown));
    // The screen stays on the void until the picture is in and the reads have landed, at most as long as a Phaser screen holds.
    visit.then(
      Promise.race([
        // The picture too, but never past the same cap: a slow decode must not leave the screen on the void.
        Promise.all([refreshUnlocks().catch(() => false), feeds.refreshSaves(), this.#artPromise]),
        new Promise<void>((resolve) => visit.setTimeout(resolve, motion.screenHoldMaxMs)),
      ]),
      () => {
        this.#reads = true;
        this.#reveal();
      },
    );
    if (__MC_TEST_HOOKS__)
      installTitleRouteHooks(
        {
          focused: () => this.#focus.focused,
          stops: () => this.#stops,
        },
        feeds,
        {
          status: (text) => (this.statusText = text),
          problem: (text) => this.#replayProblem(text),
          redraw: () => this.requestUpdate(),
        },
      );
  }

  #measure(): void {
    const { clientWidth: width, clientHeight: height } = this;
    if (width !== this.size.width || height !== this.size.height) this.size = { width, height };
  }

  #choose(): void {
    const box = artPanelOf(this.size.width || window.innerWidth, this.size.height || window.innerHeight);
    const art = artVisits.choose(box, pictureDensity());
    this.#art = art ? { url: art.url } : null;
  }

  #reveal(): void {
    if (!this.#reads || this.ready) return;
    this.ready = true;
    this.#fade?.in();
  }

  /** Every 250 ms: the pop-ups' open state lights their buttons, and the chrome slots follow where the row is drawn. */
  #watch(): void {
    const host = this.#host;
    if (!host) return;
    const language = host.isActive(SCENES.languagePopup);
    const music = host.isActive(SCENES.musicPlayer);
    if (language !== this.#popupState.language || music !== this.#popupState.music) {
      this.#popupState = { language, music };
      this.popups = { language, music };
    }
    this.#placeChrome();
    // An overlay opening or closing hides or brings back the ring.
    this.#focus.refreshRing();
  }

  /** The Report and music slots are where the page drew those buttons (`title-route-hooks.ts`). */
  #placeChrome(): void {
    publishChromeSlots(this.#stops);
  }

  #checkRankUp(): void {
    // Not on points nobody has read yet: Boot can reach Title before the first progress read lands (#871).
    if (earnedAchievementIds() === null) return;
    const result = rankUpAnnouncementOf(lastRankSeen(), lifetimeChampionPoints());
    rememberRankSeen(result.remember);
    if (!result.announce) return;
    this.rankUp = result.text;
    appSession().music?.playEffect("extras-unlocked");
    this.visit.setTimeout(() => (this.rankUp = null), RANK_UP_MS);
  }

  /** Says why a replay didn't open, at the top of the screen, for a few seconds. */
  #replayProblem(text: string): void {
    this.problem = text;
    this.visit.setTimeout(() => (this.problem = null), REPLAY_PROBLEM_MS);
  }

  /**
   * Watches a stored game. Everything after an await is this visit's only while it lasts: a replay that opens after the
   * page left (or restarted) is disposed, never left holding the replay slot, and nothing navigates or reports a problem.
   */
  #watchSaved(save: SaveMeta): Promise<void> {
    const visit = this.visit;
    const host = this.#host;
    if (this.starting || !host || !visit.alive) return Promise.resolve();
    return visit.spawn(async () => {
      try {
        // Not guarded: an opened replay must reach the dispose below even when the visit ended while it opened.
        const replay = await openReplay({ kind: "stored", gameId: save.id });
        if (!visit.alive) return replay.dispose();
        // `host` is this visit's: once the visit ends `introReplay` sees it gone and disposes the replay instead of leaving.
        await introReplay(host, replay, SCENES.title);
      } catch (cause) {
        visit.run(() => this.#replayProblem(t(replayErrorKey(cause))));
      }
    });
  }

  #openGamesList(): void {
    const feeds = this.#feeds;
    const host = this.#host;
    if (!feeds || !host || host.isActive(SCENES.gamesList)) return;
    host.launch(SCENES.gamesList, {
      from: host.key,
      saves: feeds.listed(),
      onResume: (save) => void this.#resume(save),
      onWatch: (save) => void this.#watchSaved(save),
      onChanged: () => void feeds.refreshSaves(),
    } satisfies GamesListOverlayData);
  }

  /** Continue on a saved game: a guided run asks first how to open it; an ordinary one opens at once. */
  #resume(save: SaveMeta): Promise<void> {
    const visit = this.visit;
    const host = this.#host;
    if (this.starting || !host || !visit.alive) return Promise.resolve();
    return visit.spawn(() => resumeSave(host, save, () => this.#resumePlain(save.id)));
  }

  /**
   * Resumes a saved game in the shared session, then leaves for its screen. The visit is captured first and checked
   * after each await, right at the side effect: a resume that lands after the page left or restarted navigates nowhere
   * and touches no page state (the new visit has its own).
   */
  #resumePlain(gameId: string): Promise<void> {
    const visit = this.visit;
    const host = this.#host;
    const feeds = this.#feeds;
    if (this.starting || !host || !visit.alive) return Promise.resolve();
    this.starting = true;
    const { store } = appSession();
    // "Continue" resumes a saved game, never a guided run: the same reset as a new game's.
    appSession().guidedRun = false;
    appSession().guidedRunKind = undefined;
    setGuideRunLevelOverride(null);
    return visit.spawn(async () => {
      // Cancelled with the visit: a resume still queued when the page leaves never opens (the shared session is untouched).
      // False: this resume opened nothing (a newer open superseded it), so the session holds another request's game. The
      // page lets Continue go again and never leaves for a board that is not this save's (#1106 review).
      if (!(await visit.guard(store.resume(gameId, { signal: visit.signal })))) {
        visit.run(() => (this.starting = false));
        return;
      }
      if (store.state.status === "failed") {
        if (!visit.alive) return;
        this.starting = false;
        // Read the saves again rather than dropping Continue: the failed game was retired by the host, the others stand.
        await visit.guard(feeds?.refreshSaves() ?? Promise.resolve());
        visit.run(() => (this.statusText = store.state.error ?? "that game could not be resumed"));
        return;
      }
      // A game saved before its mulligans were done resumes on the setup deal screen, the only place a mulligan can be taken.
      const next = store.state.game?.step.phase === "setup" ? SCENES.setupDeal : SCENES.board;
      visit.run(() => host.leave(next));
    });
  }

  protected override render(): TemplateResult | typeof nothing {
    const feeds = this.#feeds;
    const glyphs = this.#glyphs;
    const host = this.#host;
    if (!feeds || !glyphs || !host || this.size.width === 0) return nothing;
    const { width, height } = this.size;
    this.#banner = titleBannerFor(host, feeds, () => this.requestUpdate());
    glyphs.reset();
    const { facts, gameIds, civilWarScenario } = titleFactsOf({
      width,
      height,
      feeds,
      glyphs,
      banner: this.#banner,
      starting: this.starting,
      statusText: this.statusText,
      problem: this.problem,
      rankUp: this.rankUp,
      focused: this.focused,
      popups: this.popups,
      sync: this.#sync?.chip() ?? null,
    });
    this.#wide = facts.mode === "wide";
    this.#gameIds = gameIds;
    this.#civilWar = civilWarScenario !== null;
    this.#onlinePanel = facts.promo !== "none";
    // Dev-only e2e hook: the platform whose mark the Continue row drew (never read by product code).
    if (__MC_TEST_HOOKS__) {
      (window as unknown as { __mcContinuePlatform?: string | null }).__mcContinuePlatform =
        facts.continue?.mark?.platform ?? null;
    }
    this.#actions = titleActionsOf(
      {
        scene: host,
        feeds,
        banner: this.#banner,
        leave: (scene, data) => this.#leave(scene, data),
        resume: (save) => void this.#resume(save),
        watch: (save) => void this.#watchSaved(save),
        openGamesList: () => this.#openGamesList(),
        rebuild: () => this.requestUpdate(),
        starting: () => this.starting,
      },
      gameIds,
      civilWarScenario,
    );
    // Sync now, from the footer: fetches a game finished on another device without a trip to Save data.
    this.#actions.set(SYNC_NOW_STOP, () => this.#sync?.syncNow());
    const artBox = this.#wide ? artPanelOf(width, height) : null;
    const dim = this.#wide && artBox ? `left:0;top:0;width:${artBox.width}px;height:100%` : "";
    return html`<mc-title-art
        style=${dim || "position:absolute;inset:0"}
        .src=${this.#art?.url ?? null}
        ?phone=${!this.#wide}
        @mc-title-art-ready=${() => this.#resolveArt()}
      ></mc-title-art>
      <mc-title-page
        style="position:absolute;inset:0;visibility:${this.ready ? "visible" : "hidden"}"
        .mode=${facts.mode}
        .input=${titlePageInputOf(facts)}
        @mc-title=${(event: CustomEvent<{ type: string; key: string }>) => {
          if (event.detail.type === "press") this.#actions.get(event.detail.key)?.();
        }}
      ></mc-title-page>`;
  }

  /** Leaves for another screen: the scene fades out (mirrored over the page) and starts it. */
  #leave(scene: string, data?: object): void {
    if (this.starting || !this.#host) return;
    this.#host.leave(scene, data);
  }

  protected override updated(): void {
    const page = this.querySelector<McTitlePage>("mc-title-page");
    const feeds = this.#feeds;
    const host = this.#host;
    if (!page || !feeds || !host) return;
    this.#glyphs?.settled();
    const turn = ++this.#wiring;
    const visit = this.visit;
    const current = (): boolean => turn === this.#wiring && visit.alive && this.isConnected;
    // After the page's own parts have rendered: the stops are read off its `data-stop` controls.
    visit.then(settleElements(page, current), (settled) => {
      // Under an overlay the page is inert and none of its controls is a stop: keep the stops it had until it is live again.
      if (!settled || !current() || pageHeld(this)) return;
      this.#stops = titleStopsOf({
        page,
        wide: this.#wide,
        gameIds: this.#gameIds,
        civilWar: this.#civilWar,
        onlinePanel: this.#onlinePanel,
        continuable: feeds.continuable !== null,
        removeConfirm: this.#wide && feeds.removing !== null && this.#gameIds.includes(feeds.removing),
        updateActions: this.#banner?.stops ?? [],
      });
      this.#handlers = titleFocusHandlers(this.#stops.order, {
        host,
        scroller: () => page.scroller,
        focusChanged: (id) => (this.focused = id),
        starting: () => this.starting,
        gamesStop: () =>
          this.#stops?.stops.map((stop) => stop.id).find((id) => id.startsWith("game:")) ??
          ["games-row", "remove-keep"].find((id) => this.#stops?.stops.some((stop) => stop.id === id)),
        focusKey: (key) => void this.#focus.focus(key),
        trophies: () => this.#actions.get("trophies")?.(),
      });
      this.#focus.set(this.#stops.stops, this.#handlers);
      this.#placeChrome();
    });
  }
}

if (!customElements.get("mc-title-route")) customElements.define("mc-title-route", McTitleRoute);

declare global {
  interface HTMLElementTagNameMap {
    "mc-title-route": McTitleRoute;
  }
}
