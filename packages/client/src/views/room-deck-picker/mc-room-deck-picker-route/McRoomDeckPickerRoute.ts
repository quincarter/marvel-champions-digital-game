import { SignalWatcher } from "@lit-labs/signals";
import { html, nothing, type PropertyDeclarations, type TemplateResult } from "lit";
import "../mc-room-deck-picker-page/mc-room-deck-picker-page.js";
import type { McRoomDeckPickerPage } from "../mc-room-deck-picker-page/McRoomDeckPickerPage.js";
import type { RoomPickerEvent } from "../../../components/room-deck-picker/room-deck-picker.types.js";
import { currentPool } from "../../../content/pool.js";
import { ControlGlyphs } from "../../../dom/control-glyphs.js";
import { PictureLeases } from "../../../dom/picture-leases.js";
import { SceneRender } from "../../../dom/scene-render.js";
import { collectStops, bindStopFocus, deepActiveElement } from "../../../dom/element-stops.js";
import { onArtChange, onLanguageChange } from "../../../language-change.js";
import { warmDeckWorker } from "../../../platform/room.js";
import { McRoutePage } from "../../../router/route-page.js";
import type { RouteVisit } from "../../../router/route-visit.js";
import { SCENES } from "../../../scenes/keys.js";
import { whenRoomDeckPickerVisit, type RoomDeckPickerVisit } from "../../../scenes/room-deck-picker.js";
import { campaignHeroFilter, installPickerDebug } from "../../../scenes/room-deck-picker/picker-data.js";
import { PickerDecks, reducedMotion } from "../../../scenes/room-deck-picker/picker-decks.js";
import { bindPickerFields, SEARCH_FIELD } from "../../../scenes/room-deck-picker/picker-fields.js";
import { PickerFlow } from "../../../scenes/room-deck-picker/picker-flow.js";
import { pickerPageModelOf } from "../../../scenes/room-deck-picker/picker-page-model.js";
import { installFocusHooks, viewportBox } from "../../../services/focus/focus-hooks.js";
import { FocusStopsController } from "../../../services/focus/focus-stops.js";
import type { FocusHandlers } from "../../../services/focus/focus-service.js";
import { PAGE_LIVE_EVENT, pageHeld } from "../../../services/overlay-layer.js";
import { hostOfScene, visitScreenHost, type ScreenHost } from "../../../services/screen-host.js";
import { RoomDeckPickerStore } from "../../../shared/stores/room-deck-picker.store.js";
import { campaignFrameOf } from "../../../ui/campaign-chrome.js";
import { PageFade } from "../../../ui/page-fade.js";
import { deckDetailsOf } from "../../../view/room-deck-details-model.js";
import { isTextEntry } from "../../../view/keyboard-intent.js";
import { pickerFocusHandlers, pickerStopsOf, type PickerStops } from "./picker-route-focus.js";

/**
 * # Room deck picker route
 * The room's deck picker as a routed page: a signal watcher over `RoomDeckPickerStore` that draws `mc-room-deck-picker-page`
 * from the same models the scene used (`scenes/room-deck-picker/`) and hands every event to `PickerFlow`. It wires the page
 * focus service, the card hover (the shell's `HoverService` hears the page's `mc-card-hover` events) and Inspect. The pool
 * worker contract (`PickerDecks`: verdicts, generations) is untouched. `scenes/room-deck-picker.ts` is now only the scene
 * identity; presses leave and launch overlays through the scene (`ScreenHost`).
 *
 * @element mc-room-deck-picker-route
 */
export class McRoomDeckPickerRoute extends SignalWatcher(McRoutePage) {
  static override properties: PropertyDeclarations = { size: { state: true }, ready: { state: true } };

  declare size: { width: number; height: number };
  declare ready: boolean;

