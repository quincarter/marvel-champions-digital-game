/**
 * C00b — The Saga: the campaign shelf. One featured volume (art, status, its own CTA) plus an "ALL VOLUMES" grid of tiles
 * (desktop and a sideways tablet) or, stacked under it, tiles or a list (phone and an upright tablet) of all the boxes in
 * release order (`SAGA_VOLUMES`).
 *
 * The whole screen is one page element over the canvas (`views/saga/mc-saga-page`): it composes the Saga's elements
 * (`components/saga/`), takes one typed model and raises one typed event, `mc-saga` (`components/saga/saga.types.ts`). This scene is
 * the thin owner: the shared campaign host (`shared/campaign-host.ts`: mount, render turns, art leases, focus route, visit
 * lifetime), loading, the two smaller buttons' navigation and Start over's second tap and its archive.
 *
 * All data — status, unlock, pips, roster names — comes from `view/campaign-saga-model.ts` and its words from
 * `view/campaign-saga-copy.ts`; nothing here computes legality or unlock itself.
 */
import Phaser from "phaser";
import "@mc/ui";
import "../../views/saga/mc-saga-page/mc-saga-page.js";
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
import { goToCampaignStart } from "./start-route.js";
import { SCENES } from "../keys.js";
import { refreshUnlocks, unlocks } from "../../progression/progression.js";
import { onLanguageChange } from "../../language-change.js";
import { gatePanels } from "../../dom/busy-gate.js";
import { t } from "../../i18n/translate.js";
import { BriefingHints } from "./briefing/hints.js";
import { pressAlt, pressCta } from "./saga/actions.js";
import { ctaOfRow } from "./saga/models.js";
import { sagaPageModelOf, stackedViewOf, type SagaState } from "./saga/page-model.js";
import { CampaignHost } from "./shared/campaign-host.js";
import { guarded } from "./visit-guard.js";
import type { CampaignSagaData } from "./routes.js";

/** A hero's name from the pool, else its id. A run's custom hero is named from its own summary (`campaign-saga-model`). */
const identityNameOf = (id: string): string => {
  const card = campaignCardsById().get(id);
  return card ? cardDisplayName(card) : id;
};

/** The order the focus walks the page's stops: Back, the big button, the two smaller ones, the switch, then the volumes. */
const ORDER = ["back", "cta", "alt-0", "alt-1", "volumes-view"];

export class CampaignSagaScene extends Phaser.Scene {
  #hints: BriefingHints | null = null;
  readonly #state: SagaState = { rows: [], featured: 1, confirmAbandon: false, volumesChosen: null, error: null };
  /** An archive is in flight: nothing on the page takes a press until it fails (it keeps its hold until the next screen commits). */
  #abandoning = false;
  readonly #host: CampaignHost<"mc-saga-page"> = new CampaignHost(this, {
    tag: "mc-saga-page",
    ready: () => this.#state.rows.length > 0 && this.#hints !== null,
    paint: (page, leases) => {
      const model = sagaPageModelOf({
        scene: this,
        state: this.#state,
        leases,
        glyphs: { back: this.#hints!.glyph("back"), cta: this.#hints!.glyph("open") },
      });
      if (model) page.model = model;
    },
    arrange: (keys) => [...ORDER.filter((key) => keys.includes(key)), ...keys.filter((key) => !ORDER.includes(key))],
    route: () => ({
      // Start and A with nothing focused: the featured volume's one big button.
      primary: () => (this.#host.stops.has("cta") ? "cta" : null),
      blocked: () => this.scene.isActive(SCENES.unlockConfirm) || this.#abandoning,
      onCancel: () => this.#leaveTo(() => goToScreen(this, SCENES.title)),
      // LB / RB: the list or the grid, where the screen offers both.
      onTab: () => this.#host.stops.get("volumes-view")?.activate(),
      onPage: (direction) =>
        this.#scroller()?.scrollBy({ top: direction * (this.#scroller()?.clientHeight ?? 0) * 0.9 }),
      onScroll: (_dx, dy) => this.#scroller()?.scrollBy({ top: dy }),
      onHomeEnd: (edge) => {
        const scroller = this.#scroller();
        if (scroller) scroller.scrollTop = edge === "home" ? 0 : scroller.scrollHeight;
      },
    }),
  });

