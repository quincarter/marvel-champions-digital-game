import { SignalWatcher } from "@lit-labs/signals";
import { html, nothing, type PropertyDeclarations, type TemplateResult } from "lit";
import "@mc/ui";
import "../mc-account-page/mc-account-page.js";
import type { McAccountPage } from "../mc-account-page/McAccountPage.js";
import type { AccountEventDetail } from "../../../components/account/shared/account-events.types.js";
import { ControlGlyphs } from "../../../dom/control-glyphs.js";
import { settleElements } from "../../../dom/element-settle.js";
import { onLanguageChange } from "../../../language-change.js";
import { McRoutePage } from "../../../router/route-page.js";
import type { RouteVisit } from "../../../router/route-visit.js";
import { followStopFocus } from "../../../router/visit-stop-focus.js";
import { accountVisits, type AccountSceneData } from "../../../scenes/account.js";
import { openedFrom } from "../../../scenes/account/kept-return.js";
import { AccountFlow } from "../../../scenes/account/flow.js";
import { readAccountSpace } from "../../../scenes/account/space-model.js";
import { SCENES } from "../../../scenes/keys.js";
import type { SceneVisit } from "../../../scenes/scene-visit.js";
import type { FocusHandlers } from "../../../services/focus/focus-service.js";
import { installFocusHooks, viewportBox } from "../../../services/focus/focus-hooks.js";
import { FocusStopsController } from "../../../services/focus/focus-stops.js";
import { PAGE_LIVE_EVENT, pageHeld } from "../../../services/overlay-layer.js";
import { hostOfScene, visitScreenHost } from "../../../services/screen-host.js";
import {
  accountController,
  AccountStore,
  notifyAccountChanged,
  setAccountController,
} from "../../../shared/stores/account.store.js";
import { PageFade } from "../../../ui/page-fade.js";
import { DrawWaiters } from "../../../view/draw-waiters.js";
import { accountFocusHandlers, accountStopsOf, type AccountStops } from "./account-route-focus.js";

/**
 * Builds the account service the first time the page opens (not at app start: a player who never opens Account never loads
 * it) and hands it to the store; the service's own changes redraw the page. A controller set earlier (a test, a dev build) stays.
 */
async function ensureAccountController(): Promise<void> {
  if (accountController()) return;
  const { accountService } = await import("../../../sync/account/account-wiring.js");
  const service = accountService();
  service.onChange(notifyAccountChanged);
  setAccountController(service);
}

/**
 * # Account route
 * The Account screen as a routed page: a signal watcher over `AccountStore` (and the controller the wiring code set,
 * `setAccountController`) that draws `mc-account-page` and hands every `mc-account` press to `AccountFlow`. Opened only
 * from Cloud sync's Account button; Back returns to the screen that opened it. The page focus service carries its
 * keyboard and controller behaviour (`account-route-focus.ts`). `scenes/account.ts` is only the scene identity.
 *
 * @element mc-account-route
 */
export class McAccountRoute extends SignalWatcher(McRoutePage) {
  static override properties: PropertyDeclarations = { size: { state: true }, ready: { state: true } };

  declare size: { width: number; height: number };
  declare ready: boolean;

