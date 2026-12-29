import { html, type PropertyDeclarations, type TemplateResult } from "lit";
import "../mc-media-setup-page/mc-media-setup-page.js";
import { artLanguageNow } from "../../../art/art-source.js";
import type { CardLanguage } from "../../../art/card-language.js";
import { ControlGlyphs } from "../../../dom/control-glyphs.js";
import { focusStopsOf } from "../../../dom/element-stops.js";
import { padInputTracked } from "../../../platform/input-device.js";
import { settleElements } from "../../../dom/element-settle.js";
import { McRoutePage } from "../../../router/route-page.js";
import { appRouter } from "../../../router/app-router.js";
import { followStopFocus } from "../../../router/visit-stop-focus.js";
import { SCENES } from "../../../scenes/keys.js";
import { mediaSetupVisits } from "../../../scenes/media-setup.js";
import type { SceneVisit } from "../../../scenes/scene-visit.js";
import type { FocusStop } from "../../../services/focus/focus-service.js";
import { viewportBox } from "../../../services/focus/focus-hooks.js";
import { FocusStopsController, type StopsOf } from "../../../services/focus/focus-stops.js";
import { padHeldByTopRowPopup, pageInputOwnedElsewhere } from "../../../services/input-owner.js";
import { PAGE_LIVE_EVENT, pageHeld } from "../../../services/overlay-layer.js";
import { hostOfScene, visitScreenHost, type ScreenHost } from "../../../services/screen-host.js";
import { appSession } from "../../../session.js";
import { storedSettingsOverrides } from "../../../settings-store.js";
import { mediaDownload } from "../../../shared/stores/media-download.store.js";
import {
  endStaleMediaRestart,
  mediaSetupStillDue,
  noteMediaSetupShown,
  openingLanguage,
  readMediaSetup,
} from "../../../view/media-setup-model.js";
import { settingsAfterTableChoice, tableChoiceDue } from "../../../view/table-choice.js";
import { layoutChoicesOf } from "../../../view/table-view-model.js";
import { mediaSetupGlyphsOf, NO_MEDIA_GLYPHS } from "./media-setup-glyphs.js";
import { firstStopOf, mediaSetupFocusHandlers } from "./media-setup-route-focus.js";
import type { RouteVisit } from "../../../router/route-visit.js";
import type { McMediaSetupPage } from "../mc-media-setup-page/McMediaSetupPage.js";

/**
 * Applies a language to the app text and the card pictures, and keeps it as the player's own setting even when it is the
 * default now: else a later default (a download that makes the device's language available) would move it.
 */
function applyLanguage(lang: CardLanguage): void {
  appSession().chooseCardLanguage(lang);
}

const tableChoices = (lang: CardLanguage) => layoutChoicesOf(appSession().settings, undefined, lang);

function useTable(id: string): void {
  appSession().settings = settingsAfterTableChoice(appSession().settings, id);
}

/**
 * # Media setup (route)
 * The installed app's first-launch flow as a routed page (#1486): it draws `mc-media-setup-page` and leaves for Title when
 * the flow ends (the cards are in, Play now, or Not now). The page's controls are the page focus service's stops, so a
 * controller or the keyboard drives every step; the web has no media bridge and leaves for Title at once.
 *
 * @element mc-media-setup-route
 */
export class McMediaSetupRoute extends McRoutePage {
  static override properties: PropertyDeclarations = { ready: { state: true } };

  declare ready: boolean;

  /**
   * The stops last read off the page. The controller asks for them on every update of the route (a key or pad press
   * redraws the glyphs), and an empty answer there would take them away until the next step.
   */
  #stops: StopsOf | null = null;
  readonly #focus = new FocusStopsController(this, () => this.#stops);
  #host: ScreenHost | null = null;
  #page: McMediaSetupPage | null = null;
  #showWhy = false;
  #askTable = false;
  #lang: CardLanguage = "en";
  #step: string | null = null;
  #wiring = 0;
  #glyphs: ControlGlyphs | null = null;

  constructor() {
    super();
    this.ready = false;
  }

