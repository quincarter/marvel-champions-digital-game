import { SignalWatcher } from "@lit-labs/signals";
import { html, nothing, type PropertyDeclarations, type TemplateResult } from "lit";
import "@mc/ui";
import "../mc-mod-store-page/mc-mod-store-page.js";
import type { McModStorePage } from "../mc-mod-store-page/mc-mod-store-page.js";
import { refreshPackArt } from "../../../art/pack-art.js";
import { onPreviewArtArrived } from "../../../art/preview-art.js";
import {
  MOD_STORE_RENDERED,
  type ModStoreEventDetail,
} from "../../../components/mod-store/shared/mod-store-events.types.js";
import { ControlGlyphs } from "../../../dom/control-glyphs.js";
import { settleElements } from "../../../dom/element-settle.js";
import { ScrollMemory } from "../../../dom/scroll-memory.js";
import { visitFrame } from "../../../dom/visit-frame.js";
import { onArtChange } from "../../../language-change.js";
import { onActivePackStatuses } from "../../../packs/active-packs.js";
import { onPreviewArrived } from "../../../packs/preview-client.js";
import { McRoutePage } from "../../../router/route-page.js";
import type { RouteVisit } from "../../../router/route-visit.js";
import { followStopFocus } from "../../../router/visit-stop-focus.js";
import { onSyncApplied } from "../../../sync/sync-events.js";
import { SCENES } from "../../../scenes/keys.js";
import type { SceneVisit } from "../../../scenes/scene-visit.js";
import { modStoreVisits, type ModStoreSceneData } from "../../../scenes/mod-store.js";
import { ModStoreFlow } from "../../../scenes/mod-store/flow.js";
import { StorePictures } from "../../../scenes/mod-store/pictures.js";
import { installFocusHooks, revealStopIn, viewportBox } from "../../../services/focus/focus-hooks.js";
import type { FocusHandlers } from "../../../services/focus/focus-service.js";
import { FocusStopsController } from "../../../services/focus/focus-stops.js";
import { PAGE_LIVE_EVENT, pageHeld } from "../../../services/overlay-layer.js";
import { hostOfScene, visitScreenHost } from "../../../services/screen-host.js";
import { setHoverSource } from "../../../services/hover/hover-service.js";
import { hoverKeyOf } from "../../../scenes/mod-store/detail.js";
import { ModStoreStore } from "../../../shared/stores/mod-store.store.js";
import { motion } from "../../../tokens.js";
import { PageFade } from "../../../ui/page-fade.js";
import { settleWithin } from "../../../ui/picture-wait.js";
import { DrawWaiters } from "../../../view/draw-waiters.js";
import { modStoreFocusHandlers, modStoreStopsOf, modStoreViewOf, type ModStoreStops } from "./mod-store-route-focus.js";

/** Where the store's lists were left: kept across redraws and visits, as the scene kept it. */
const scrollMemory = new ScrollMemory();

/**
 * # Mod Store route
 * The Mod Store as a routed page: a signal watcher over `ModStoreStore` that draws `mc-mod-store-page` (the header, the
 * browse view or one pack's page, and the heads-up about mods) and hands every `mc-mod-store` press, the search box and a
 * hold on a card picture to `ModStoreFlow`. The page focus service carries its controller behaviour
 * (`mod-store-route-focus.ts`) and the shell's hover service the card popover. `scenes/mod-store.ts` is only the scene
 * identity.
 *
 * @element mc-mod-store-route
 */
export class McModStoreRoute extends SignalWatcher(McRoutePage) {
  static override properties: PropertyDeclarations = { size: { state: true }, ready: { state: true } };

  declare size: { width: number; height: number };
  declare ready: boolean;

