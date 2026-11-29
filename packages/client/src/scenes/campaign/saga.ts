/**
 * C00b — The Saga: the campaign shelf. One featured volume (art, status, its own CTA) plus an "ALL VOLUMES" grid of tiles
 * (desktop and a sideways tablet) or, stacked under it, tiles or a list (phone and an upright tablet) of all the boxes in
 * release order (`SAGA_VOLUMES`).
 *
 * The whole screen is one page element over the canvas (`views/saga/mc-saga-page`, mounted with `dom/element-region.ts`): it
 * composes the Saga's elements (`components/saga/`), takes one typed model and raises one typed event, `mc-saga`
 * (`components/saga/saga.types.ts`). This scene is the thin owner: the focus route, the key and pad glyphs, loading, the two
 * smaller buttons' navigation and Start over's second tap.
 *
 * All data — status, unlock, pips, roster names — comes from `view/campaign-saga-model.ts` and its words from
 * `view/campaign-saga-copy.ts`; nothing here computes legality or unlock itself.
 */
import Phaser from "phaser";
import "@mc/ui";
import "../../views/saga/mc-saga-page/mc-saga-page.js";
import type { McSagaPage } from "../../views/saga/mc-saga-page/mc-saga-page.js";
import { SAGA_EVENT, type SagaEvent } from "../../components/saga/saga.types.js";
import { customSagaVolumes } from "../../campaign/pack-campaigns.js";
import { loadedPacks } from "../../packs/pack-registry.js";
import { rebuildOnPackChange } from "../../ui/pack-redraw.js";
import { campaignCardsById } from "../../content/campaign-pool.js";
import { cardDisplayName } from "../../view/hero-names.js";
import { surface } from "../../tokens.js";
import { campaignFrame } from "../../ui/campaign-chrome.js";
import { cssOf } from "../../ui/theme.js";
import { fadeScreenIn, goToScreen } from "../../ui/transitions.js";
import { campaignService } from "../../session.js";
import { campaignSagaRows, defaultFeaturedVolume, type SagaVolumeRow } from "../../view/campaign-saga-model.js";
import { altsOf } from "../../view/campaign-saga-copy.js";
import { rememberSagaVolumesView } from "../../platform/saga-view.js";
import { FocusRoute, type FocusStop } from "../focus-route.js";
import { goToCampaignStart } from "./start-route.js";
import { SCENES } from "../keys.js";
import { refreshUnlocks, unlocks } from "../../progression/progression.js";
import { onArtChange, onLanguageChange } from "../../language-change.js";
import { domFocusRing } from "../../dom/dom-ring.js";
import { gatePanels } from "../../dom/busy-gate.js";
import { mountElement, type MountedElement } from "../../dom/element-region.js";
import { settleElements } from "../../dom/element-settle.js";
import { bindStopFocus, focusStopsOf } from "../../dom/element-stops.js";
import { PictureLeases } from "../../dom/picture-leases.js";
import { BriefingHints } from "./briefing/hints.js";
import { pressAlt, pressCta } from "./saga/actions.js";
import { ctaOfRow } from "./saga/models.js";
import { sagaPageModelOf, stackedViewOf, type SagaState } from "./saga/page-model.js";
import type { CampaignSagaData } from "./routes.js";

/** A hero's name from the pool, else its id. A run's custom hero is named from its own summary (`campaign-saga-model`). */
const identityNameOf = (id: string): string => {
  const card = campaignCardsById().get(id);
  return card ? cardDisplayName(card) : id;
};

/** The order the focus walks the page's stops: Back, the big button, the two smaller ones, the switch, then the volumes. */
const ORDER = ["back", "cta", "alt-0", "alt-1", "volumes-view"];

export class CampaignSagaScene extends Phaser.Scene {
  #route: FocusRoute | null = null;
  #hints: BriefingHints | null = null;
  #page: MountedElement<McSagaPage> | null = null;
  #unbind: (() => void) | null = null;
  #leases = new PictureLeases();
  #stops = new Map<string, FocusStop>();
  readonly #state: SagaState = { rows: [], featured: 1, confirmAbandon: false, volumesChosen: null };
  #alive = false;
  #abandoning = false;
  /** Bumped on every compose: a page that finished rendering for an older one does not hand the route its stops. */
  #version = 0;

