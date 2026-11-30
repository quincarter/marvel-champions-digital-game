/**
 * C07b — Issue detail: one finished node's attempts and everything the winning attempt wrote to the log.
 *
 * Wide (Campaign - Desktop #09): the villain in color with a WON stamp and a recap caption on the left, a paper
 * panel on the right with the ATTEMPTS and WROTE TO THE LOG lists, a prev/next switcher and REREAD at the bottom.
 * Phone composition stacks the same pieces.
 *
 * The whole screen is one page element over the canvas (`views/issue/mc-issue-page`, mounted by the shared campaign host,
 * `shared/campaign-host.ts`), taking one typed model (`issue/page-model.ts`, from `view/campaign-issue-model.ts`, which owns all the
 * data) and raising one typed event, `mc-issue`. This scene is the thin owner: the load (latest wins; a failure shows an error with Try
 * again and Back), the focus route and navigation.
 */
import Phaser from "phaser";
import { campaignCardsById } from "../../content/campaign-pool.js";
import { storyFor } from "../../campaign/story.js";
import { ISSUE_EVENT, type IssueEvent } from "../../components/issue/issue.types.js";
import { t } from "../../i18n/translate.js";
import { campaignService } from "../../session.js";
import { surface } from "../../tokens.js";
import { cssOf } from "../../ui/theme.js";
import { fadeScreenIn, requestScreenAsync } from "../../ui/transitions.js";
import { campaignIssueModel, type CampaignIssueModel } from "../../view/campaign-issue-model.js";
import "../../views/issue/mc-issue-page/mc-issue-page.js";
import { SCENES } from "../keys.js";
import { BriefingHints } from "./briefing/hints.js";
import { issuePageModelOf } from "./issue/page-model.js";
import { CampaignHost } from "./shared/campaign-host.js";
import type { CampaignIssueData } from "./routes.js";
import { LOADING, type StatusState } from "./status/status.js";

const cardName = (id: string): string => campaignCardsById().get(id)?.name ?? id;

export class CampaignIssueScene extends Phaser.Scene {
  #data: CampaignIssueData | null = null;
  #model: CampaignIssueModel | null = null;
  #campaignId = "";
  #status: StatusState | null = LOADING;
  #hints: BriefingHints | null = null;
  readonly #host: CampaignHost<"mc-issue-page"> = new CampaignHost(this, {
    tag: "mc-issue-page",
    paint: (page, leases) => {
      page.model = issuePageModelOf({
        scene: this,
        leases,
        campaignId: this.#campaignId,
        status: this.#status,
        model: this.#model,
        glyphs: { back: this.#hints?.glyph("back") ?? null, reread: this.#hints?.glyph("confirm") ?? null },
      });
    },
    route: () => ({
      onCancel: () => this.#back(),
      // LB / RB: the previous and next finished issue. Start and A with nothing focused: reread this one.
      onTab: (direction) => this.#host.stops.get(direction < 0 ? "prev" : "next")?.activate(),
      primary: () =>
        this.#host.stops.has("reread") ? "reread" : this.#host.stops.has("retry") ? "retry" : "status-back",
      onScroll: (_dx, dy) => this.#scrollBy(dy),
      onPage: (direction) => this.#scrollBy(direction * 400),
    }),
  });

  constructor() {
    super(SCENES.campaignIssue);
  }

  create(data: CampaignIssueData): void {
    this.#data = data;
    this.#model = null;
    this.#campaignId = "";
    this.#status = LOADING;
    this.cameras.main.setBackgroundColor(cssOf(surface.paper.hex));
    const host = this.#host;
    host.open();
    this.#hints = new BriefingHints(this, () => host.draw());
    host.own(() => {
      this.#hints?.dispose();
      this.#hints = null;
    });
    host.element.addEventListener(ISSUE_EVENT, (event) => this.#heard(event.detail));
    host.draw();
    fadeScreenIn(this);
    void this.#load(data);
  }

  #heard(detail: IssueEvent): void {
    const data = this.#data;
    const model = this.#model;
    if (!data) return;
    switch (detail.type) {
      case "back":
        return this.#back();
      case "retry":
        this.#status = LOADING;
        this.#host.draw();
        return void this.#load(data);
      case "prev":
        return model?.prevNodeId ? this.#openNode(model.prevNodeId) : undefined;
      case "next":
        return model?.nextFinishedNodeId ? this.#openNode(model.nextFinishedNodeId) : undefined;
      case "reread":
        if (!model) return;
        return void this.#host.navigate(() =>
          requestScreenAsync(this, SCENES.campaignOpener, {
            runId: data.runId,
            nodeId: model.nodeId,
            returnTo: { key: SCENES.campaignIssue, data: { runId: data.runId, nodeId: model.nodeId } },
          }),
        );
    }
  }

  async #load(data: CampaignIssueData): Promise<void> {
    const fail = (message: string, retry: boolean): void => {
      this.#model = null;
      this.#status = { kind: "error", message, retry };
      this.#host.draw();
    };
    // Visit-scoped and latest-wins (`CampaignHost.load`): a retry makes an older load do nothing, and the visit ending ends them all.
    const outcome = await this.#host.load("issue", async () => {
      const service = campaignService();
      const record = await service.load(data.runId);
      if (!record) return { failure: t("issue.notFound") } as const;
      const campaignId = record.campaignId as string;
      const model = campaignIssueModel(
        record,
        service.definitionFor(record),
        storyFor(campaignId),
        data.nodeId,
        cardName,
      );
      return model ? ({ campaignId, model } as const) : ({ failure: t("issue.notPlayed") } as const);
    });
    if (outcome.status === "stale") return;
    // A storage or engine failure shows the error with Try again: the screen never sticks on Loading.
    if (outcome.status === "error") return fail(t("issue.failed"), true);
    if ("failure" in outcome.value) return fail(outcome.value.failure, false);
    this.#campaignId = outcome.value.campaignId;
    this.#model = outcome.value.model;
    this.#status = null;
    this.#host.draw();
  }

  #back(): void {
    const data = this.#data;
    if (!data) return;
    void this.#host.navigate(() => requestScreenAsync(this, SCENES.campaignRun, { runId: data.runId }));
  }

  #openNode(nodeId: string): void {
    const data = this.#data;
    if (!data) return;
    void this.#host.navigate(() => requestScreenAsync(this, SCENES.campaignIssue, { runId: data.runId, nodeId }));
  }

  #scrollBy(top: number): void {
    if (this.#host.alive) this.#host.element.scroller?.scrollBy({ top });
  }
}