  constructor() {
    super(SCENES.campaignSaga);
  }

  create(_data: CampaignSagaData): void {
    this.cameras.main.setBackgroundColor(cssOf(surface.paper.hex));
    const host = this.#host;
    this.#abandoning = false;
    this.#state.rows = [];
    this.#state.confirmAbandon = false;
    this.#state.volumesChosen = null;
    this.#state.error = null;
    host.open();
    this.#hints = new BriefingHints(this, () => host.draw());
    host.own(() => {
      this.#hints?.dispose();
      this.#hints = null;
    });
    host.element.addEventListener(SAGA_EVENT, (event) => this.#heard(event.detail));
    // A language switch (#390) reads the rows' words again.
    host.own(onLanguageChange(() => void this.#load(true)));
    void this.#load(false);
    // Installed packs load a moment after boot, and again after an install or removal in the Mod Store.
    rebuildOnPackChange(this, () => void this.#load(false));
    fadeScreenIn(this);
  }

  #scroller(): HTMLElement | null {
    return this.#host.alive ? this.#host.element.scroller : null;
  }

  /** Hands over to another screen: the visit's lifetime ends first, so nothing in flight touches this one afterwards. */
  #leaveTo(go: () => void): void {
    this.#host.leave();
    go();
  }

  /** What the page said (a tap, or the focus route's click on a stop). */
  #heard(detail: SagaEvent): void {
    // Nothing takes a press while a run is archived: a second tap on Start over must not run it twice.
    if (this.#abandoning) return;
    const row = this.#featuredRow();
    switch (detail.type) {
      case "back":
        return this.#leaveTo(() => goToScreen(this, SCENES.title));
      case "volume":
        return this.#feature(detail.number);
      case "cta":
        if (row) {
          const cta = ctaOfRow(row);
          if (cta.enabled)
            pressCta(
              this,
              row,
              cta,
              () => this.#host.leave(),
              () => void this.#load(true),
            );
        }
        return;
      case "alt": {
        const alt = row ? altsOf(row, this.#state.confirmAbandon)[detail.index] : undefined;
        if (row && alt?.enabled)
          pressAlt(
            this,
            row,
            alt,
            () => this.#host.leave(),
            (target) => this.#startOver(target),
          );
        return;
      }
      case "toggle-view": {
        const frame = campaignFrame(this);
        const next = stackedViewOf(this.#state, frame.phone) === "grid" ? "list" : "grid";
        this.#state.volumesChosen = next;
        rememberSagaVolumesView(next);
        this.#host.draw();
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
    const signal = this.#host.signal;
    let summaries;
    try {
      [summaries] = await Promise.all([campaignService().storage.list(), refreshUnlocks().catch(() => false)]);
    } catch {
      return;
    }
    if (signal.aborted || !this.sys.isActive()) return;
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
    this.#host.draw();
  }

  #feature(number: number): void {
    if (this.#state.featured === number) return;
    this.#state.featured = number;
    this.#state.confirmAbandon = false;
    this.#state.error = null;
    this.#host.draw();
  }

  /**
   * Start over asks twice; the second archives the run and opens a new roster. The archive is this visit's: a leave or a reopen while
   * it is pending drops its answer. It keeps the page's hold until the next screen takes over, and a failure lifts it and says so (a
   * second tap on Start over tries again).
   */
  #startOver(row: SagaVolumeRow): void {
    if (!this.#state.confirmAbandon) {
      this.#state.confirmAbandon = true;
      this.#host.draw();
      return;
    }
    this.#state.confirmAbandon = false;
    const runId = row.runId;
    if (!runId) return;
    this.#state.error = null;
    this.#abandoning = true;
    const page = this.#host.element;
    gatePanels([page], true);
    void guarded(this.#host.signal, () => campaignService().abandon(runId), {
      onDone: () => {
        this.#host.leave();
        goToCampaignStart(this, row.volume.campaignId);
      },
      onError: () => {
        this.#abandoning = false;
        gatePanels([page], false);
        this.#state.error = t("saga.abandonFailed");
        this.#host.draw();
      },
    });
  }
}
