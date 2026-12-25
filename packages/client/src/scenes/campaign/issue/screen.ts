/**
 * The Issue screen of one visit (C07b): the load (latest wins; a failure shows an error with Try again and Back), the
 * page's `mc-issue` presses, the focus rules and the navigation. The routed page (`mc-campaign-issue-route`) draws what
 * `paint` sets; the scene is only its identity.
 */
import { campaignCardsById } from "../../../content/campaign-pool.js";
import { storyFor } from "../../../campaign/story.js";
import { ISSUE_EVENT, type IssueEvent } from "../../../components/issue/issue.types.js";
import { t } from "../../../i18n/translate.js";
import { campaignService } from "../../../session.js";
import { requestScreenAsync } from "../../../ui/transitions.js";
import { campaignIssueModel, type CampaignIssueModel } from "../../../view/campaign-issue-model.js";
import "../../../views/issue/mc-issue-page/mc-issue-page.js";
import { SCENES } from "../../keys.js";
import type { CampaignIssueData } from "../routes.js";
import type { CampaignRouteStart, CampaignScreenView } from "../shared/campaign-screen-host.js";
import { LOADING, type StatusState } from "../status/status-state.js";
import { issuePageModelOf } from "./page-model.js";

const cardName = (id: string): string => campaignCardsById().get(id)?.name ?? id;

export function startIssueScreen(
  start: CampaignRouteStart<"mc-issue-page", CampaignIssueData>,
): CampaignScreenView<"mc-issue-page"> {
  const { scene, data, host, hints } = start;
  let model: CampaignIssueModel | null = null;
  let campaignId = "";
  let status: StatusState | null = LOADING;

  const back = (): void => {
    void host.navigate(() => requestScreenAsync(scene, SCENES.campaignRun, { runId: data.runId, place: data.nodeId }));
  };
  const openNode = (nodeId: string): void => {
    void host.navigate(() => requestScreenAsync(scene, SCENES.campaignIssue, { runId: data.runId, nodeId }));
  };
  const scrollBy = (top: number): void => {
    if (host.alive) host.element.scroller?.scrollBy({ top });
  };

  const load = async (): Promise<void> => {
    const fail = (message: string, retry: boolean): void => {
      model = null;
      status = { kind: "error", message, retry };
      host.draw();
    };
    // Visit-scoped and latest-wins: a retry makes an older load do nothing, and the visit ending ends them all.
    const outcome = await host.load("issue", async () => {
      const service = campaignService();
      const record = await service.load(data.runId);
      if (!record) return { failure: t("issue.notFound") } as const;
      const id = record.campaignId as string;
      const found = campaignIssueModel(record, service.definitionFor(record), storyFor(id), data.nodeId, cardName);
      return found ? ({ campaignId: id, model: found } as const) : ({ failure: t("issue.notPlayed") } as const);
    });
    if (outcome.status === "stale") return;
    // A storage or engine failure shows the error with Try again: the screen never sticks on Loading.
    if (outcome.status === "error") return fail(t("issue.failed"), true);
    if ("failure" in outcome.value) return fail(outcome.value.failure, false);
    campaignId = outcome.value.campaignId;
    model = outcome.value.model;
    status = null;
    host.draw();
  };

  const heard = (detail: IssueEvent): void => {
    switch (detail.type) {
      case "back":
        return back();
      case "retry":
        status = LOADING;
        host.draw();
        return void load();
      case "prev":
        return model?.prevNodeId ? openNode(model.prevNodeId) : undefined;
      case "next":
        return model?.nextFinishedNodeId ? openNode(model.nextFinishedNodeId) : undefined;
      case "reread": {
        const nodeId = model?.nodeId;
        if (nodeId === undefined) return;
        return void host.navigate(() =>
          requestScreenAsync(scene, SCENES.campaignOpener, {
            runId: data.runId,
            nodeId,
            returnTo: { key: SCENES.campaignIssue, data: { runId: data.runId, nodeId } },
          }),
        );
      }
    }
  };

  host.element.addEventListener(ISSUE_EVENT, (event) => heard(event.detail));
  void load();

  return {
    paint: (page, leases, frame) => {
      page.model = issuePageModelOf({
        frame,
        leases,
        campaignId,
        status,
        model,
        glyphs: { back: hints.glyph("back"), reread: hints.glyph("confirm") },
      });
    },
    focus: () => ({
      onCancel: back,
      // LB / RB: the previous and next finished issue. Start and A with nothing focused: reread this one.
      onTab: (direction) => host.stops.get(direction < 0 ? "prev" : "next")?.activate(),
      primary: () => (host.stops.has("reread") ? "reread" : host.stops.has("retry") ? "retry" : "status-back"),
      onScroll: (_dx, dy) => scrollBy(dy),
      onPage: (direction) => scrollBy(direction * 400),
    }),
  };
}
