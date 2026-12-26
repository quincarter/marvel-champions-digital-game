/**
 * The Run screen of one visit (C07): the load (latest wins; a missing run or a failure shows a message with Try again and Back), the sealed
 * pages' bakes, the page's `mc-run` presses, the focus rules and the navigation. The routed page (`mc-run-route`) draws what `paint` sets;
 * the scene is only its identity. Nothing here computes campaign state.
 */
import type { CardId } from "@mc/content";
import { campaignCardsById } from "../../../content/campaign-pool.js";
import { campaignMapOf } from "../../../campaign/maps/index.js";
import { storyFor } from "../../../campaign/story.js";
import { RUN_EVENT, type RunEvent } from "../../../components/run/run.types.js";
import { pixelatedCrop, pixelatedCropNow } from "../../../dom/pixelated-crop.js";
import { t } from "../../../i18n/translate.js";
import { appSession, campaignService } from "../../../session.js";
import { requestScreenAsync } from "../../../ui/transitions.js";
import { campaignMapModelOf } from "../../../view/campaign-map-model.js";
import { campaignRunModel, type CampaignRunModel } from "../../../view/campaign-run-model.js";
import "../../../views/run/mc-run-page/mc-run-page.js";
import { SCENES } from "../../keys.js";
import type { CampaignRunData } from "../routes.js";
import type { CampaignRouteStart, CampaignScreenView } from "../shared/campaign-screen-host.js";
import { marketOpenOf } from "../shared/market-open.js";
import { marketTargetOf } from "../story-route.js";
import type { CampaignRecord } from "../../../engine/campaign-storage.js";
import { LOADING, type StatusState } from "../status/status-state.js";
import { routeUnfoldedGame } from "../unfolded-game-route.js";
import { loadRun } from "./load.js";
import type { RunMapInput } from "./map-page-model.js";
import { runPageModelOf } from "./page-model.js";

const cardName = (id: string): string => campaignCardsById().get(id)?.name ?? id;

/** The page's main button, whichever of these is up. */
const PRIMARY = ["market", "briefing", "finale", "crew", "retry"];

export function startRunScreen(
  start: CampaignRouteStart<"mc-run-page", CampaignRunData>,
): CampaignScreenView<"mc-run-page"> {
  const { scene, data, host, screen, hints } = start;
  host.own(() => screen.stopOwn(SCENES.inspect));
  let model: CampaignRunModel | null = null;
  let map: Pick<RunMapInput, "model" | "chart" | "seats"> | null = null;
  /** The place on the map the player chose; null for where the crew is. */
  let selected: string | null = data.place ?? null;
  let campaignId = "";
  let run: CampaignRecord | null = null;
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
  /** Down the page, or along a map that runs sideways, where a push either way counts. */
  const scrollBy = (dx: number, dy: number): void => {
    const scroller = host.alive ? host.element.scrollerFor(host.focusedElement()) : null;
    if (!scroller) return;
    // The longer way: a sideways scrollbar alone leaves a few pixels to scroll down.
    const sideways = scroller.scrollWidth - scroller.clientWidth > scroller.scrollHeight - scroller.clientHeight;
    scroller.scrollBy(sideways ? { left: Math.abs(dx) > Math.abs(dy) ? dx : dy } : { top: dy });
  };

  /** The sealed page as a few big pixels, if it is baked; else null, with the bake asked for and the page drawn again once it is ready. */
  const pixels = (src: string, crop: { x: number; y: number; w: number; h: number }, cells: number): string | null => {
    const pixelate = { crop, cells };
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
      map = null;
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
    const { record } = outcome.value;
    run = record;
    const chart = campaignMapOf(outcome.value.campaignId);
    const market = chart ? await host.load("market", () => marketOpenOf(record)) : null;
    if (market?.status === "stale") return;
    appSession().music?.playInterlude(outcome.value.campaignId);
    campaignId = outcome.value.campaignId;
    model = outcome.value.model;
    if (chart) {
      // A preview that failed is said as such on the map; the Briefing still asks the Market's questions.
      const marketOpen = market?.status === "ok" ? market.value : null;
      map = {
        model: campaignMapModelOf(chart, model, record, service.definitionFor(record), marketOpen),
        chart,
        seats: record.seats,
      };
    }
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
          returnTo: { key: SCENES.campaignRun, data: { runId: data.runId, place: detail.nodeId } },
        });
      case "place": {
        // "Back to the crew" goes with the plate it was on: a keyboard or pad player's focus follows to the place.
        const hadFocus = host.route.focused === "crew";
        selected = detail.placeId;
        host.draw();
        if (hadFocus) void host.after(() => host.route.focusKey(`place:${detail.placeId}`));
        return;
      }
      case "inspect":
        return screen.launch(SCENES.inspect, {
          card: { cardId: detail.cardId as CardId, face: { kind: "front" } },
        });
      case "market": {
        const to = marketTargetOf(run, { runId: data.runId, answers: [] });
        return go(to.key, to.data);
      }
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
        map: map && {
          ...map,
          selected,
          returning: data.place !== undefined,
          reducedMotion: appSession().settings.reducedMotion,
        },
        status,
        glyphs: { back: hints.glyph("back"), cta: hints.glyph("confirm") },
        pixels,
      });
    },
    focus: () => ({
      onCancel: back,
      blocked: () => screen.isActive(SCENES.inspect),
      // Start and A with nothing focused: the page's one main button (the Market, Briefing, Read issue, Finale).
      primary: () => PRIMARY.find((key) => host.stops.has(key)) ?? "status-back",
      // The phone's issue list scrolls under the right stick and Page Up / Down.
      onScroll: scrollBy,
      onPage: (direction) => scrollBy(0, direction * 400),
    }),
  };
}