  protected override createRenderRoot(): HTMLElement {
    return this;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.dataset.scene = SCENES.mediaSetup;
    this.style.position = "absolute";
    this.style.inset = "0";
    this.style.display = "block";
    this.ready = false;
    this.#step = null;
    const visit = this.visit;
    visit.then(mediaSetupVisits.when(visit.signal), (screen) => this.#start(screen, visit));
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#wiring++;
    this.#stops = null;
    this.#focus.clear();
    this.#host = null;
    this.#page = null;
    this.#glyphs?.dispose();
    this.#glyphs = null;
  }

  #start(screen: SceneVisit<object>, visit: RouteVisit): void {
    if (!visit.alive || !this.isConnected || this.visit !== visit) return;
    const host = visitScreenHost(hostOfScene(screen.scene), visit);
    this.#host = host;
    // No bridge (a cold load of this address on the web): nothing to set up.
    if (!mediaDownload().available) {
      this.#leave();
      return;
    }
    // A rerun's record this launch did not start (the webview reloaded in it): the earlier record comes back, and the flow with it.
    endStaleMediaRestart();
    const record = readMediaSetup();
    // A reload or a restore on this address after the flow ended (or in a build that carries its media): nothing to set up.
    if (!mediaSetupStillDue(record)) {
      this.#leave();
      return;
    }
    noteMediaSetupShown();
    this.#showWhy = record.updating && !record.whySeen;
    // Decided once: a player who steps back to it still finds it.
    this.#askTable = tableChoiceDue();
    this.#lang = openingLanguage(
      artLanguageNow(),
      globalThis.navigator?.languages ?? [],
      storedSettingsOverrides().cardLanguage,
    );
    // The key and pad glyphs on the buttons (the way the other pages show them): drawn again when the input device changes.
    this.#glyphs = new ControlGlyphs(
      {
        now: () => performance.now(),
        nextFrame: (fn) => void requestAnimationFrame(() => fn()),
        cancelFrame: () => undefined,
        onEnd: (fn) => visit.add(fn),
        offEnd: () => undefined,
      },
      () => {
        if (visit.alive) this.requestUpdate();
      },
    );
    visit.listen(window, PAGE_LIVE_EVENT, () => this.#readStops());
    visit.listen(this, "mc-media-step", (event) => {
      const step = (event as CustomEvent<{ step: string }>).detail.step;
      const changed = step !== this.#step;
      this.#step = step;
      this.#readStops(changed);
    });
    followStopFocus(visit, this, (key) => void this.#focus.focus(key));
    this.ready = true;
  }

  #leave(): void {
    // The flow's end, or a bare address with no bridge: Title.
    this.#host?.leave(SCENES.title, {});
  }

  /** The page's controls as the focus route's stops, in the order they draw; a new step puts a controller's ring on the one it names (`firstStopOf`). */
  #readStops(firstOfStep = false): void {
    const page = this.#page;
    const host = this.#host;
    if (!page || !host) return;
    const turn = ++this.#wiring;
    const visit = this.visit;
    void settleElements(page, () => turn === this.#wiring && visit.alive && page.isConnected).then((settled) => {
      if (!settled || turn !== this.#wiring || !visit.alive) return;
      if (pageHeld(this)) return;
      const stops: FocusStop[] = [];
      for (const [key, stop] of focusStopsOf(page, viewportBox)) {
        const element = stop.element;
        if (!element) continue;
        stops.push({
          id: key,
          element,
          activate: () => stop.activate(),
          view: () => (typeof stop.view === "function" ? stop.view() : stop.view) ?? viewportBox(element),
        });
      }
      const order = stops.map((stop) => stop.id);
      const handlers = mediaSetupFocusHandlers(order, {
        step: () => this.#step,
        goBack: () => this.#page?.goBack() ?? false,
        blocked: () =>
          pageInputOwnedElsewhere({
            runningKeys: host.runningKeys(),
            screenKey: appRouter().current.scene,
            listHeld: false,
          }),
        padHeld: () => padHeldByTopRowPopup(host.runningKeys()),
      });
      this.#stops = { stops, handlers };
      this.#focus.set(stops, handlers);
      const first = firstStopOf(stops);
      // Only for a controller: on touch or mouse a ring on a control nobody pressed is noise (Quin, 2026-12-17).
      if (firstOfStep && first !== undefined && padInputTracked()) void this.#focus.focus(first);
    });
  }

  protected override render(): TemplateResult {
    if (!this.ready) return html``;
    const glyphs = this.#glyphs;
    const shown = glyphs ? mediaSetupGlyphsOf(glyphs) : NO_MEDIA_GLYPHS;
    glyphs?.settled();
    return html`<mc-media-setup-page
      .store=${mediaDownload()}
      .lang=${this.#lang}
      .showWhy=${this.#showWhy}
      .askTable=${this.#askTable}
      .tableChoices=${tableChoices}
      .useTable=${useTable}
      .reducedMotion=${appSession().settings.reducedMotion}
      .setLanguage=${applyLanguage}
      .confirmGlyph=${shown.confirm}
      .confirmQuietGlyph=${shown.confirmQuiet}
      .backGlyph=${shown.back}
      .onExit=${() => this.#leave()}
    ></mc-media-setup-page>`;
  }

  protected override updated(): void {
    this.#page = this.querySelector<McMediaSetupPage>("mc-media-setup-page");
  }
}
