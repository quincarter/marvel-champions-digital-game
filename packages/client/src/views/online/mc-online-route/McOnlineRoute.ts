import { SignalWatcher } from "@lit-labs/signals";
import { html, nothing, type PropertyDeclarations, type TemplateResult } from "lit";
import "../mc-online-page/mc-online-page.js";
import type { McOnlinePage } from "../mc-online-page/McOnlinePage.js";
import type { OnlineEventDetail } from "../../../components/online/shared/online-events.types.js";
import { ControlGlyphs } from "../../../dom/control-glyphs.js";
import { settleElements } from "../../../dom/element-settle.js";
import { bindStopFocus } from "../../../dom/element-stops.js";
import { t } from "../../../i18n/translate.js";
import { allowLan, watchLanRooms } from "../../../platform/lan.js";
import { canFindLan } from "../../../platform/lan-support.js";
import { watchListedRooms } from "../../../platform/live-servers.js";
import type { LiveRoomsPoll } from "../../../platform/live-rooms.js";
import type { LiveHidden } from "../../../platform/live-hidden.js";
import { liveRowKey, liveActionFor, type LiveListEntry } from "../../../view/online-model.js";
import { currentLiveHidden } from "../../../scenes/online/online-hidden.js";
import { loadQuickPicks } from "../../../platform/quick-match-picks.js";
import { thisRoomBuild } from "../../../platform/room-build.js";
import { McRoutePage } from "../../../router/route-page.js";
import type { RouteVisit } from "../../../router/route-visit.js";
import { SCENES } from "../../../scenes/keys.js";
import { whenOnlineVisit, type OnlineVisit } from "../../../scenes/online.js";
import { OnlineFlow } from "../../../scenes/online/online-flow.js";
import { showClosedNotice } from "../../../scenes/online/online-closed-notice.js";
import { askSyncForSeat } from "../../../scenes/online/online-seat-sync.js";
import { onSyncApplied } from "../../../sync/sync-events.js";
import { buildOnlineModel } from "../../../scenes/online/online-page-model.js";
import { installFocusHooks } from "../../../services/focus/focus-hooks.js";
import { FocusStopsController } from "../../../services/focus/focus-stops.js";
import type { FocusHandlers } from "../../../services/focus/focus-service.js";
import { PAGE_LIVE_EVENT, pageHeld } from "../../../services/overlay-layer.js";
import { hostOfScene, visitScreenHost, type ScreenHost } from "../../../services/screen-host.js";
import { OnlineStore } from "../../../shared/stores/online.store.js";
import { PageFade } from "../../../ui/page-fade.js";
import { focusAfterHide, onlineFocusHandlers, onlineStopsOf, type OnlineStops } from "./online-route-focus.js";

/** The key a public room's row has (`live:<code>:<action>`, with the server when both are listed). */
const rowKeyOfEntry = (entry: LiveListEntry): string =>
  liveRowKey({ target: entry.code, action: liveActionFor(entry), server: entry.server });

const sameHidden = (a: LiveHidden, b: LiveHidden): boolean =>
  a.serverHost === b.serverHost &&
  a.rooms.size === b.rooms.size &&
  [...a.rooms].every((room) => b.rooms.has(room)) &&
  a.hosts.size === b.hosts.size &&
  [...a.hosts.keys()].every((id) => b.hosts.has(id));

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
export class McOnlineRoute extends SignalWatcher(McRoutePage) {
  static override properties: PropertyDeclarations = { size: { state: true }, ready: { state: true } };

  declare size: { width: number; height: number };
  declare ready: boolean;

