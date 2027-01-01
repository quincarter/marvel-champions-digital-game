/**
 * The Rewind screen of one visit (C09): the load (latest wins; a missing run or a failure shows a message with Back to
 * the saga and Try again, never a blank screen), the page's `mc-rewind` presses, the focus rules and the navigation.
 * Everything shown is read from the fold that already happened (`Aftermath`'s loss branch folds before routing here);
 * this screen writes nothing to the run. The routed page (`mc-campaign-rewind-route`) draws what `paint` sets; the scene
 * is only its identity.
 */
import { campaignVillainArt } from "../../../campaign/box-art.js";
import { REWIND_EVENT, type RewindEvent } from "../../../components/rewind/rewind.types.js";
import type { CampaignRecord } from "../../../engine/campaign-storage.js";
import { pictureReady } from "../../../dom/picture-ready.js";
import { t } from "../../../i18n/translate.js";
import { appSession, campaignService } from "../../../session.js";
import { requestScreenAsync } from "../../../ui/transitions.js";
import type { RewindView } from "../../../view/campaign-rewind-model.js";
import "../../../views/rewind/mc-rewind-page/mc-rewind-page.js";
import { SCENES } from "../../keys.js";
import type { CampaignRewindData } from "../routes.js";
import { prefersLessMotion } from "../../../components/campaign/shared/entrance.controller.js";
import type { CampaignRouteStart, CampaignScreenView } from "../shared/campaign-screen-host.js";
import { LOADING, type StatusState } from "../status/status-state.js";
import { printedPagePicture, rewindPageModelOf } from "./page-model.js";
import { againWay, editDecksWay, rewoundView, type WayOn } from "./ways-on.js";

/** The losses whose tear has played, so coming back here (from the decks, or by Back) does not play one again. */
const torn = new Set<string>();

export function startRewindScreen(
  start: CampaignRouteStart<"mc-rewind-page", CampaignRewindData>,
): CampaignScreenView<"mc-rewind-page"> {
  const { scene, data, host, hints } = start;
  let record: CampaignRecord | null = null;
  let view: RewindView | null = null;
  let status: StatusState | null = LOADING;
  let tearing = false;

  const saga = (): void => {
    void host.navigate(() => requestScreenAsync(scene, SCENES.campaignSaga));
  };

  const go = (way: WayOn | null): void => {
    if (way) void host.navigate(() => requestScreenAsync(scene, way.key, way.data));
  };

  /** A plain rewind deals a fresh shuffle; `replaySeed` replays the lost attempt's own deal instead. */
  const rewind = (replaySeed?: number): void => {
    if (record) go(againWay(record.id, replaySeed));
  };

  const editDecks = (): void => {
    if (record) go(editDecksWay(record, data));
  };

  const scrollBy = (top: number): void => {
    if (host.alive) host.element.scroller?.scrollBy({ top });
  };

  const load = async (): Promise<void> => {
    const fail = (message: string, retry: boolean): void => {
      status = { kind: "error", message, retry };
      host.draw();
    };
    // Visit-scoped and latest-wins (`CampaignScreenHost.load`).
    const outcome = await host.load("rewind", async () => {
      const service = campaignService();
      const found = await service.load(data.runId);
      if (!found) return null;
      const rewound = rewoundView(service, found, data.nodeId);
      const loss = `${found.id}:${found.history.length}`;
      const fresh = data.fresh === true && !torn.has(loss);
      const campaignId = found.campaignId as string;
      const pictures = [campaignVillainArt(campaignId, data.nodeId), printedPagePicture(campaignId, data.nodeId)];
      if (fresh) torn.add(loss);
      // The villain and the page torn: without both there is no tear.
      const tears =
        fresh &&
        !prefersLessMotion(appSession().settings.reducedMotion) &&
        (await Promise.all(pictures.map((picture) => pictureReady(host.leases.image(picture).src)))).every(Boolean);
      return { record: found, view: rewound, tears };
    });
    if (outcome.status === "stale") return;
    if (outcome.status === "error") return fail(t("rewind.failed"), true);
    if (!outcome.value) return fail(t("rewind.notFound"), false);
    appSession().music?.playInterlude(outcome.value.record.campaignId as string);
    record = outcome.value.record;
    view = outcome.value.view;
    tearing = outcome.value.tears;
    status = null;
    host.draw();
  };

  const heard = (detail: RewindEvent): void => {
    switch (detail.type) {
      case "rewind":
        return rewind();
      case "same-hands":
        return rewind(view?.replaySeed ?? undefined);
      case "edit-decks":
        return editDecks();
      case "saga":
      case "back":
        return saga();
      case "retry":
        status = LOADING;
        host.draw();
        return void load();
    }
  };

  host.element.addEventListener(REWIND_EVENT, (event) => heard(event.detail));
  void load();

  return {
    paint: (page, leases, frame) => {
      page.model = rewindPageModelOf({
        frame,
        leases,
        nodeId: data.nodeId,
        record,
        view,
        status,
        tearing,
        reducedMotion: appSession().settings.reducedMotion,
        glyphs: { primary: hints.glyph("confirm") },
      });
    },
    renderedEvent: "mc-rewind-rendered",
    focus: () => ({
      // A press on the tear only ends it, as a pointer's does.
      blocked: () => host.element.covered,
      // B shelves the run (back to the saga, nothing lost); Start and A with nothing focused rewind.
      onCancel: saga,
      onScroll: (_dx, dy) => scrollBy(dy),
      onPage: (direction) => scrollBy(direction * 400),
      primary: () =>
        host.stops.has("rewind")
          ? "rewind"
          : host.stops.has("saga")
            ? "saga"
            : host.stops.has("retry")
              ? "retry"
              : null,
    }),
  };
}
