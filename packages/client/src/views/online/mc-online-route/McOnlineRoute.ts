import { SignalWatcher } from "@lit-labs/signals";
import { html, LitElement, nothing, type PropertyDeclarations, type TemplateResult } from "lit";
import "../mc-online-page/mc-online-page.js";
import type { McOnlinePage } from "../mc-online-page/McOnlinePage.js";
import type { OnlineEventDetail } from "../../../components/online/shared/online-events.types.js";
import { ControlGlyphs } from "../../../dom/control-glyphs.js";
import { settleElements } from "../../../dom/element-settle.js";
import { bindStopFocus } from "../../../dom/element-stops.js";
import { t } from "../../../i18n/translate.js";
import { pollLiveRooms } from "../../../platform/live-rooms.js";
import { SCENES } from "../../../scenes/keys.js";
import { whenOnlineVisit, type OnlineVisit } from "../../../scenes/online.js";
import { OnlineFlow } from "../../../scenes/online/online-flow.js";
import { showClosedNotice } from "../../../scenes/online/online-closed-notice.js";
import { buildOnlineModel } from "../../../scenes/online/online-page-model.js";
import { installFocusHooks } from "../../../services/focus/focus-hooks.js";
import { FocusStopsController } from "../../../services/focus/focus-stops.js";
import type { FocusHandlers } from "../../../services/focus/focus-service.js";
import { PAGE_LIVE_EVENT } from "../../../services/overlay-layer.js";
import { hostOfScene, type ScreenHost } from "../../../services/screen-host.js";
import { OnlineStore } from "../../../shared/stores/online.store.js";
import { PageFade } from "../../../ui/page-fade.js";
import { onlineFocusHandlers, onlineStopsOf, type OnlineStops } from "./online-route-focus.js";

/**
 * # Play online route
 * Play online as a routed page: a signal watcher over `OnlineStore` that draws `mc-online-page` (the name row, the Host and
 * Join blocks and the "Live now" list) and hands every press to `OnlineFlow`. The room's answer comes from the network
 * (`onRoomState`, in the flow); the "Live now" list is polled here. `scenes/online.ts` is only the scene identity: presses
 * leave and launch overlays through the scene (`ScreenHost`), so the fades, the platform Back and the scene-keyed machinery
 * keep working unchanged.
 *
 * @element mc-online-route
 */
export class McOnlineRoute extends SignalWatcher(LitElement) {
  static override properties: PropertyDeclarations = { size: { state: true }, ready: { state: true } };

  declare size: { width: number; height: number };
  declare ready: boolean;