  // No page drawn (a zero-size pass, or not started): no stops and no handlers are published.
  readonly #focus = new FocusStopsController(this, () =>
    this.#stops ? { stops: this.#stops.stops, handlers: this.#handlers } : null,
  );
  #store: ModStoreStore | null = null;
  #flow: ModStoreFlow | null = null;
  #host: ReturnType<typeof visitScreenHost> | null = null;
  #glyphs: ControlGlyphs | null = null;
  #pictures: StorePictures | null = null;
  #fade: PageFade | null = null;
  #draws = new DrawWaiters();
  #stops: ModStoreStops | null = null;
  #handlers: FocusHandlers = {};
  /** A draw began its pack-picture leases and has not ended them (`PackLeases.end`, in `updated`). */
  #leasing = false;
  #stopsQueued = false;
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
    this.dataset.scene = SCENES.modStore;
    // Each connect is a new visit: nothing shows until its own screen starts.
    this.ready = false;
    this.#stopsQueued = false;
    this.#fade = new PageFade(this);
    this.#draws = new DrawWaiters();
    const visit = this.visit;
    // A page that went before the scene came up stops waiting (the signal); the owned continuation drops a hand-off that
    // lands after the page left (or restarted) in the same tick.
    visit.then(modStoreVisits.when(visit.signal), (screen) => this.#start(screen, visit));
  }

  override disconnectedCallback(): void {
    // Ends this visit: its timers, listeners and awaits stop, its controller hooks are given up, and its screen host neither
    // leaves nor launches.
    super.disconnectedCallback();
    this.#dropStops();
    this.#draws.gone();
    this.#glyphs?.dispose();
    this.#glyphs = null;
    this.#pictures?.leases.dispose();
    this.#pictures = null;
    this.#leasing = false;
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

  #page(): McModStorePage | null {
    return this.querySelector<McModStorePage>("mc-mod-store-page");
  }

  #start(screen: SceneVisit<ModStoreSceneData>, visit: RouteVisit): void {
    // Nothing is allocated for a visit that is already over (left, or restarted in the same tick).
    if (!visit.alive || !this.isConnected || this.visit !== visit) return;
    const { scene, data } = screen;
    const host = visitScreenHost(hostOfScene(scene), visit);
    this.#host = host;
    const store = new ModStoreStore();
    this.#store = store;
    const pictures = new StorePictures();
    this.#pictures = pictures;
    const changed = (): void => {
      if (visit.alive) store.changed();
    };
    const draws = this.#draws;
    const flow = new ModStoreFlow({
      host,
      store,
      data,
      pictures,
      focus: { focused: () => this.#focus.focused, focusKey: (key) => this.#focus.focus(key) },
      view: {
        focusSearch: () => this.#page()?.searchField?.focusInput(),
        scrollList: (pixels) => this.#scrollList(pixels),
      },
      afterDraw: () => draws.next(() => visit.alive),
      later: (ms, run) => void visit.setTimeout(run, ms),
    });
    this.#flow = flow;
    // The controller draws, asks and leaves through this visit until it ends.
    visit.add(flow.start());
    this.#glyphs = new ControlGlyphs(
      {
        now: () => performance.now(),
        nextFrame: (fn) => void visitFrame(visit, fn),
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
    // A pack finishing its load (after an install, or at boot) and a picture arriving both redraw the page: a preview or a
    // pack picture arriving from the pack host redraws what shows it.
    const soon = (): void => flow.redrawSoon();
    visit.add(onActivePackStatuses(soon));
    visit.add(onArtChange(soon));
    visit.add(onPreviewArrived(soon));
    visit.add(onPreviewArtArrived(soon));
    visit.listen(window, PAGE_LIVE_EVENT, () => {
      flow.pageLive();
      this.requestUpdate();
    });
    // A sync may bring in another device's list of mods, or link or unlink this one.
    visit.add(onSyncApplied(soon));
    visit.listen(this, "mc-mod-store", (event) => flow.heard((event as CustomEvent<ModStoreEventDetail>).detail));
    visit.listen(this, "mc-search", (event) => flow.search((event as CustomEvent<{ value: string }>).detail.value));
    // A pack picture's blob URL went stale before its lazy image loaded: read it again, once.
    visit.listen(this, "mc-image-error", (event) => {
      const { key, src } = (event as CustomEvent<{ key?: string; src?: string | null }>).detail;
      if (key) refreshPackArt(key, src ?? undefined);
    });
    // A part of the page drew: its focus stops may have changed (a list waits for its width), read a frame later.
    visit.listen(this, MOD_STORE_RENDERED, () => this.#queueStops());
    // A press-and-hold or right-click on a card picture opens Inspect.
    visit.listen(this, "mc-card-inspect", (event) => {
      const { cardId, face } = (event as CustomEvent<{ cardId: string; face?: unknown }>).detail;
      flow.inspectHeld(cardId, face);
    });
    // A stop's native focus (a screen reader, Tab) moves the page's focus there too.
    followStopFocus(visit, this, (key) => void this.#focus.focus(key));
    // A pack's card before it is installed (no pool has it): the popover draws from the pack page's own record and picture.
    visit.add(setHoverSource(this, (cardId, face) => store.st.detail?.hovers.get(hoverKeyOf(cardId, face))));
    // The catalog (usually the saved copy, at once) before the store fades in, not a "Loading" page swapped for it. The first
    // time the store opens, the heads-up about mods shows over it once its two portraits are in: they load while the store is
    // held. Neither holds the screen on the void longer than the hold.
    const holds: Promise<unknown>[] = [flow.load()];
    const portraits = flow.noticePortraits();
    if (portraits) {
      holds.push(portraits);
      visit.then(portraits, () => flow.openFirstNotice());
    }
    visit.then(
      settleWithin(Promise.all(holds), motion.screenHoldMaxMs, (run, ms) => void visit.setTimeout(run, ms)),
      () => {
        this.ready = true;
        this.#fade?.in();
      },
    );
    this.requestUpdate();
  }

  #measure(): void {
    const { clientWidth: width, clientHeight: height } = this;
    if (width !== this.size.width || height !== this.size.height) this.size = { width, height };
  }

  #scrollList(pixels: number): void {
    this.#page()?.scrollList(pixels);
  }

  protected override render(): TemplateResult | typeof nothing {
    const store = this.#store;
    const flow = this.#flow;
    const glyphs = this.#glyphs;
    const pictures = this.#pictures;
    if (!store || !flow || !glyphs || !pictures || this.size.width === 0) return nothing;
    // Tracked: the page draws again when the store says something changed.
    void store.revision;
    glyphs.reset();
    // The pack art this draw shows is held until the next draw replaces it (`updated` ends the round).
    pictures.leases.begin();
    this.#leasing = true;
    const build = flow.build(this.size, glyphs);
    return html`<mc-mod-store-page
      style="position:absolute;inset:0"
      .size=${build.size}
      .scrollMemory=${scrollMemory}
      .model=${build.model}
    ></mc-mod-store-page>`;
  }

  protected override updated(): void {
    if (this.#leasing) {
      this.#pictures?.leases.end();
      this.#leasing = false;
    }
    const page = this.#page();
    if (!page) return this.#dropStops();
    if (!this.#flow || !this.#host || !this.#store) return;
    this.#glyphs?.settled();
    this.#settle(page);
  }

  /** Reads the page's stops a frame after it drew, once its parts (a list waits for its width) have too. */
  #queueStops(): void {
    if (this.#stopsQueued) return;
    this.#stopsQueued = true;
    visitFrame(this.visit, () => {
      this.#stopsQueued = false;
      const page = this.#page();
      if (page && this.#flow) this.#settle(page);
    });
  }

  #settle(page: McModStorePage): void {
    const flow = this.#flow;
    const host = this.#host;
    const store = this.#store;
    if (!flow || !host || !store) return;
    const turn = ++this.#wiring;
    const visit = this.visit;
    void settleElements(page, () => turn === this.#wiring && visit.alive && page.isConnected).then((settled) => {
      // Under an overlay the page is inert and none of its controls is a stop: keep the stops it had until it is live again.
      if (!settled || turn !== this.#wiring || !visit.alive || pageHeld(this)) return;
      const st = store.st;
      const stops = modStoreStopsOf(page, modStoreViewOf(st.notice !== null, st.detail !== null, st.settings !== null));
      this.#stops = stops;
      this.#handlers = modStoreFocusHandlers(stops.order, {
        host,
        flow,
        scroll: (pixels) => this.#scrollList(pixels),
        height: () => this.size.height,
      });
      this.#focus.set(stops.stops, this.#handlers);
      this.#draws.drawn();
      if (__MC_TEST_HOOKS__)
        installFocusHooks(SCENES.modStore, {
          focused: () => this.#focus.focused,
          routes: () => (this.#stops?.stops ?? []).map((stop) => ({ key: stop.id, rect: viewportBox(stop.element) })),
          reveal: (key) => revealStopIn(this.#stops?.stops ?? [], key),
        });
    });
  }
}

if (!customElements.get("mc-mod-store-route")) customElements.define("mc-mod-store-route", McModStoreRoute);

declare global {
  interface HTMLElementTagNameMap {
    "mc-mod-store-route": McModStoreRoute;
  }
}
