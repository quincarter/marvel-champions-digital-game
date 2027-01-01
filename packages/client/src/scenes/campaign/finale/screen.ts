/**
 * The Finale screen of one visit (C11): the load (latest wins; a missing run or a failure shows a message with Back to
 * the saga and Try again), the page's `mc-finale` presses, the focus rules and the navigation. It writes nothing to the
 * run. The routed page (`mc-finale-route`) draws what `paint` sets; the scene is only its identity.
 */
import { storyFor } from "../../../campaign/story.js";
import { FINALE_EVENT, type FinaleEvent } from "../../../components/finale/finale.types.js";
import type { CampaignRecord } from "../../../engine/campaign-storage.js";
import { t } from "../../../i18n/translate.js";
import { appSession, campaignService } from "../../../session.js";
import { requestScreenAsync } from "../../../ui/transitions.js";
import { finaleSpreadCropFor, finaleViewOf, type FinaleView } from "../../../view/campaign-finale-model.js";
import "../../../views/finale/mc-finale-page/mc-finale-page.js";
import { SCENES } from "../../keys.js";
import type { CampaignFinaleData, CampaignUnlocksData } from "../routes.js";
import type { CampaignRouteStart, CampaignScreenView } from "../shared/campaign-screen-host.js";
import { campaignStartTarget } from "../start-route.js";
import { LOADING, type StatusState } from "../status/status-state.js";
import { runMomentOf } from "../moment-model.js";
import { finalePageModelOf } from "./page-model.js";
import { refreshUnlocks, runProgress, unlocks } from "../../../progression/progression.js";
import type { RunProgress } from "../../../progression/run-progress.js";
import { campaignOpensWaves, winsUnlock } from "../../../view/unlock-splash-model.js";