  readonly #focus = new FocusStopsController(this, () => ({
    stops: this.#stops?.stops ?? [],
    handlers: this.#handlers,
  }));
  #host: ScreenHost | null = null;
  #store: OnlineStore | null = null;
  #flow: OnlineFlow | null = null;
  #glyphs: ControlGlyphs | null = null;
  #fade: PageFade | null = null;
  #stops: OnlineStops | null = null;
  #handlers: FocusHandlers = {};
  #wiring = 0;
  /** After the next draw: a stop to focus (a row's "⋯" chip), or `first`: the first item of that row's menu. */
  #menuFocus: string | { readonly first: string } | null = null;
  #hidFrom: { readonly focused: string | null; readonly before: readonly string[] } | null = null;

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
    // Each connect is a new visit: nothing shows until its own screen starts.
    this.ready = false;
    this.#fade = new PageFade(this);
    const visit = this.visit;
    // A page that went before the scene came up stops waiting (the signal); the owned continuation drops a hand-off that
    // lands after the page left (or restarted) in the same tick.
    visit.then(whenOnlineVisit(visit.signal), (screen) => this.#start(screen, visit));
  }

  override disconnectedCallback(): void {
    // Ends this visit: the flow stops, and its timers, listeners, poll and awaits with it.
    super.disconnectedCallback();
    this.#wiring++;
    this.#glyphs?.dispose();
    this.#host = null;
    this.#store = null;
    this.#flow = null;
    this.#fade?.destroy();
    this.#fade = null;
  }

  #start(screen: OnlineVisit, visit: RouteVisit): void {
    // Nothing is allocated (a store, a flow, the "Live now" poll, a ResizeObserver) for a visit that is already over.
    if (!visit.alive || !this.isConnected || this.visit !== visit) return;
    const { scene, data } = screen;
    // Everything this visit starts answers to it: a room answer or a press after the player left touches nothing.
    const host = visitScreenHost(hostOfScene(scene), visit);
    this.#host = host;
    const alive = (): boolean => host.alive();
    const store = new OnlineStore();
    this.#store = store;
    store.message = data.invalidLink ? t("online.codeInvalid") : null;
    let poll: LiveRoomsPoll | null = null;
    let lanPoll: LiveRoomsPoll | null = null;
    const flow = new OnlineFlow({
      host,
      store,
      visit,
      serverChanged: () => listenLive(),
      lanLook: () => void lookForLan(true),
      restoreCode: (text) => this.#page()?.codeField?.restoreValue(text),
    });
    this.#flow = flow;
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
    // The public "Live now" rooms: live over a socket while the screen is up (the poll is the fallback), reopened
    // when the tab comes back.
    const listenLive = (): void => {
      poll?.stop();
      // Another room server, or both, has other rooms: the old list goes at once, and the new one comes over its own socket.
      store.live = [];
      store.pings = [];
      store.locked = false;
      const source = watchListedRooms(
        (rooms) => {
          if (!alive() || poll !== source) return;
          // A hidden room still in the list stays hidden: its stamp is renewed while it is up.
          const hidden = currentLiveHidden(rooms);
          const hiddenChanged = !sameHidden(hidden, store.liveHidden);
          store.liveHidden = hidden;
          if (JSON.stringify(rooms) === JSON.stringify(store.live)) {
            if (hiddenChanged) store.changed();
            return;
          }
          store.live = rooms;
          // An open row menu closes when its room leaves the list.
          if (store.liveMenu !== null && !rooms.some((room) => rowKeyOfEntry(room) === store.liveMenu))
            store.liveMenu = null;
          store.changed();
        },
        (pings) => {
          if (!alive() || poll !== source) return;
          store.pings = pings;
          store.changed();
        },
        (locked) => {
          if (!alive() || poll !== source || locked === store.locked) return;
          store.locked = locked;
          store.changed();
        },
      );
      poll = source;
    };
    listenLive();
    // LAN games (#956): where this device can look, the network is asked while the page is up. Where the system must
    // ask the player first, the list offers to look instead (`store.lanAsk`); never two watches at once.
    let lanAsking = false;
    const lookForLan = async (prompt: boolean): Promise<void> => {
      if (lanPoll || lanAsking || !canFindLan()) return;
      lanAsking = true;
      const allowed = await allowLan(prompt).catch(() => false);
      lanAsking = false;
      if (!alive() || lanPoll) return;
      if (!allowed) {
        if (!store.lanAsk) {
          store.lanAsk = true;
          store.changed();
        }
        return;
      }
      if (store.lanAsk) {
        store.lanAsk = false;
        store.changed();
      }
      const source = watchLanRooms(
        (rooms) => {
          if (!alive() || lanPoll !== source || JSON.stringify(rooms) === JSON.stringify(store.lan)) return;
          store.lan = rooms;
          store.changed();
        },
        (servers) => {
          if (!alive() || lanPoll !== source) return;
          store.homeServers = servers;
          store.changed();
        },
      );
      lanPoll = source;
    };
    void lookForLan(false);
    visit.add(() => lanPoll?.stop());
    visit.listen(document, "visibilitychange", () => {
      poll?.refresh();
      lanPoll?.refresh();
    });
    // The "seat in room ABC123" card follows device sync: a sync that brings the beacon in draws the page again, and opening
    // the page asks the sync service for a fresh look (nothing at all on a device without a sync identity).
    visit.add(
      onSyncApplied(() => {
        // A host or room hidden on another device (#1598) comes with sync.
        store.liveHidden = currentLiveHidden();
        store.changed();
      }),
    );
    store.liveHidden = currentLiveHidden();
    store.quick = loadQuickPicks();
    void askSyncForSeat();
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
      elsewhere: store.elsewhere !== null,
      live: store.live,
      pings: store.pings,
      locked: store.locked,
      lan: store.lan,
      homeServers: store.homeServers,
      lanAsk: store.lanAsk,
      filters: store.liveFilters,
      filtersOpen: store.liveFiltersOpen,
      hidden: store.liveHidden,
      menu: store.liveMenu,
      build: thisRoomBuild(),
      quickOpen: store.quickOpen,
      quick: store.quick,
      quickQuery: store.quickQuery,
    });
    return html`<mc-online-page
      style="position:absolute;inset:0"
      .model=${model}
      @mc-online=${(event: CustomEvent<OnlineEventDetail>) => {
        this.#noteHide(event.detail);
        flow.heard(event.detail);
      }}
    ></mc-online-page>`;
  }

  /**
   * Hide and Show take the pressed menu item away: remember where focus was and the stops then, to put it on a stop that
   * stays. Opening a menu sends focus to its first item; closing it (toggle, Report) back to the row's "⋯" chip.
   */
  #noteHide(detail: OnlineEventDetail): void {
    const store = this.#store;
    if (detail.type === "live-menu-toggle") {
      this.#menuFocus = store?.liveMenu === detail.row ? `${detail.row}:menu` : { first: detail.row };
      return;
    }
    if (detail.type !== "live-menu") return;
    if (detail.action === "report") {
      const row = store?.liveMenu;
      if (row) this.#menuFocus = `${row}:menu`;
      return;
    }
    this.#hidFrom = { focused: this.#focus.focused, before: this.#stops?.order ?? [] };
  }

  /** Escape or B on an open row menu: closes it through the store and puts focus back on its "⋯" chip. */
  #closeMenu(): boolean {
    const store = this.#store;
    const row = store?.liveMenu;
    if (!store || !row) return false;
    store.liveMenu = null;
    this.#menuFocus = `${row}:menu`;
    store.changed();
    return true;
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
      if (!settled || pageHeld(this)) return;
      this.#stops = onlineStopsOf(page);
      this.#handlers = onlineFocusHandlers(this.#stops.order, {
        host,
        back: () => flow.back(),
        closeMenu: () => {
          return this.#closeMenu();
        },
        scroller: () => page.scroller,
      });
      this.#focus.set(this.#stops.stops, this.#handlers);
      const hid = this.#hidFrom;
      const menu = this.#menuFocus;
      if (menu) {
        this.#menuFocus = null;
        const stop =
          typeof menu === "string" ? menu : this.#stops.order.find((id) => id.startsWith(`${menu.first}:menu:`));
        if (stop && this.#stops.order.includes(stop)) void this.#focus.focus(stop);
      }
      if (hid) {
        this.#hidFrom = null;
        this.#focus.focus(focusAfterHide(hid.focused, hid.before, this.#stops.order));
      }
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
