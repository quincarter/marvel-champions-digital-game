import { SignalWatcher } from "@lit-labs/signals";
import { html, nothing, type PropertyDeclarations, type TemplateResult } from "lit";
import "@mc/ui";
import "../mc-past-games-page/mc-past-games-page.js";
import type { McPastGamesPage } from "../mc-past-games-page/McPastGamesPage.js";
import { artLanguageNow } from "../../../art/art-source.js";
import { refreshPackArt } from "../../../art/pack-art.js";
import type { PastGamesEventDetail } from "../../../components/past-games/shared/past-games-events.types.js";
import { ControlGlyphs } from "../../../dom/control-glyphs.js";
import { forgetDeckInsights } from "../../../progression/card-play.js";
import { refreshUnlocks } from "../../../progression/progression.js";
import { onBackfillProgress } from "../../../progression/stats-backfill.js";
import { settleElements } from "../../../dom/element-settle.js";
import { PictureLeases } from "../../../dom/picture-leases.js";
import { onArtChange, onLanguageChange } from "../../../language-change.js";
import { onLoadedPacksChange } from "../../../packs/pack-registry.js";
import { onSyncApplied } from "../../../sync/sync-events.js";
import { inputDevice } from "../../../platform/input-device.js";
import { McRoutePage } from "../../../router/route-page.js";
import type { RouteVisit } from "../../../router/route-visit.js";
import { followStopFocus } from "../../../router/visit-stop-focus.js";
import { SCENES } from "../../../scenes/keys.js";
import { pastGamesVisits, type PastGamesSceneData } from "../../../scenes/past-games.js";
import { PastGamesFlow } from "../../../scenes/past-games/flow.js";
import type { SceneVisit } from "../../../scenes/scene-visit.js";
import { installFocusHooks, viewportBox } from "../../../services/focus/focus-hooks.js";
import type { FocusHandlers } from "../../../services/focus/focus-service.js";
import { FocusStopsController } from "../../../services/focus/focus-stops.js";
import { HOVER_LARGE_ATTRIBUTE, setHoverSource } from "../../../services/hover/hover-service.js";
import { PAGE_LIVE_EVENT, pageHeld } from "../../../services/overlay-layer.js";
import { hostOfScene, visitScreenHost } from "../../../services/screen-host.js";
import { appSession } from "../../../session.js";
import { settledGameIdsOf } from "../../../campaign/unfolded-game.js";
import { IdbCampaignStorage } from "../../../engine/idb-campaign-storage.js";
import type { CampaignRecord } from "../../../engine/campaign-storage.js";
import { PastGamesState, PastGamesStore } from "../../../shared/stores/past-games.store.js";
import { PageFade } from "../../../ui/page-fade.js";
import { loadCardNames } from "../../../view/card-names.js";
import { loadCardText } from "../../../view/card-text.js";
import { DrawWaiters } from "../../../view/draw-waiters.js";
import { pastGamesFocusHandlers, pastGamesStopsOf, type PastGamesStops } from "./past-games-route-focus.js";

/**
 * # Past games route
 * Past games as a routed page: a signal watcher over `PastGamesStore` that draws `mc-past-games-page` (the ink bar, the
 * tabs, the search, the list of games and the details) and hands every `mc-past-games` press to `PastGamesFlow`. The page
 * focus service carries its controller behaviour (`past-games-route-focus.ts`); the shell's `HoverService` hears the
 * pictures' card hover, and a hold on a picture opens the card's Inspect sheet. A pack scan that fails to load reads its
 * file again (`mc-image-error`). `scenes/past-games.ts` is only the scene identity.
 *
 * @element mc-past-games-route
 */
export class McPastGamesRoute extends SignalWatcher(McRoutePage) {
  static override properties: PropertyDeclarations = { size: { state: true }, ready: { state: true } };

  declare size: { width: number; height: number };
  declare ready: boolean;