export function startFinaleScreen(
  start: CampaignRouteStart<"mc-finale-page", CampaignFinaleData>,
): CampaignScreenView<"mc-finale-page"> {
  const { scene, data, host, hints } = start;
  let record: CampaignRecord | null = null;
  let view: FinaleView | null = null;
  let lastNodeId = "";
  let status: StatusState | null = LOADING;
  /** The big button plays the unlock splash (#1524): this box's win opened something, and not everything is open. */
  let splash = false;
  /** The run panel's measure (#1525): its games' time, and what it added to progress, once the worker has worked it out. */
  let runAdded: RunProgress | null = null;

  const saga = (): void => {
    void host.navigate(() => requestScreenAsync(scene, SCENES.campaignSaga));
  };
  const scrollBy = (top: number): void => {
    if (host.alive) host.element.scroller?.scrollBy({ top });
  };

  const load = async (): Promise<void> => {
    const fail = (message: string, retry: boolean): void => {
      status = { kind: "error", message, retry };
      host.draw();
    };
    // Visit-scoped and latest-wins (`host.load`).
    const outcome = await host.load("finale", async () => {
      const service = campaignService();
      // The splash's button reads the progress this win just wrote.
      const [found] = await Promise.all([service.load(data.runId), refreshUnlocks().catch(() => false)]);
      if (!found) return null;
      const definition = service.definitionFor(found);
      const stats = storyFor(found.campaignId as string)?.finale.stats;
      return {
        record: found,
        lastNodeId: definition.graph.nodes.at(-1)?.id ?? "",
        view: stats ? finaleViewOf(definition, found, stats) : finaleViewOf(definition, found),
      };
    });
    if (outcome.status === "stale") return;
    if (outcome.status === "error") return fail(t("finale.failed"), true);
    if (!outcome.value) return fail(t("finale.notFound"), false);
    appSession().music?.playFinale(outcome.value.record.campaignId as string);
    record = outcome.value.record;
    lastNodeId = outcome.value.lastNodeId;
    view = outcome.value.view;
    const won = unlocks();
    splash =
      campaignOpensWaves(record.campaignId as string) &&
      winsUnlock(won) &&
      won.progress.wonCampaignIds.includes(record.campaignId as string);
    status = null;
    host.draw();
    void measureRun(record);
  };

  /** Fills the run panel (#1525) after the page is up: the run's own facts show at once, its achievements once measured. */
  const measureRun = async (found: CampaignRecord): Promise<void> => {
    const gameIds = found.history.flatMap((entry) => (entry.gameId ? [entry.gameId] : []));
    // One read of the saves, in `runProgress`: the worker works out the time at the table with the rest.
    const outcome = await host.load("finale-run", () =>
      runProgress({ id: found.id, gameIds, finishedAt: found.history.at(-1)?.at }).catch(() => null),
    );
    if (outcome.status !== "ok" || record !== found) return;
    runAdded = outcome.value;
    host.draw();
  };

  const closed = (): boolean => record !== null && unlocks().campaignClosed(record.campaignId as string);

  const expert = (): void => {
    if (!record) return;
    const target = campaignStartTarget(record.campaignId as string, true);
    void host.navigate(() => requestScreenAsync(scene, target.key, target.data));
  };

  const onPrimary = (): void => {
    if (!record || !view) return;
    if (splash) {
      const data: CampaignUnlocksData = {
        campaignId: record.campaignId as string,
        // The Expert bonus only where progress paid it (an adjusted Expert run earns none).
        expertRun: view.alreadyExpert && unlocks().progress.wonExpertCampaignIds.includes(record.campaignId as string),
        expertAlreadyOpen: view.alreadyExpert,
      };
      void host.navigate(() => requestScreenAsync(scene, SCENES.campaignUnlocks, data));
      return;
    }
    if (view.alreadyExpert || closed()) return saga();
    expert();
  };

  /** The plain grid's own "restart the run at The Run screen"; a page-based box rereads through the comic reader from issue #1. */
  const reread = (): void => {
    const found = record;
    if (!found) return;
    const paged = finaleSpreadCropFor(storyFor(found.campaignId as string)) !== null;
    if (!paged) {
      void host.navigate(() => requestScreenAsync(scene, SCENES.campaignRun, { runId: found.id }));
      return;
    }
    const firstNodeId = campaignService().definitionFor(found).graph.nodes[0]?.id;
    if (!firstNodeId) return;
    void host.navigate(() =>
      requestScreenAsync(scene, SCENES.campaignOpener, {
        runId: found.id,
        nodeId: firstNodeId,
        returnTo: { key: SCENES.campaignFinale, data: { runId: found.id } },
      }),
    );
  };

  /** A lettered finale page: the comic reader, back here once done. */
  const readFinalePage = (): void => {
    const found = record;
    if (!found) return;
    void host.navigate(() =>
      requestScreenAsync(scene, SCENES.campaignOpener, {
        runId: found.id,
        finale: true,
        returnTo: { key: SCENES.campaignFinale, data: { runId: found.id } },
      }),
    );
  };

  const heard = (detail: FinaleEvent): void => {
    switch (detail.type) {
      case "primary":
        return onPrimary();
      case "expert":
        return expert();
      case "reread":
        return reread();
      case "page":
        return readFinalePage();
      case "back":
        return saga();
      case "retry":
        status = LOADING;
        host.draw();
        return void load();
    }
  };

  host.element.addEventListener(FINALE_EVENT, (event) => heard(event.detail));
  void load();

  return {
    paint: (page, leases, frame) => {
      page.model = finalePageModelOf({
        frame,
        leases,
        record,
        view,
        lastNodeId,
        status,
        glyphs: { primary: hints.glyph("confirm") },
        splash,
        closed: closed(),
        runProgress: runAdded,
        moment: record && !status ? runMomentOf(record, lastNodeId, leases) : null,
      });
    },
    focus: () => ({
      // B goes back to the saga; Start and A with nothing focused take the big button (Expert campaign / Back to the saga).
      onCancel: saga,
      onScroll: (_dx, dy) => scrollBy(dy),
      onPage: (direction) => scrollBy(direction * 400),
      primary: () => (host.stops.has("primary") ? "primary" : host.stops.has("retry") ? "retry" : "status-back"),
    }),
  };
}
