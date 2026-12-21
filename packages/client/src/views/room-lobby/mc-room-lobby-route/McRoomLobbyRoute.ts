import { SignalWatcher } from "@lit-labs/signals";
import { html, nothing, type PropertyDeclarations, type TemplateResult } from "lit";
import "../mc-room-lobby-page/mc-room-lobby-page.js";
import type { McRoomLobbyPage } from "../mc-room-lobby-page/McRoomLobbyPage.js";
import { LOBBY_STOP } from "../../../components/room-lobby/room-lobby.stops.js";
import type { LobbyEvent } from "../../../components/room-lobby/room-lobby.types.js";
import { acceptSend } from "../../../components/room-chat/room-chat.types.js";
import { ControlGlyphs } from "../../../dom/control-glyphs.js";
import { SceneRender } from "../../../dom/scene-render.js";
import { bindStopFocus } from "../../../dom/element-stops.js";
import { McRoutePage } from "../../../router/route-page.js";
import type { RouteVisit, VisitTimer } from "../../../router/route-visit.js";
import { SCENES } from "../../../scenes/keys.js";
import { whenRoomLobbyVisit, type RoomLobbyVisit } from "../../../scenes/room-lobby/lobby-scene.js";
import { roomState } from "../../../platform/room.js";
import { lobbyStateFor } from "../../../scenes/room-lobby/lobby-state.js";
import { LobbyScreen } from "../../../scenes/room-lobby/lobby-screen.js";
import { ACTIVITY_DOT_MS } from "../../../view/room-host-activity.js";
import { installFocusHooks, revealStopIn, viewportBox } from "../../../services/focus/focus-hooks.js";
import { FocusStopsController } from "../../../services/focus/focus-stops.js";
import type { FocusHandlers, FocusStop } from "../../../services/focus/focus-service.js";
import { PAGE_LIVE_EVENT, pageHeld } from "../../../services/overlay-layer.js";
import { hostOfScene, visitScreenHost, type ScreenHost } from "../../../services/screen-host.js";
import { RoomLobbyStore } from "../../../shared/stores/room-lobby.store.js";
import { PageFade } from "../../../ui/page-fade.js";
import { lobbyFocusHandlers } from "./lobby-route-focus.js";

/** The host's activity line moves its dots this often (twice a step, so a step is never late by a whole one). */
const ACTIVITY_TICK_MS = ACTIVITY_DOT_MS / 2;

/**
 * # Room lobby route
 * A room's lobby as a routed page: a signal watcher over `RoomLobbyStore` (the room's state as heard from the network, and the
 * screen's own decisions) that draws `mc-room-lobby-page` from the model `LobbyScreen` builds, and wires the page focus
 * service, the card hover (the shell's `HoverService` hears the page's `mc-card-hover` events) and Inspect. The room's
 * updates reach the store through `onRoomState` (the shell's loop wakes on them too, `router/install-router.ts`).
 * `scenes/room-lobby/lobby-scene.ts` is now only the scene identity; presses leave and launch overlays through the scene
 * (`ScreenHost`), so the fades, the platform Back and the scene-keyed machinery keep working unchanged.
 *
 * @element mc-room-lobby-route
 */
export class McRoomLobbyRoute extends SignalWatcher(McRoutePage) {
  static override properties: PropertyDeclarations = { size: { state: true }, ready: { state: true } };

  declare size: { width: number; height: number };
  declare ready: boolean;