  constructor() {
    super(SCENES.campaignSaga);
  }

  create(_data: CampaignSagaData): void {
    this.cameras.main.setBackgroundColor(cssOf(surface.paper.hex));
    this.#alive = true;
    this.#abandoning = false;
    this.#leases = new PictureLeases();
    this.#state.rows = [];
    this.#state.confirmAbandon = false;
    this.#state.volumesChosen = null;
    this.#stops = new Map();
    this.scale.on("resize", this.#compose, this);
    this.#hints = new BriefingHints(this, () => this.#compose());
    this.#route = new FocusRoute(this, {
      ring: domFocusRing,
      // Start and A with nothing focused: the featured volume's one big button.
      primary: () => (this.#stops.has("cta") ? "cta" : null),
      blocked: () => this.scene.isActive(SCENES.unlockConfirm) || this.#abandoning,
      onCancel: () => goToScreen(this, SCENES.title),
      // LB / RB: the list or the grid, where the screen offers both.
      onTab: () => this.#stops.get("volumes-view")?.activate(),
      onPage: (direction) =>
        this.#scroller()?.scrollBy({ top: direction * (this.#scroller()?.clientHeight ?? 0) * 0.9 }),
      onScroll: (_dx, dy) => this.#scroller()?.scrollBy({ top: dy }),
      onHomeEnd: (edge) => {
        const scroller = this.#scroller();
        if (scroller) scroller.scrollTop = edge === "home" ? 0 : scroller.scrollHeight;
      },
    });
    // A cover that resolves later (its pack has loaded) draws the screen again; so does a language switch (#390), after it reads the rows' words again.
    const offArt = onArtChange(() => {
      if (this.sys.isActive()) this.#compose();
    });
    const offLanguage = onLanguageChange(() => {
      if (this.sys.isActive()) void this.#load(true);
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.#alive = false;
      this.scale.off("resize", this.#compose, this);
      offArt();
      offLanguage();
      this.#unbind?.();
      this.#unbind = null;
      this.#hints?.dispose();
      this.#hints = null;
      this.#leases.dispose();
      this.#page = null;
      this.#route = null;
    });
    this.#mount();
    void this.#load(false);
    // Installed packs load a moment after boot, and again after an install or removal in the Mod Store.
    rebuildOnPackChange(this, () => void this.#load(false));
    fadeScreenIn(this);
  }

  #scroller(): HTMLElement | null {
    return this.#page?.element.scroller ?? null;
  }

  /** Mounts the page and wires what it says. */
  #mount(): void {
    const { width, height } = this.scale.gameSize;
    const mounted = mountElement(this, "mc-saga-page", { x: 0, y: 0, width, height });
    this.#page = mounted;
    const { element } = mounted;
    // A pack picture blob URL went stale before its lazy image loaded: the leases read it again, once (mc-image-error).
    this.#leases.watch(element);
    element.addEventListener(SAGA_EVENT, (event) => this.#heard(event.detail));
    // A native button took focus (a screen reader, Tab): the route follows. A pointer press is the screen's own tap.
    let pressing = false;
    element.addEventListener(
      "pointerdown",
      () => {
        pressing = true;
        setTimeout(() => (pressing = false), 0);
      },
      true,
    );
    this.#unbind = bindStopFocus(element, (key) => {
      if (!pressing) this.#route?.focusKey(key);
    });
  }

  /** What the page said (a tap, or the focus route's click on a stop). */
  #heard(detail: SagaEvent): void {
    // Nothing takes a press while a run is archived: a second tap on Start over must not run it twice.
    if (this.#abandoning) return;
    const row = this.#featuredRow();
    switch (detail.type) {
      case "back":
        return goToScreen(this, SCENES.title);
      case "volume":
        return this.#feature(detail.number);
      case "cta":
        if (row) {
          const cta = ctaOfRow(row);
          if (cta.enabled) pressCta(this, row, cta, () => void this.#load(true));
        }
        return;
      case "alt": {
        const alt = row ? altsOf(row, this.#state.confirmAbandon)[detail.index] : undefined;
        if (row && alt?.enabled) pressAlt(this, row, alt, (target) => this.#startOver(target));
        return;
      }
      case "toggle-view": {
        const frame = campaignFrame(this);
        const next = stackedViewOf(this.#state, frame.phone) === "grid" ? "list" : "grid";
        this.#state.volumesChosen = next;
        rememberSagaVolumesView(next);
        this.#compose();
        const scroller = this.#scroller();
        if (scroller) scroller.scrollTop = 0;
        return;
      }
    }
  }

  #featuredRow(): SagaVolumeRow | undefined {
    return this.#state.rows.find((row) => row.volume.number === this.#state.featured) ?? this.#state.rows[0];
  }

  async #load(force: boolean): Promise<void> {
    const [summaries] = await Promise.all([campaignService().storage.list(), refreshUnlocks().catch(() => false)]);
    if (!this.sys.isActive()) return;
    const unlocked = unlocks();
    const rows = campaignSagaRows(summaries, {
      customVolumes: customSagaVolumes(loadedPacks(), summaries),
      identityNameOf,
      waveLockOf: (campaignId) => unlocked.campaignLock(campaignId),
      openedByHandOf: (campaignId) => unlocked.campaignManual(campaignId),
    });
    // A second load (installed packs arriving a moment after boot, or a pack change) that finds the shelf as it is
    // draws nothing: rebuilding the whole screen under a player's finger dropped the tap it was in the middle of. When
    // something did change, the volume the player picked stays picked.
    const built = this.#state.rows.length > 0;
    if (!force && built && JSON.stringify(rows) === JSON.stringify(this.#state.rows)) return;
    const keepFeatured = built && rows.some((row) => row.volume.number === this.#state.featured);
    this.#state.rows = rows;
    if (!keepFeatured) this.#state.featured = defaultFeaturedVolume(this.#state.rows);
    this.#compose();
  }

  #feature(number: number): void {
    if (this.#state.featured === number) return;
    this.#state.featured = number;
    this.#state.confirmAbandon = false;
    this.#compose();
  }

  /** Builds the page model from the state and hands it to the page; then reads its stops once it has rendered. */
  #compose(): void {
    const page = this.#page;
    if (!this.#alive || !page || !this.#hints || this.#state.rows.length === 0) return;
    const version = ++this.#version;
    this.#leases.begin();
    const model = sagaPageModelOf({
      scene: this,
      state: this.#state,
      leases: this.#leases,
      glyphs: { back: this.#hints.glyph("back"), cta: this.#hints.glyph("open") },
    });
    if (!model) return;
    const { width, height } = campaignFrame(this);
    page.region.setRect({ x: 0, y: 0, width, height });
    page.element.model = model;
    void settleElements(page.element).then(() => {
      this.#leases.end();
      if (this.#alive && version === this.#version) this.#syncStops();
    });
  }

  /** Hands the route the page's stops, in the order the focus walks them. */
  #syncStops(): void {
    const page = this.#page;
    if (!page) return;
    const all = focusStopsOf(page.element, (target) => page.region.rectOf(target));
    const keys = [...all.keys()];
    const order = [...ORDER.filter((key) => all.has(key)), ...keys.filter((key) => !ORDER.includes(key))];
    this.#stops = new Map(order.map((key) => [key, all.get(key)!]));
    this.#route?.set(order, this.#stops);
  }

  /** Start over asks twice; the second archives the run and opens a new roster. */
  #startOver(row: SagaVolumeRow): void {
    if (!this.#state.confirmAbandon) {
      this.#state.confirmAbandon = true;
      this.#compose();
      return;
    }
    this.#state.confirmAbandon = false;
    const runId = row.runId;
    if (!runId) return;
    // Nothing on the page takes a press while the run is archived: a second tap on Start over must not run it twice.
    this.#abandoning = true;
    gatePanels([this.#page?.element], true);
    void campaignService()
      .abandon(runId)
      .then(() => {
        if (this.sys.isActive()) goToCampaignStart(this, row.volume.campaignId);
      })
      .finally(() => {
        this.#abandoning = false;
        if (this.sys.isActive()) gatePanels([this.#page?.element], false);
      });
  }
}