  readonly #focus = new FocusStopsController(this, () => ({
    stops: this.#stops?.stops ?? [],
    handlers: this.#handlers,
  }));
  /** This visit's screen has started (the scene came up). */
  #started = false;
  #host: ScreenHost | null = null;
  #store: RoomDeckPickerStore | null = null;
  #flow: PickerFlow | null = null;
  #glyphs: ControlGlyphs | null = null;
  #fade: PageFade | null = null;
  /** The pictures of one visit: disposed when it ends, made afresh on the next connect. */
  #leases = new PictureLeases();
  readonly #turns = new SceneRender(() => this.isConnected && this.#started);
  #stops: PickerStops | null = null;
  #handlers: FocusHandlers = {};
  /** What the last draw showed: whether the open deck's details are the whole screen. */
  #sheet = false;
  #watched: McRoomDeckPickerPage | null = null;
  /** Draws begun so far, and what is owed to the first draw after the one it was asked in (a focus after a render). */
  #drawn = 0;
  #queued: { readonly fn: () => void; readonly after: number; readonly done: (ran: boolean) => void }[] = [];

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
    this.dataset.scene = SCENES.roomDeckPicker;
    // Each connect is a new visit: the last one's leases were disposed, and the page mc-app's reused element still holds is
    // watched again by this visit's pictures.
    this.#leases = new PictureLeases();
    this.#watched = null;
    this.ready = false;
    this.#fade = new PageFade(this);
    this.#turns.reopen();
    const visit = this.visit;
    // A page that went before the scene came up stops waiting (the signal); the owned continuation drops a hand-off that
    // lands after the page left (or restarted) in the same tick.
    visit.then(whenRoomDeckPickerVisit(visit.signal), (screen) => this.#start(screen, visit));
  }

  override disconnectedCallback(): void {
    // Ends this visit: the flow stops, and its timers, listeners and awaits with it.
    super.disconnectedCallback();
    this.#turns.close();
    for (const item of this.#queued.splice(0)) item.done(false);
    this.#store?.decks?.destroy();
    this.#leases.dispose();
    this.#glyphs?.dispose();
    this.#started = false;
    this.#host = null;
    this.#store = null;
    this.#flow = null;
    this.#fade?.destroy();
    this.#fade = null;
    // A reconnect may reuse the drawn page: its pictures are watched again by the next visit.
    this.#watched = null;
  }

  #page(): McRoomDeckPickerPage | null {
    return this.querySelector<McRoomDeckPickerPage>("mc-room-deck-picker-page");
  }

  #start(screen: RoomDeckPickerVisit, visit: RouteVisit): void {
    // Nothing is allocated (a store, the deck worker's decks, a flow, a ResizeObserver) for a visit that is already over.
    if (!visit.alive || !this.isConnected || this.visit !== visit) return;
    this.#started = true;
    const scene = screen.scene;
    // Everything this visit starts answers to it: a room answer or a press after the player left touches nothing.
    const host = visitScreenHost(hostOfScene(scene), visit);
    this.#host = host;
    const alive = (): boolean => host.alive();
    const store = new RoomDeckPickerStore(screen.data);
    this.#store = store;
    // The deck worker boots and takes the packs while the player is still choosing, so Pick does not wait on it.
    if (!store.preview) warmDeckWorker();
    store.decks = new PickerDecks(alive, () => {
      store.details = null;
      store.changed();
    });
    const flow = new PickerFlow({
      host,
      store,
      visit,
      // Asked just after the store changed: it runs once the draw that shows that change has settled, never an older one.
      afterRender: (fn) =>
        new Promise<boolean>((resolve) => {
          this.#queued.push({ fn, after: this.#drawn, done: resolve });
          this.requestUpdate();
        }),
      focused: () => this.#focus.focused,
      focusKey: (key) => void this.#focus.focus(key),
      field: (key) => {
        const page = this.#page();
        return page
          ? ((collectStops(page).find((stop) => stop.key === key)?.element as
              | { focusInput?: () => void }
              | undefined) ?? null)
          : null;
      },
      page: () => this.#page(),
      releaseCaret: () => {
        const active = deepActiveElement();
        if (active instanceof HTMLElement && isTextEntry(active)) active.blur();
      },
    });
    this.#flow = flow;
    const unbindFields = bindPickerFields(this, {
      text: (field, text) => (field === SEARCH_FIELD ? flow.search(text) : flow.importText(text)),
      submit: (text) => flow.importSubmit(text),
    });
    visit.add(unbindFields);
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
    // A pack's picture that resolves later (a hero's scan, once its pack has loaded) draws in place of the blank.
    visit.add(onArtChange(() => alive() && store.changed()));
    visit.add(
      onLanguageChange(() => {
        store.details = null;
        if (alive()) store.changed();
      }),
    );
    visit.listen(window, PAGE_LIVE_EVENT, () => this.requestUpdate());
    // Real DOM focus on a stop (a screen reader, a key) moves the route there too.
    visit.add(bindStopFocus(this, (key) => void this.#focus.focus(key)));
    // A press-and-hold on a card picture opens Inspect.
    visit.listen(this, "mc-card-inspect", (event) => {
      const { cardId, face } = (event as CustomEvent<{ cardId: string; face?: unknown }>).detail;
      host.launch(SCENES.inspect, { card: { cardId, face: face ?? { kind: "hero" } } });
    });
    flow.listen();
    this.ready = true;
    this.#fade?.in();
    // Back from the deck builder: the deck just edited or built is open again, already in place.
    const wanted = store.focusDeckId;
    store.focusDeckId = null;
    void flow.reload(wanted);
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
    const frame = campaignFrameOf(this.size);
    this.#leases.begin();
    glyphs.reset();
    const { model, rows, open } = pickerPageModelOf({
      width: frame.width,
      phone: frame.phone,
      formFactor: frame.formFactor,
      state: store.room,
      seat: store.seat,
      preset: store.preset,
      options: store.decks?.options ?? null,
      onlyHero: campaignHeroFilter(store.campaignEdit, store.room, store.seat),
      query: store.query,
      view: store.view,
      selected: store.selected,
      importOpen: store.imp.open,
      importText: store.imp.text,
      importBusy: store.imp.flight.busy,
      note: store.note && performance.now() < store.note.until ? store.note.text : null,
      picking: store.picking,
      reducedMotion: reducedMotion(),
      leases: this.#leases,
      glyphs,
      detailsFor: (row) => {
        if (store.details?.id !== row.id) store.details = { id: row.id, details: deckDetailsOf(row, currentPool()) };
        return store.details.details;
      },
    });
    store.rows = rows;
    this.#sheet = open !== null && model.presentation === "sheet";
    this.#shownNow = open?.id ?? null;
    return html`<mc-room-deck-picker-page
      style="position:absolute;inset:0"
      .model=${model}
      @mc-room-picker=${(event: CustomEvent<RoomPickerEvent>) => flow.handle(event.detail)}
    ></mc-room-deck-picker-page>`;
  }

  #shownNow: string | null = null;

  protected override updated(): void {
    const page = this.#page();
    const store = this.#store;
    const host = this.#host;
    const flow = this.#flow;
    if (!page || !store || !host || !flow) return;
    // A page drawn nothing (a zero-width pass) and then again is a new element: its image retry is wired as the first was.
    if (this.#watched !== page) {
      this.#watched = page;
      this.#leases.watch(page);
    }
    const draw = ++this.#drawn;
    this.#turns.render(page, () => {
      this.#leases.end();
      this.#glyphs?.settled();
      if (store.listFromTop) {
        const scroller = page.decksScroller;
        if (scroller) scroller.scrollTop = 0;
        store.listFromTop = false;
      }
      if (store.shown !== this.#shownNow) {
        const scroller = page.detailsScroller;
        if (scroller) scroller.scrollTop = 0;
        store.shown = this.#shownNow;
      }
      // Under an overlay the page is inert and none of its controls is a stop: keep the stops it had until it is live again.
      if (pageHeld(this)) return;
      this.#stops = pickerStopsOf(page, this.#sheet);
      this.#handlers = pickerFocusHandlers(this.#stops.order, {
        host,
        backOrClose: () => flow.backOrClose(),
        picking: () => store.picking,
        scroller: () => this.#scroller(page, store),
      });
      this.#focus.set(this.#stops.stops, this.#handlers);
      if (__MC_TEST_HOOKS__) {
        installFocusHooks(SCENES.roomDeckPicker, {
          focused: () => this.#focus.focused,
          routes: () => (this.#stops?.stops ?? []).map((stop) => ({ key: stop.id, rect: viewportBox(stop.element) })),
        });
        installPickerDebug({
          hoverKey: () => (window as unknown as { __mcPageHover?: () => string | null }).__mcPageHover?.() ?? null,
          hoverCards: () => 0,
          actions: () => (this.#stops?.stops ?? []).map((stop) => stop.id),
        });
      }
      // What was asked of the draw after the one it was asked in (a focus on the panel that just opened) runs now.
      const due = this.#queued.filter((item) => item.after < draw);
      this.#queued = this.#queued.filter((item) => item.after >= draw);
      for (const item of due) {
        item.fn();
        item.done(true);
      }
    });
  }

  /** The element that scrolls under the focus: the details body (from its own buttons, or when it is the whole screen) or the decks. */
  #scroller(page: McRoomDeckPickerPage, store: RoomDeckPickerStore): HTMLElement | null {
    const focused = this.#focus.focused;
    const sheet = store.selected !== null && page.model?.presentation === "sheet";
    return sheet || focused?.startsWith("panel:") ? page.detailsScroller : page.decksScroller;
  }
}

if (!customElements.get("mc-room-deck-picker-route"))
  customElements.define("mc-room-deck-picker-route", McRoomDeckPickerRoute);

declare global {
  interface HTMLElementTagNameMap {
    "mc-room-deck-picker-route": McRoomDeckPickerRoute;
  }
}