  readonly #focus = new FocusStopsController(this, () => ({
    stops: this.#stops,
    handlers: this.#handlers,
  }));
  readonly #turns = new SceneRender(() => this.isConnected && this.#host !== null);
  #host: ScreenHost | null = null;
  #store: RoomLobbyStore | null = null;
  #screen: LobbyScreen | null = null;
  #glyphs: ControlGlyphs | null = null;
  #fade: PageFade | null = null;
  #stops: readonly FocusStop[] = [];
  #handlers: FocusHandlers = {};
  #activity: VisitTimer | null = null;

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
    this.dataset.scene = SCENES.roomLobby;
    // Each connect is a new visit: nothing shows until its own screen starts, and the reused page is watched again by it.
    this.#watched = null;
    this.ready = false;
    this.#fade = new PageFade(this);
    this.#turns.reopen();
    const visit = this.visit;
    // A page that went before the scene came up stops waiting (the signal); the owned continuation drops a hand-off that
    // lands after the page left (or restarted) in the same tick.
    visit.then(whenRoomLobbyVisit(visit.signal), (screen) => this.#start(screen, visit));
  }

  override disconnectedCallback(): void {
    // Ends this visit: the screen is disposed, and its timers (the Epic retry, the back-off, the notes), listeners and
    // the activity tick go with it.
    super.disconnectedCallback();
    this.#turns.close();
    this.#activity = null;
    this.#glyphs?.dispose();
    this.#host = null;
    this.#store = null;
    this.#screen = null;
    this.#fade?.destroy();
    this.#fade = null;
    // A reconnect may reuse the drawn page: its pictures are watched again by the next visit.
    this.#watched = null;
  }

  #page(): McRoomLobbyPage | null {
    return this.querySelector<McRoomLobbyPage>("mc-room-lobby-page");
  }

  #start(lobby: RoomLobbyVisit, visit: RouteVisit): void {
    // Nothing is allocated (a store, a screen and its room listeners, a ResizeObserver) for a visit that is already over.
    if (!visit.alive || !this.isConnected || this.visit !== visit) return;
    const scene = lobby.scene;
    // Everything this visit starts answers to it: a room answer or a press after the player left touches nothing.
    const host = visitScreenHost(hostOfScene(scene), visit);
    this.#host = host;
    // The screen's own memory (side pick, Epic retry, chat window) outlives a trip to another screen, per room.
    const store = new RoomLobbyStore(lobbyStateFor(lobby.data?.preview ?? roomState()));
    this.#store = store;
    const screen = new LobbyScreen({
      host,
      store,
      visit,
      page: () => this.#page(),
      focusKey: (key) => void this.#focus.focus(key),
      focused: () => this.#focus.focused,
    });
    this.#screen = screen;
    // No room (a cold load of the lobby, say): the screen is on its way to Title.
    if (!screen.begin(lobby.data)) return;
    this.#glyphs = new ControlGlyphs(
      {
        now: () => performance.now(),
        nextFrame: (fn) => void requestAnimationFrame(() => fn()),
        cancelFrame: () => undefined,
        onEnd: (fn) => visit.add(fn),
        offEnd: () => undefined,
      },
      () => store.changed(),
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
    visit.listen(window, PAGE_LIVE_EVENT, () => this.requestUpdate());
    // Real DOM focus on a stop (a screen reader, a key) moves the route there too.
    visit.add(bindStopFocus(this, (key) => void this.#focus.focus(key)));
    // A press-and-hold on a card picture opens Inspect.
    visit.listen(this, "mc-card-inspect", (event) => {
      const { cardId, face } = (event as CustomEvent<{ cardId: string; face?: unknown }>).detail;
      host.launch(SCENES.inspect, { card: { cardId, face: face ?? { kind: "hero" } } });
    });
    for (const undo of screen.attach()) visit.add(undo);
    this.ready = true;
    this.#fade?.in();
    screen.openPreviewModes();
  }

  #measure(): void {
    const { clientWidth: width, clientHeight: height } = this;
    if (width !== this.size.width || height !== this.size.height) this.size = { width, height };
  }

  protected override render(): TemplateResult | typeof nothing {
    const store = this.#store;
    const screen = this.#screen;
    const glyphs = this.#glyphs;
    if (!store || !screen || !glyphs || this.size.width === 0) return nothing;
    // The room is left (a leave, a close) and the screen fades out: the last frame stays until it is gone.
    if (store.st.room.role === "none") return this.#last ?? nothing;
    // Tracked: the page draws again when the store says something changed.
    void store.revision;
    const model = screen.buildModel(this.size, glyphs);
    this.#last = html`<mc-room-lobby-page
      style="position:absolute;inset:0"
      .model=${model}
      @mc-room-lobby=${(event: CustomEvent<LobbyEvent>) => screen.alive() && screen.actions.on(event.detail)}
      @mc-room-chat=${(event: CustomEvent<{ text: string; via: string }>) => {
        if (screen.actions.send(event.detail.text, event.detail.via === "enter")) acceptSend(event);
      }}
      @mc-input=${(event: CustomEvent<{ value: string }>) => screen.actions.typed(event.detail.value)}
    ></mc-room-lobby-page>`;
    return this.#last;
  }

  #last: TemplateResult | null = null;

  protected override updated(): void {
    const page = this.#page();
    const screen = this.#screen;
    const model = screen?.model;
    if (!page || !screen || !model || !this.#host) return;
    this.#watchImages(page, screen);
    this.#turns.render(page, () => {
      const { order, stops } = screen.read(page, model);
      // Under an overlay the page is inert and none of its controls is a stop: keep the stops it had until it is live again.
      if (!pageHeld(this)) {
        this.#stops = stops;
        this.#handlers = lobbyFocusHandlers(order, {
          host: this.#host!,
          leave: () => screen.nav.leave(),
          hasStart: () => stops.some((stop) => stop.id === "start"),
          stepTab: (direction) => screen.stepTab(direction),
          scrollList: (pixels) => screen.scrollList(pixels),
          height: () => this.size.height,
        });
        const focused = this.#focus.focused;
        this.#focus.set(stops, this.#handlers);
        // Pressed, the branding button moves to the Settings tab or goes (#1454): the one beside it takes the focus.
        if (focused === LOBBY_STOP.branding && this.#focus.focused === null) this.#focus.focus(LOBBY_STOP.copy);
        if (__MC_TEST_HOOKS__)
          installFocusHooks(SCENES.roomLobby, {
            focused: () => this.#focus.focused,
            routes: () => this.#stops.map((stop) => ({ key: stop.id, rect: viewportBox(stop.element) })),
            reveal: (key) => revealStopIn(this.#stops, key),
          });
      }
      screen.finish(page);
      this.#syncActivity(screen);
    });
  }

  #watched: McRoomLobbyPage | null = null;

  /** A pack picture's blob URL went stale before its lazy image loaded: read again, once (the leases' own retry). */
  #watchImages(page: McRoomLobbyPage, screen: LobbyScreen): void {
    if (this.#watched === page) return;
    this.#watched = page;
    screen.leases.watch(page);
  }

  /** While the host's activity line shows, its dots move; with none, nothing ticks. */
  #syncActivity(screen: LobbyScreen): void {
    const wanted = this.#store?.st.activity != null;
    if (wanted && this.#activity === null) {
      // The visit's interval: it stops with the visit.
      this.#activity = this.visit.setInterval(() => {
        const patched = screen.tickActivity();
        const page = this.#page();
        if (patched && page) page.model = patched;
      }, ACTIVITY_TICK_MS);
    } else if (!wanted) this.#stopActivity();
  }

  #stopActivity(): void {
    this.#activity?.cancel();
    this.#activity = null;
  }
}

if (!customElements.get("mc-room-lobby-route")) customElements.define("mc-room-lobby-route", McRoomLobbyRoute);

declare global {
  interface HTMLElementTagNameMap {
    "mc-room-lobby-route": McRoomLobbyRoute;
  }
}
