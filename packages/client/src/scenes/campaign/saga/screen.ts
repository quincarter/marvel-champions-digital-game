/**
 * The Saga screen of one visit (C00b): the load of the shelf, the page's `mc-saga` presses, the two smaller buttons'
 * navigation, Start over's second tap and its archive, and the focus rules. The routed page (`mc-saga-route`) draws what
 * `paint` sets; the scene is only its identity.
 *
 * All data (status, unlock, pips, roster names) comes from `view/campaign-saga-model.ts` and its words from
 * `view/campaign-saga-copy.ts`; nothing here computes legality or unlock itself.
 */
import { CUSTOM_VOLUME_BASE, customSagaVolumes } from "../../../campaign/pack-campaigns.js";
import { partialBoxVolumes } from "../../../campaign/partial-box-volumes.js";
import { cachedCatalog } from "../../../packs/catalog.js";
import { SAGA_EVENT, type SagaEvent } from "../../../components/saga/saga.types.js";
import { campaignCardsById } from "../../../content/campaign-pool.js";
import { gatePanels } from "../../../dom/busy-gate.js";
import { t } from "../../../i18n/translate.js";
import { onLanguageChange } from "../../../language-change.js";
import { loadedPacks, onLoadedPacksChange } from "../../../packs/pack-registry.js";
import { rememberSagaVolumesView } from "../../../platform/saga-view.js";
import { refreshUnlocks, unlocks } from "../../../progression/progression.js";
import { appSession, campaignService } from "../../../session.js";
import type { PlayedInRunSave } from "../../../engine/room-play.js";
import { requestScreenAsync } from "../../../ui/transitions.js";
import { altsOf } from "../../../view/campaign-saga-copy.js";
import { campaignCopyRows, type CampaignListRow } from "../../../view/campaign-list-model.js";
import { packRunDefinition } from "../../../campaign/pack-campaigns.js";
import { campaignDefinitionOf } from "@mc/cards";
import { campaignSagaRows, type SagaVolumeRow } from "../../../view/campaign-saga-model.js";
import { cardDisplayName } from "../../../view/hero-names.js";
import "../../../views/saga/mc-saga-page/mc-saga-page.js";
import { SCENES } from "../../keys.js";
import type { CampaignSagaData } from "../routes.js";
import type { CampaignRouteStart, CampaignScreenView } from "../shared/campaign-screen-host.js";
import { archiveRunOf } from "../shared/archive-run.js";
import { campaignStartTarget } from "../start-route.js";
import { pressAlt, pressCta, unlockVolume } from "./actions.js";
import { archiveRun } from "./archive.js";
import { settleRead } from "./loader.js";
import { ctaOfRow } from "./models.js";
import { sagaPageModelOf, stackedViewOf, type SagaState } from "./page-model.js";
import { unseenSplashFor, wonAtOf } from "./unlock-splash.js";
import type { CampaignSummary } from "../../../engine/campaign-storage.js";

/** A hero's name from the pool, else its id. A run's custom hero is named from its own summary (`campaign-saga-model`). */
const identityNameOf = (id: string): string => {
  const card = campaignCardsById().get(id);
  return card ? cardDisplayName(card) : id;
};

/** The order the focus walks the page's stops: Back, the big button, the two smaller ones, the switch, then the volumes. */
const ORDER = ["back", "cta", "alt-0", "alt-1", "volumes-view", "retry"];