  // No page drawn (a zero-size pass, or not started): no stops and no handlers are published.
  readonly #focus = new FocusStopsController(this, () =>
    this.#stops ? { stops: this.#stops.stops, handlers: this.#handlers } : null,
  );
  #store: AccountStore | null = null;
  #flow: AccountFlow | null = null;
  #glyphs: ControlGlyphs | null = null;
  #fade: PageFade | null = null;
  #draws = new DrawWaiters();
  #stops: AccountStops | null = null;
  #handlers: FocusHandlers = {};
  #wiring = 0;
  #questionWired = false;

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
    this.dataset.scene = SCENES.account;
    // Each connect is a new visit: nothing shows until its own screen starts.
    this.ready = false;
    this.#fade = new PageFade(this);
    this.#draws = new DrawWaiters();
    const visit = this.visit;
    visit.then(accountVisits.when(visit.signal), (screen) => this.#start(screen, visit));
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#dropStops();
    this.#draws.gone();
    this.#glyphs?.dispose();
    this.#glyphs = null;
    this.#flow = null;
    this.#store = null;
    this.#fade?.destroy();
    this.#fade = null;
  }

  #dropStops(): void {
    this.#wiring++;
    this.#stops = null;
    this.#handlers = {};
    this.#questionWired = false;
    this.#focus.clear();
  }

  #page(): McAccountPage | null {
    return this.querySelector<McAccountPage>("mc-account-page");
  }

  #start(screen: SceneVisit<AccountSceneData>, visit: RouteVisit): void {
    // Nothing is allocated for a visit that is already over (left, or restarted in the same tick).
    if (!visit.alive || !this.isConnected || this.visit !== visit) return;
    const { scene } = screen;
    const data = openedFrom(screen.data);
    const host = visitScreenHost(hostOfScene(scene), visit);
    const store = new AccountStore();
    this.#store = store;
    const changed = (): void => {
      if (visit.alive) store.changed();
    };
    const flow = new AccountFlow({
      host,
      store,
      ensureController: ensureAccountController,
      replaceWouldDelete: async (file) =>
        (await import("../../../save-data/replace-save-data.js")).replaceWouldDelete(file),
      replaceSaveData: async (file, shown) =>
        (await import("../../../save-data/replace-save-data.js")).replaceSaveData(file, shown),
      readSpace: readAccountSpace,
      move: {
        service: async () => (await import("../../../account-move/account-move-wiring.js")).accountMoveService(),
        nameOf: async (meta) => (await import("../../../sync/sync-wiring.js")).describeGameMeta(meta),
      },
      ...(data.from ? { from: data.from } : {}),
      ...(data.backData ? { backData: data.backData } : {}),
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
    visit.add(onLanguageChange(changed));
    // The cloud space line hides offline and is read again on reconnecting.
    visit.listen(window, "online", changed);
    visit.listen(window, "offline", changed);
    visit.listen(window, PAGE_LIVE_EVENT, () => this.requestUpdate());
    visit.listen(this, "mc-account", (event) => flow.heard((event as CustomEvent<AccountEventDetail>).detail));
    // A stop's native focus (a screen reader, Tab) moves the page's focus there too.
    followStopFocus(visit, this, (key) => void this.#focus.focus(key));
    this.ready = true;
    this.#fade?.in();
    // The words measured before the fonts were in: lay the bar out again once they are.
    if (typeof document !== "undefined" && document.fonts?.ready) visit.then(document.fonts.ready, changed);
    // The sign-in SDK and the devices load only now, when the player has opened the page (never at boot).
    flow.open();
  }

  #measure(): void {
    const { clientWidth: width, clientHeight: height } = this;
    if (width !== this.size.width || height !== this.size.height) this.size = { width, height };
  }

  protected override render(): TemplateResult | typeof nothing {
    const store = this.#store;
    const flow = this.#flow;
    const glyphs = this.#glyphs;
    if (!store || !flow || !glyphs || this.size.width === 0) return nothing;
    // Tracked: the page draws again when the store (or the controller's status signal) changed.
    void store.revision;
    glyphs.reset();
    const model = flow.build(this.size, glyphs);
    return html`<mc-account-page style="position:absolute;inset:0" .model=${model}></mc-account-page>`;
  }

  protected override updated(): void {
    const page = this.#page();
    if (!page) return this.#dropStops();
    const flow = this.#flow;
    if (!flow) return;
    this.#glyphs?.settled();
    flow.follow();
    const turn = ++this.#wiring;
    const visit = this.visit;
    void settleElements(page, () => turn === this.#wiring && visit.alive && page.isConnected).then((settled) => {
      // Under an overlay the page is inert and none of its controls is a stop: keep the stops it had until it is live again.
      if (!settled || turn !== this.#wiring || !visit.alive || pageHeld(this)) return;
      const confirming = flow.confirming;
      const stops = accountStopsOf(page, confirming);
      this.#stops = stops;
      this.#handlers = accountFocusHandlers(stops.order, { flow, scroller: () => page.scroller });
      this.#focus.set(stops.stops, this.#handlers);
      // The question's Cancel takes the focus as it opens (the safe answer first).
      if (confirming && !this.#questionWired) this.#focus.focus("cancel");
      this.#questionWired = confirming;
      // A step of "Your data" drew other controls: the focus goes to its first one, so a pad is never left nowhere.
      const landing = flow.takeLanding();
      if (landing) {
        const key = landing.focus.find((each) => stops.order.includes(each));
        if (key) this.#focus.focus(key);
        if (landing.reveal === "methods") page.revealMethods();
        else if (landing.reveal === "move") page.revealMove();
        else if (landing.reveal) page.revealResult();
      }
      this.#draws.drawn();
      if (__MC_TEST_HOOKS__)
        installFocusHooks(SCENES.account, {
          focused: () => this.#focus.focused,
          routes: () =>
            stops.order.flatMap((id) => {
              const stop = stops.stops.find((each) => each.id === id);
              return stop ? [{ key: id, rect: viewportBox(stop.element) }] : [];
            }),
          reveal: (key) => stops.stops.find((each) => each.id === key)?.element.scrollIntoView?.({ block: "nearest" }),
        });
    });
  }
}

if (!customElements.get("mc-account-route")) customElements.define("mc-account-route", McAccountRoute);

declare global {
  interface HTMLElementTagNameMap {
    "mc-account-route": McAccountRoute;
  }
}
