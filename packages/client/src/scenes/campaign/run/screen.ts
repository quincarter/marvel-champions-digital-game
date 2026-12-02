/**
 * The Run screen of one visit (C07): the load (latest wins; a missing run or a failure shows a message with Try again and Back), the sealed
 * pages' bakes, the page's `mc-run` presses, the focus rules and the navigation. The routed page (`mc-run-route`) draws what `paint` sets;
 * the scene is only its identity. Nothing here computes campaign state.
 */
import { campaignCardsById } from "../../../content/campaign-pool.js";
import { storyFor } from "../../../campaign/story.js";
import { RUN_EVENT, type RunEvent } from "../../../components/run/run.types.js";
import { pixelatedCrop, pixelatedCropNow } from "../../../dom/pixelated-crop.js";
import { t } from "../../../i18n/translate.js";
import { appSession, campaignService } from "../../../session.js";
import { requestScreenAsync } from "../../../ui/transitions.js";
import { campaignRunModel, type CampaignRunModel } from "../../../view/campaign-run-model.js";
import "../../../views/run/mc-run-page/mc-run-page.js";
import { SCENES } from "../../keys.js";
import type { CampaignRunData } from "../routes.js";
import type { CampaignRouteStart, CampaignScreenView } from "../shared/campaign-screen-host.js";
import { LOADING, type StatusState } from "../status/status-state.js";
import { routeUnfoldedGame } from "../unfolded-game-route.js";
import { loadRun } from "./load.js";
import { runPageModelOf, SEALED_PIXEL_CELLS } from "./page-model.js";

const cardName = (id: string): string => campaignCardsById().get(id)?.name ?? id;

export function startRunScreen(
  start: CampaignRouteStart<"mc-run-page", CampaignRunData>,
): CampaignScreenView<"mc-run-page"> {
  const { scene, data, host, hints } = start;
  let model: CampaignRunModel | null = null;
  let campaignId = "";
  let status: StatusState | null = LOADING;

  const go = (key: string, to: object): void => {
    void host.navigate(() => requestScreenAsync(scene, key, to));
  };
  const back = (): void => {
    // The cover of *this* run: without `runId` it is a fresh volume's cover ("Sign the roster"). A run that never
    // loaded has no box to show a cover for, so it goes back to the shelf.
    if (!campaignId) go(SCENES.campaignSaga, {});
    else go(SCENES.campaignCover, { campaignId, runId: data.runId });
  };
  const scrollBy = (top: number): void => {
    if (host.alive) host.element.scroller?.scrollBy({ top });
  };

  /** The sealed page as a few big pixels, if it is baked; else null, with the bake asked for and the page drawn again once it is ready. */
  const pixels = (src: string, crop: { x: number; y: number; w: number; h: number }): string | null => {
    const pixelate = { crop, cells: SEALED_PIXEL_CELLS };
    const ready = pixelatedCropNow(src, pixelate);
    if (ready !== undefined) return ready;
    void pixelatedCrop(src, pixelate).then(() => {
      if (host.alive) host.draw();
    });
    return null;
  };

  const load = async (): Promise<void> => {
    const fail = (message: string, retry: boolean): void => {
      model = null;
      status = { kind: "error", message, retry };
      host.draw();
    };
    // Visit-scoped and latest-wins, through the visit's scope: once the visit is replaced the load is stale, the
    // unfolded game is never resumed and nothing navigates.
    const scope = host.scope();
    const service = campaignService();
    const outcome = await loadRun(scope, {
      runId: data.runId,
      load: (runId) => service.load(runId),
      resume: (record, guard) => routeUnfoldedGame(scene, record, guard),
      build: (record) => {
        const id = record.campaignId as string;
        return campaignRunModel(record, service.definitionFor(record), storyFor(id), cardName);
      },
      open: () => host.alive,
    });
    if (outcome.status === "stale") return;
    // A storage or engine failure shows the error with Try again: the screen never sticks on Loading.
    if (outcome.status === "error") return fail(t("run.failed"), true);
    if (outcome.value === null) return fail(t("run.notFound"), false);
    if (outcome.value === "routed") return;
    // A finished game was recovered but Aftermath refused the hand-over: an error with Try again (which asks the hand-over again for the same
    // game) and Back; the finished mission is never offered.
    if (outcome.value === "refused") return fail(t("run.finishedGame"), true);
    appSession().music?.playInterlude(outcome.value.campaignId);
    campaignId = outcome.value.campaignId;
    model = outcome.value.model;
    status = null;
    host.draw();
  };

  const heard = (detail: RunEvent): void => {
    switch (detail.type) {
      case "open":
        return go(SCENES.campaignIssue, { runId: data.runId, nodeId: detail.nodeId });
      case "read":
        // The READ ▸ chip on a page-based finished issue: straight into the comic reader, back to The Run once done.
        return go(SCENES.campaignOpener, {
          runId: data.runId,
          nodeId: detail.nodeId,
          returnTo: { key: SCENES.campaignRun, data: { runId: data.runId } },
        });
      case "briefing":
        return go(SCENES.campaignBriefing, { runId: data.runId });
      case "finale":
        return go(SCENES.campaignFinale, { runId: data.runId });
      case "back":
        return back();
      case "retry":
        status = LOADING;
        host.draw();
        return void load();
    }
  };

  host.element.addEventListener(RUN_EVENT, (event) => heard(event.detail));
  void load();

  return {
    paint: (page, leases, frame) => {
      page.model = runPageModelOf({
        frame,
        leases,
        campaignId,
        model,
        status,
        glyphs: { back: hints.glyph("back"), cta: hints.glyph("confirm") },
        pixels,
      });
    },
    focus: () => ({
      onCancel: back,
      // Start and A with nothing focused: the bar's one button (Briefing, Read issue, Finale).
      primary: () =>
        host.stops.has("briefing")
          ? "briefing"
          : host.stops.has("finale")
            ? "finale"
            : host.stops.has("retry")
              ? "retry"
              : "status-back",
      // The phone's issue list scrolls under the right stick and Page Up / Down.
      onScroll: (_dx, dy) => scrollBy(dy),
      onPage: (direction) => scrollBy(direction * 400),
    }),
  };
}