export function startSagaScreen(
  start: CampaignRouteStart<"mc-saga-page", CampaignSagaData>,
): CampaignScreenView<"mc-saga-page"> {
  const { scene, host, hints, screen } = start;
  const state: SagaState = {
    rows: [],
    copies: [],
    confirmDelete: null,
    featured: 1,
    confirmAbandon: false,
    volumesChosen: null,
    error: null,
    loadFailed: false,
    refreshing: false,
  };
  /** An archive is in flight: nothing on the page takes a press until it fails (it keeps its hold until the next screen commits). */
  let abandoning = false;
  /** Bumped when a reconciliation barrier begins and when it ends. */
  let epoch = 0;

  const scroller = (): HTMLElement | null => (host.alive ? host.element.scrollerFor(host.focusedElement()) : null);

  /**
   * Asks for another screen through the host: input and draws stop while the request is out, and only an accepted one ends the visit.
   * A refused one gives the screen back.
   */
  const go = (key: string, data: object): Promise<boolean> => host.navigate(() => requestScreenAsync(scene, key, data));

  const featuredRow = (): SagaVolumeRow | undefined =>
    state.rows.find((row) => row.volume.number === state.featured) ?? state.rows[0];

  /** The shelf's last read of the runs and saves: when each box was first won, for the unlock splash's replay (#1524). */
  let lastSummaries: readonly CampaignSummary[] = [];
  let lastSaves: readonly PlayedInRunSave[] = [];
  /** The stored online copies each read of the storage found, by the rows it returned. */
  const copiesOfRead = new WeakMap<readonly SagaVolumeRow[], readonly CampaignListRow[]>();

  /** Reads the saved runs and the unlocks into the rows (the words and all). */
  const fetchRows = async (): Promise<readonly SagaVolumeRow[]> => {
    const [summaries] = await Promise.all([campaignService().storage.list(), refreshUnlocks().catch(() => false)]);
    lastSummaries = summaries;
    lastSaves = [];
    const unlocked = unlocks();
    const packs = loadedPacks();
    const custom = customSagaVolumes(packs, summaries);
    // Box sets the player has only part of, from the saved catalog: shown after the playable ones.
    const partial = partialBoxVolumes(
      cachedCatalog(),
      new Set(packs.map((pack) => pack.id)),
      CUSTOM_VOLUME_BASE + custom.length,
    ).map((volume) => ({ volume }));
    // The saves only matter for an online copy (it counts once this device played in the run).
    const saves = summaries.some((s) => s.online?.role === "copy")
      ? ((await appSession().store.listSaves()) as readonly PlayedInRunSave[])
      : [];
    lastSaves = saves;
    const rows = campaignSagaRows(summaries, {
      saves,
      customVolumes: [...custom, ...partial],
      identityNameOf,
      waveLockOf: (campaignId) => unlocked.campaignLock(campaignId),
      openedByHandOf: (campaignId) => unlocked.campaignManual(campaignId),
      closedOf: (campaignId) => unlocked.campaignClosed(campaignId),
    });
    copiesOfRead.set(
      rows,
      campaignCopyRows(summaries, (campaignId, summary) =>
        summary?.pack ? packRunDefinition(summary) : campaignDefinitionOf(campaignId),
      ),
    );
    return rows;
  };

  /**
   * Delete on a copy asks twice, like Start over: the first tap names the run, the second deletes it. The device keeps at most
   * 20 copies, so this is how a player makes room (`CampaignService.deleteCopy`).
   */
  const deleteCopy = async (runId: string): Promise<void> => {
    if (state.confirmDelete !== runId) {
      state.confirmDelete = runId;
      state.error = null;
      host.draw();
      return;
    }
    state.confirmDelete = null;
    let failed = false;
    try {
      await campaignService().deleteCopy(runId);
    } catch {
      failed = true;
    }
    // The shelf is read again either way (a read puts the page's line back to none), then the failure is said.
    await load(true);
    if (failed && host.alive) {
      state.error = t("online.copy.deleteFailed");
      host.draw();
    }
  };

  /**
   * Reads the shelf under the host's visit-scoped load: of overlapping reads (a pack change, a language switch, an unlock) only the
   * newest of an open visit answers, so an older, slower one never overwrites newer state.
   */
  const load = async (force: boolean, reconciling = false): Promise<void> => {
    // The reconciliation read has its own key, so no ordinary refresh can supersede it (and its stale answer release the page early).
    const startedAt = epoch;
    const outcome = await host.load(reconciling ? "reconcile" : "rows", () => fetchRows());
    // A read that started before a barrier began or ended (the archive) may carry the archived run: it is not taken in.
    const fresh = startedAt === epoch;
    const drew = settleRead(state, outcome, { force, reconciling, failedLine: t("saga.loadFailed"), fresh });
    // The copies come out of the same read of the storage, so they are as fresh as the rows they arrived with.
    const copies = outcome.status === "ok" ? copiesOfRead.get(outcome.value) : undefined;
    const copiesChanged = copies !== undefined && JSON.stringify(copies) !== JSON.stringify(state.copies);
    if (copies && copiesChanged) {
      state.copies = copies;
      if (state.confirmDelete && !copies.some((copy) => copy.id === state.confirmDelete)) state.confirmDelete = null;
    }
    if (drew || copiesChanged) host.draw();
  };

  const feature = (number: number): void => {
    if (state.featured === number) return;
    state.featured = number;
    state.confirmAbandon = false;
    state.error = null;
    host.draw();
  };

  /** Gives the page back (the run's buttons are drawn from the model, which says whether they are on). */
  const release = (page: HTMLElement): void => {
    abandoning = false;
    gatePanels([page], false);
  };

  /**
   * Start over asks twice; the second archives the run and opens a new roster. The archive is this visit's: a leave or a reopen while
   * it is pending drops its answer. It keeps the page's hold until the next screen takes over, and a failure lifts it and says so (a
   * second tap on Start over tries again).
   */
  const startOver = (row: SagaVolumeRow): void => {
    if (!state.confirmAbandon) {
      state.confirmAbandon = true;
      host.draw();
      return;
    }
    state.confirmAbandon = false;
    const runId = row.runId;
    if (!runId) return;
    // Switched off since the shelf was read (a sync): no new run may start, so this one is kept (#1833).
    if (unlocks().campaignClosed(row.volume.campaignId)) return void load(true);
    state.error = null;
    abandoning = true;
    const page = host.element;
    gatePanels([page], true);
    const target = campaignStartTarget(row.volume.campaignId);
    // This visit's scope: what the archive does to the screen is checked against it when it finishes, and after a leave and reopen
    // its navigate, load and draw do nothing.
    const scope = host.scope();
    const alive = (): boolean => !scope.signal.aborted;
    void archiveRun({
      abandon: () => archiveRunOf(campaignService(), runId),
      navigate: () => scope.navigate(() => requestScreenAsync(scene, target.key, target.data)),
      alive,
      reconcile: async () => {
        if (!alive()) return;
        // The run is archived for good: until the shelf has been read again and agrees, its buttons stay off and the page held.
        epoch++;
        state.refreshing = true;
        scope.draw();
        await load(true, true);
        if (!alive()) return;
        epoch++;
        state.refreshing = false;
        release(page);
        scope.draw();
      },
      failed: () => {
        release(page);
        state.error = t("saga.abandonFailed");
        scope.draw();
      },
    });
  };

  /** What the page said (a tap, or the focus route's click on a stop). */
  const heard = (detail: SagaEvent): void => {
    // Nothing takes a press while a run is archived: a second tap on Start over must not run it twice.
    if (abandoning) return;
    const row = featuredRow();
    // A Delete waits for its second tap only while nothing else is pressed.
    if (state.confirmDelete && !(detail.type === "delete-copy" && detail.runId === state.confirmDelete)) {
      state.confirmDelete = null;
      host.draw();
    }
    switch (detail.type) {
      case "copy":
        // The read-only Dossier of the stored copy (Back returns here).
        return void go(SCENES.campaignDossier, { runId: detail.runId, copy: true });
      case "delete-copy":
        return void deleteCopy(detail.runId);
      case "back":
        return void go(SCENES.title, {});
      case "volume":
        return feature(detail.number);
      case "cta":
        if (row) {
          const cta = ctaOfRow(row);
          if (cta.enabled)
            pressCta(
              screen,
              row,
              cta,
              (key, data) => void go(key, data),
              () => void load(true),
            );
        }
        return;
      case "alt": {
        const alt = row ? altsOf(row, state.confirmAbandon)[detail.index] : undefined;
        if (row && alt?.enabled)
          pressAlt(
            row,
            alt,
            (key, data) => void go(key, data),
            (target) => startOver(target),
            () => unlockVolume(screen, row, () => void load(true)),
          );
        return;
      }
      case "retry":
        return void load(true);
      case "toggle-view": {
        const next = stackedViewOf(state, host.frame.phone) === "grid" ? "list" : "grid";
        state.volumesChosen = next;
        rememberSagaVolumesView(next);
        host.draw();
        const list = scroller();
        if (list) list.scrollTop = 0;
        return;
      }
    }
  };

  host.element.addEventListener(SAGA_EVENT, (event) => heard(event.detail));
  // A language switch (#390) reads the rows' words again.
  host.own(onLanguageChange(() => void load(true)));
  // A box won without its Finale's "Show what I unlocked" plays its splash now (#1524), once the shelf has been read.
  void load(false).then(() => {
    if (!host.alive || state.loadFailed) return;
    const splash = unseenSplashFor(unlocks(), wonAtOf(lastSummaries, lastSaves));
    if (splash) void go(SCENES.campaignUnlocks, splash);
  });
  // Installed packs load a moment after boot, and again after an install or removal in the Mod Store.
  host.own(
    onLoadedPacksChange(() => {
      if (host.alive) void load(false);
    }),
  );

  return {
    ready: () => state.rows.length > 0 || state.loadFailed,
    paint: (page, leases, frame) => {
      const model = sagaPageModelOf({
        frame,
        state,
        leases,
        glyphs: { back: hints.glyph("back"), cta: hints.glyph("open") },
      });
      if (model) page.model = model;
    },
    arrange: (keys) => [...ORDER.filter((key) => keys.includes(key)), ...keys.filter((key) => !ORDER.includes(key))],
    focus: () => ({
      // Start and A with nothing focused: the featured volume's one big button.
      primary: () => (host.stops.has("cta") ? "cta" : host.stops.has("retry") ? "retry" : null),
      blocked: () => screen.isActive(SCENES.unlockConfirm) || abandoning,
      onCancel: () => void go(SCENES.title, {}),
      // LB / RB: the list or the grid, where the screen offers both.
      onTab: () => host.stops.get("volumes-view")?.activate(),
      onPage: (direction) => scroller()?.scrollBy({ top: direction * (scroller()?.clientHeight ?? 0) * 0.9 }),
      onScroll: (_dx, dy) => scroller()?.scrollBy({ top: dy }),
      onHomeEnd: (edge) => {
        const list = scroller();
        if (list) list.scrollTop = edge === "home" ? 0 : list.scrollHeight;
      },
    }),
  };
}