  readonly #focus = new FocusStopsController(this, () => ({
    stops: this.#stops?.stops ?? [],
    handlers: this.#handlers,
  }));
  #visit: OnlineVisit | null = null;
  #host: ScreenHost | null = null;
  #store: OnlineStore | null = null;
  #flow: OnlineFlow | null = null;
  #glyphs: ControlGlyphs | null = null;
  #fade: PageFade | null = null;
  #stops: OnlineStops | null = null;
  #handlers: FocusHandlers = {};
  #end: (() => void)[] = [];
  #resize: ResizeObserver | null = null;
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
    this.dataset.scene = SCENES.online;
    this.#fade = new PageFade(this);
    this.#waiting = new AbortController();
    void whenOnlineVisit(this.#waiting.signal).then((visit) => {
      if (this.isConnected) this.#start(visit);
    });
  }

  #waiting: AbortController | null = null;

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#waiting?.abort();
    this.#waiting = null;
    for (const fn of this.#end.splice(0).reverse()) fn();
    this.#flow?.stop();
    this.#glyphs?.dispose();
    this.#visit = null;
    this.#store = null;
    this.#flow = null;
    this.#fade?.destroy();
    this.#fade = null;
  }

  #start(visit: OnlineVisit): void {
    this.#visit = visit;
    const scene = visit.scene;
    const host = hostOfScene(scene);
    this.#host = host;
    const alive = (): boolean => this.isConnected && this.#visit === visit && scene.sys.isActive();
    const store = new OnlineStore();
    this.#store = store;
    const { data } = visit;
    store.message = data.invalidLink ? t("online.codeInvalid") : null;
    const flow = new OnlineFlow({
      host,
      store,
      alive,
      restoreCode: (text) => this.#page()?.codeField?.restoreValue(text),
    });
    this.#flow = flow;
    this.#glyphs = new ControlGlyphs(
      {
        now: () => performance.now(),
        nextFrame: (fn) => void requestAnimationFrame(() => fn()),
        cancelFrame: () => undefined,
        onEnd: (fn) => void this.#end.push(fn),
        offEnd: () => undefined,
      },
      () => store.changed(),
    );
    this.#measure();
    this.#resize = new ResizeObserver(() => this.#measure());
    this.#resize.observe(this);
    this.#end.push(() => this.#resize?.disconnect());
    // The screen's own fade: a camera fade-out (goToScreen) is mirrored over the page for the same length and colour.
    const camera = scene.cameras.main;
    const fadeOut = (_c: unknown, _e: unknown, duration: number, r: number, g: number, b: number): void =>
      this.#fade?.out(duration, { r, g, b });
    camera.on("camerafadeoutstart", fadeOut);
    this.#end.push(() => camera.off("camerafadeoutstart", fadeOut));
    const live = (): void => this.requestUpdate();
    window.addEventListener(PAGE_LIVE_EVENT, live);
    this.#end.push(() => window.removeEventListener(PAGE_LIVE_EVENT, live));
    // Real DOM focus on a stop (a screen reader, a key) moves the route there too.
    this.#end.push(bindStopFocus(this, (key) => void this.#focus.focus(key)));
    // The public "Live now" rooms: polled while the screen is up, and fetched again when the tab comes back.
    const poll = pollLiveRooms((rooms) => {
      if (!alive() || JSON.stringify(rooms) === JSON.stringify(store.live)) return;
      store.live = rooms;
      store.changed();
    });
    this.#end.push(poll.stop);
    const onVisible = (): void => poll.refresh();
    document.addEventListener("visibilitychange", onVisible);
    this.#end.push(() => document.removeEventListener("visibilitychange", onVisible));
    this.ready = true;
    this.#fade?.in();
    flow.begin(data);
    if (data.closedNotice)
      showClosedNotice(host, alive, data.closedNotice, data.continueGameId, (id) => void flow.continueSingle(id));
  }

  #page(): McOnlinePage | null {
    return this.querySelector<McOnlinePage>("mc-online-page");
  }

  #measure(): void {
    const { clientWidth: width, clientHeight: height } = this;
    if (width !== this.size.width || height !== this.size.height) this.size = { width, height };
  }

  protected override render(): TemplateResult | typeof nothing {
    const store = this.#store;
    const glyphs = this.#glyphs;
    const flow = this.#flow;
    if (!store || !glyphs || !flow || this.size.width === 0) return nothing;
    // Tracked: the page draws again when the store says something changed.
    void store.revision;
    glyphs.reset();
    const model = buildOnlineModel({
      size: this.size,
      glyphs,
      busy: store.busy,
      code: store.code,
      message: store.message,
      live: store.live,
    });
    return html`<mc-online-page
      style="position:absolute;inset:0"
      .model=${model}
      @mc-online=${(event: CustomEvent<OnlineEventDetail>) => flow.heard(event.detail)}
    ></mc-online-page>`;
  }

  protected override updated(): void {
    const page = this.#page();
    const host = this.#host;
    const flow = this.#flow;
    if (!page || !host || !flow) return;
    this.#glyphs?.settled();
    const turn = ++this.#wiring;
    // After the page's own parts have rendered: the stops are read off its `data-stop` controls.
    void settleElements(page, () => turn === this.#wiring && this.isConnected).then((settled) => {
      // Under an overlay the page is inert and none of its controls is a stop: keep the stops it had until it is live again.
      if (!settled || this.closest("[inert]")) return;
      this.#stops = onlineStopsOf(page);
      this.#handlers = onlineFocusHandlers(this.#stops.order, {
        host,
        back: () => flow.back(),
        scroller: () => page.scroller,
      });
      this.#focus.set(this.#stops.stops, this.#handlers);
      if (__MC_TEST_HOOKS__)
        installFocusHooks(SCENES.online, {
          focused: () => this.#focus.focused,
          routes: () =>
            (this.#stops?.stops ?? []).map((stop) => {
              const r = stop.element.getBoundingClientRect();
              return { key: stop.id, rect: { x: r.left, y: r.top, width: r.width, height: r.height } };
            }),
        });
    });
  }
}

if (!customElements.get("mc-online-route")) customElements.define("mc-online-route", McOnlineRoute);

declare global {
  interface HTMLElementTagNameMap {
    "mc-online-route": McOnlineRoute;
  }
}
