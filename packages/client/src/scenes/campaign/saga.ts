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
import { fadeScreenIn, requestScreenAsync } from "../../ui/transitions.js";
import { campaignService } from "../../session.js";
import { campaignSagaRows, type SagaVolumeRow } from "../../view/campaign-saga-model.js";
import { altsOf } from "../../view/campaign-saga-copy.js";
import { rememberSagaVolumesView } from "../../platform/saga-view.js";
import { campaignStartTarget } from "./start-route.js";
import { SCENES } from "../keys.js";
import { refreshUnlocks, unlocks } from "../../progression/progression.js";
import { onLanguageChange } from "../../language-change.js";
import { gatePanels } from "../../dom/busy-gate.js";
import { t } from "../../i18n/translate.js";
import { BriefingHints } from "./briefing/hints.js";
import { pressAlt, pressCta } from "./saga/actions.js";
import { ctaOfRow } from "./saga/models.js";
import { settleRead } from "./saga/loader.js";
import { sagaPageModelOf, stackedViewOf, type SagaState } from "./saga/page-model.js";
import { CampaignHost } from "./shared/campaign-host.js";
import { archiveRun } from "./saga/archive.js";
import { archiveRunOf } from "./shared/archive-run.js";
import type { CampaignSagaData } from "./routes.js";

/** A hero's name from the pool, else its id. A run's custom hero is named from its own summary (`campaign-saga-model`). */
const identityNameOf = (id: string): string => {
  const card = campaignCardsById().get(id);
  return card ? cardDisplayName(card) : id;
};

/** The order the focus walks the page's stops: Back, the big button, the two smaller ones, the switch, then the volumes. */
const ORDER = ["back", "cta", "alt-0", "alt-1", "volumes-view", "retry"];

export class CampaignSagaScene extends Phaser.Scene {
  #hints: BriefingHints | null = null;
  readonly #state: SagaState = {
    rows: [],
    featured: 1,
    confirmAbandon: false,
    volumesChosen: null,
    error: null,
    loadFailed: false,
    refreshing: false,
  };
  /** An archive is in flight: nothing on the page takes a press until it fails (it keeps its hold until the next screen commits). */
  #abandoning = false;
  /** Bumped when a reconciliation barrier begins and when it ends. */
  #epoch = 0;
  readonly #host: CampaignHost<"mc-saga-page"> = new CampaignHost(this, {
    tag: "mc-saga-page",
    ready: () => (this.#state.rows.length > 0 || this.#state.loadFailed) && this.#hints !== null,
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
      primary: () => (this.#host.stops.has("cta") ? "cta" : this.#host.stops.has("retry") ? "retry" : null),
      blocked: () => this.scene.isActive(SCENES.unlockConfirm) || this.#abandoning,
      onCancel: () => this.#go(SCENES.title, {}),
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
    this.#state.refreshing = false;
    this.#state.rows = [];
    this.#state.confirmAbandon = false;
    this.#state.volumesChosen = null;
    this.#state.error = null;
    this.#state.loadFailed = false;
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
    return this.#host.alive ? this.#host.element.scrollerFor(this.#host.focusedElement()) : null;
  }

  /**
   * Asks for another screen through the host: input and draws stop while the request is out, and only an accepted one ends the visit.
   * A refused one gives the screen back.
   */
  readonly #go = (key: string, data: object): Promise<boolean> =>
    this.#host.navigate(() => requestScreenAsync(this, key, data));

  /** What the page said (a tap, or the focus route's click on a stop). */
  #heard(detail: SagaEvent): void {
    // Nothing takes a press while a run is archived: a second tap on Start over must not run it twice.
    if (this.#abandoning) return;
    const row = this.#featuredRow();
    switch (detail.type) {
      case "back":
        return void this.#go(SCENES.title, {});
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
              (key, data) => void this.#go(key, data),
              () => void this.#load(true),
            );
        }
        return;
      case "alt": {
        const alt = row ? altsOf(row, this.#state.confirmAbandon)[detail.index] : undefined;
        if (row && alt?.enabled)
          pressAlt(
            row,
            alt,
            (key, data) => void this.#go(key, data),
            (target) => this.#startOver(target),
          );
        return;
      }
      case "retry":
        return void this.#load(true);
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

  /** Reads the saved runs and the unlocks into the rows (the words and all). */
  async #fetchRows(): Promise<readonly SagaVolumeRow[]> {
    const [summaries] = await Promise.all([campaignService().storage.list(), refreshUnlocks().catch(() => false)]);
    const unlocked = unlocks();
    return campaignSagaRows(summaries, {
      customVolumes: customSagaVolumes(loadedPacks(), summaries),
      identityNameOf,
      waveLockOf: (campaignId) => unlocked.campaignLock(campaignId),
      openedByHandOf: (campaignId) => unlocked.campaignManual(campaignId),
    });
  }

  /**
   * Reads the shelf under the host's visit-scoped load: of overlapping reads (a pack change, a language switch, an unlock) only the
   * newest of an open visit answers, so an older, slower one never overwrites newer state.
   */
  async #load(force: boolean, reconciling = false): Promise<void> {
    // The reconciliation read has its own key, so no ordinary refresh can supersede it (and its stale answer release the page early).
    const epoch = this.#epoch;
    const outcome = await this.#host.load(reconciling ? "reconcile" : "rows", () => this.#fetchRows());
    // A read that started before a barrier began or ended (the archive) may carry the archived run: it is not taken in.
    const fresh = epoch === this.#epoch;
    if (settleRead(this.#state, outcome, { force, reconciling, failedLine: t("saga.loadFailed"), fresh }))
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
    const target = campaignStartTarget(row.volume.campaignId);
    // This visit's scope: what the archive does to the screen is checked against it when it finishes, and after a leave and reopen
    // its navigate, load and draw do nothing.
    const scope = this.#host.scope();
    const alive = (): boolean => !scope.signal.aborted;
    void archiveRun({
      abandon: () => archiveRunOf(campaignService(), runId),
      navigate: () => scope.navigate(() => requestScreenAsync(this, target.key, target.data)),
      alive,
      reconcile: async () => {
        if (!alive()) return;
        // The run is archived for good: until the shelf has been read again and agrees, its buttons stay off and the page held.
        this.#epoch++;
        this.#state.refreshing = true;
        scope.draw();
        await this.#load(true, true);
        if (!alive()) return;
        this.#epoch++;
        this.#state.refreshing = false;
        this.#release(page);
        scope.draw();
      },
      failed: () => {
        this.#release(page);
        this.#state.error = t("saga.abandonFailed");
        scope.draw();
      },
    });
  }

  /** Gives the page back (the run's buttons are drawn from the model, which says whether they are on). */
  #release(page: HTMLElement): void {
    this.#abandoning = false;
    gatePanels([page], false);
  }
}