  // No page drawn (a zero-size pass, or not started): no stops and no handlers are published.
  readonly #focus = new FocusStopsController(this, () =>
    this.#stops ? { stops: this.#stops.stops, handlers: this.#handlers } : null,
  );
  #store: PastGamesStore | null = null;
  #flow: PastGamesFlow | null = null;
  #host: ReturnType<typeof visitScreenHost> | null = null;
  #glyphs: ControlGlyphs | null = null;
  #leases: PictureLeases | null = null;
  #fade: PageFade | null = null;
  #draws = new DrawWaiters();
  #stops: PastGamesStops | null = null;
  #handlers: FocusHandlers = {};
  #listened = new WeakSet<HTMLElement>();
  #wiring = 0;

  constructor() {
    super();
    this.size = { width: 0, height: 0 };
    this.ready = false;
  }

  protected override createRenderRoot(): HTMLElement {
    return this;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    Object.assign(this.style, { position: "absolute", inset: "0", display: "block", overflow: "hidden" });
    this.dataset.scene = SCENES.pastGames;
    // Its pictures are art, not the card: a hover shows the card however small the picture is drawn.
    this.setAttribute(HOVER_LARGE_ATTRIBUTE, "");
    // Each connect is a new visit: nothing shows until its own screen starts.
    this.ready = false;
    this.#fade = new PageFade(this);
    this.#draws = new DrawWaiters();
    this.#listened = new WeakSet();
    const visit = this.visit;
    // A page that went before the scene came up stops waiting (the signal); the owned continuation drops a hand-off that
    // lands after the page left (or restarted) in the same tick.
    visit.then(pastGamesVisits.when(visit.signal), (screen) => this.#start(screen, visit));
  }

  override disconnectedCallback(): void {
    // Ends this visit: its timers, listeners and awaits stop, and its screen host neither leaves nor launches.
    super.disconnectedCallback();
    this.#dropStops();
    this.#draws.gone();
    this.#glyphs?.dispose();
    this.#glyphs = null;
    this.#leases?.dispose();
    this.#leases = null;
    this.#flow = null;
    this.#host = null;
    this.#store = null;
    this.#fade?.destroy();
    this.#fade = null;
  }

  #dropStops(): void {
    this.#wiring++;
    this.#stops = null;
    this.#handlers = {};
    this.#focus.clear();
  }

  #page(): McPastGamesPage | null {
    return this.querySelector<McPastGamesPage>("mc-past-games-page");
  }

  #start(screen: SceneVisit<PastGamesSceneData>, visit: RouteVisit): void {
    // Nothing is allocated for a visit that is already over (left, or restarted in the same tick).
    if (!visit.alive || !this.isConnected || this.visit !== visit) return;
    const { scene, data } = screen;
    const host = visitScreenHost(hostOfScene(scene), visit);
    this.#host = host;
    const store = new PastGamesStore(new PastGamesState(data));
    this.#store = store;
    const changed = (): void => {
      if (visit.alive) store.changed();
    };
    const draws = this.#draws;
    const flow = new PastGamesFlow({
      host,
      store,
      focus: { focusKey: (key) => void this.#focus.focus(key) },
      afterDraw: () => draws.next(() => visit.alive),
      page: () => this.#page(),
      later: (fn, ms) => void visit.setTimeout(fn, ms),
      saves: {
        delete: async (ids) => {
          const deleted = await appSession().store.deleteSaves(ids);
          // Stats read the saves each time they open; the kept per-card insights are read again now. Progress is
          // refreshed too, though the store kept what the games earned (`progression/retained-progress.ts`), so it holds.
          forgetDeckInsights();
          void refreshUnlocks().catch(() => false);
          return deleted;
        },
        list: () => appSession().store.listSaves(),
        folded: async () => {
          // Read straight from the store (the service's own load opens a run's packs as a side effect).
          const storage = new IdbCampaignStorage();
          const records: CampaignRecord[] = [];
          for (const summary of await storage.list()) {
            const record = await storage.load(summary.id);
            if (record) records.push(record);
          }
          // The same reading as the engine core's delete (`settledGameIdsOf`), so what is offered is what goes.
          return settledGameIdsOf(records, await appSession().store.listSaves());
        },
      },
    });
    this.#flow = flow;
    this.#leases = new PictureLeases();
    this.#glyphs = new ControlGlyphs(
      {
        now: () => performance.now(),
        nextFrame: (fn) => void requestAnimationFrame(() => fn()),
        cancelFrame: () => undefined,
        onEnd: (fn) => visit.add(fn),
        offEnd: () => undefined,
      },
      changed,
    );
    this.#measure();
    const resize = new ResizeObserver(() => this.#measure());
    resize.observe(this);
    visit.add(() => resize.disconnect());
    // The screen's own fade: a camera fade-out (goToScreen) is mirrored over the page for the same length and colour.
    const camera = scene.cameras.main;
    const fadeOut = (_c: unknown, _e: unknown, duration: number, r: number, g: number, b: number): void =>
      this.#fade?.out(duration, { r, g, b });
    camera.on("camerafadeoutstart", fadeOut);
    visit.add(() => camera.off("camerafadeoutstart", fadeOut));
    // The card that won is named in the card language, from tables read on first use (nothing to read in English).
    const names = (loaded: () => void = changed): void => {
      const lang = artLanguageNow();
      visit.then(Promise.all([loadCardNames(lang), loadCardText(lang)]), loaded);
    };
    names();
    visit.add(
      onLanguageChange(() => {
        changed();
        // A moved game's unnamed deck is named by its hero and aspect, in the new language once its tables are in.
        names(() => {
          changed();
          void flow.refreshNames();
        });
      }),
    );
    // A pack's pictures are read from the store after the packs load: draw again when they land.
    visit.add(onArtChange(changed));
    // Which deck moved games count in follows the installed packs and what a sync brings (#1827).
    visit.add(onLoadedPacksChange(() => void flow.refreshNames()));
    visit.add(onSyncApplied(() => void flow.refreshNames()));
    visit.listen(window, PAGE_LIVE_EVENT, () => this.requestUpdate());
    visit.listen(this, "mc-past-games", (event) => flow.heard((event as CustomEvent<PastGamesEventDetail>).detail));
    visit.listen(this, "mc-search", (event) => flow.search((event as CustomEvent<{ value: string }>).detail.value));
    // A pack scan that fails to load reads its file again (`mc-image-error` from a picture with a retry key).
    visit.listen(this, "mc-image-error", (event) => {
      const { key, src } = (event as CustomEvent<{ key?: string; src?: string | null }>).detail ?? {};
      if (key) refreshPackArt(key, src ?? undefined);
    });
    // A hold or right-click on a card picture: the card's own Inspect sheet.
    visit.listen(this, "mc-card-inspect", (event) => {
      const { cardId, face } = (event as CustomEvent<{ cardId: string; face?: unknown }>).detail;
      flow.inspect(cardId, face);
    });
    // A stop's native focus (a screen reader, Tab) moves the page's focus there too.
    followStopFocus(visit, this, (key) => void this.#focus.focus(key));
    // A finished game's custom card whose pack has gone: the popover draws from the game's own record, as before.
    visit.add(
      setHoverSource(this, (cardId) => {
        const card = store.st.records.get(cardId);
        return card ? { card } : undefined;
      }),
    );
    this.ready = true;
    this.#fade?.in();
    // The words measured before the fonts were in: lay the bar out again once they are.
    if (typeof document !== "undefined" && document.fonts?.ready) visit.then(document.fonts.ready, changed);
    const load = (): void => visit.then(appSession().store.listSaves(), (saves) => flow.loaded(saves));
    load();
    // An older game's row can say more once the backfill has read its log (which card won): read the saves again.
    visit.add(onBackfillProgress((progress) => (!progress.running && progress.written > 0 ? load() : undefined)));
  }

  #measure(): void {
    // Once Back or a replay has taken the screen, it no longer lays itself out again.
    const st = this.#store?.st;
    if (st?.leaving || st?.resizeStopped) return;
    const { clientWidth: width, clientHeight: height } = this;
    if (width !== this.size.width || height !== this.size.height) this.size = { width, height };
  }

  protected override render(): TemplateResult | typeof nothing {
    const store = this.#store;
    const flow = this.#flow;
    const glyphs = this.#glyphs;
    const leases = this.#leases;
    if (!store || !flow || !glyphs || !leases || this.size.width === 0) return nothing;
    // Tracked: the page draws again when the store says something changed.
    void store.revision;
    glyphs.reset();
    const device = inputDevice();
    const build = flow.build(this.size, leases, glyphs, {
      pad: device.mode === "pad",
      steam: device.mode === "pad" && device.pad?.steam === true,
    });
    return html`<mc-past-games-page style="position:absolute;inset:0" .model=${build.model}></mc-past-games-page>`;
  }

  protected override updated(): void {
    const page = this.#page();
    if (!page) return this.#dropStops();
    const flow = this.#flow;
    const host = this.#host;
    const store = this.#store;
    if (!flow || !host || !store) return;
    this.#glyphs?.settled();
    const turn = ++this.#wiring;
    const visit = this.visit;
    void settleElements(page, () => turn === this.#wiring && visit.alive && page.isConnected).then((settled) => {
      if (!settled || turn !== this.#wiring || !visit.alive) return;
      // The new pictures are mounted: the ones the last pass held are given back now.
      this.#leases?.end();
      const scroller = page.listScroller;
      if (scroller && flow.placeList(scroller, this.#listened.has(scroller))) {
        this.#listened.add(scroller);
        visit.listen(scroller, "scroll", () => flow.listMoved(scroller.scrollTop), { passive: true });
      }
      // Under an overlay the page is inert and none of its controls is a stop: keep the stops it had until it is live again.
      if (pageHeld(this)) return;
      const st = store.st;
      const stops = pastGamesStopsOf(
        page,
        st.rows.map((row) => row.id),
        st.popupOpen,
        st.removal !== null,
      );
      this.#stops = stops;
      this.#handlers = pastGamesFocusHandlers(stops.order, { host, flow });
      this.#focus.set(stops.stops, this.#handlers);
      this.#draws.drawn();
      if (__MC_TEST_HOOKS__)
        installFocusHooks(SCENES.pastGames, {
          focused: () => this.#focus.focused,
          routes: () => (this.#stops?.stops ?? []).map((stop) => ({ key: stop.id, rect: viewportBox(stop.element) })),
        });
    });
  }
}

if (!customElements.get("mc-past-games-route")) customElements.define("mc-past-games-route", McPastGamesRoute);

declare global {
  interface HTMLElementTagNameMap {
    "mc-past-games-route": McPastGamesRoute;
  }
}
