/**
 * C07 — The Run: every issue of the campaign, in printed order.
 *
 * Wide (desktop/tablet, Campaign - Desktop #08): five columns — finished issues narrow with grayscale art and a
 * result line, the current issue wide in full color with its story teaser in a speech bubble, sealed issues
 * parchment question marks. Phone (#08 phone composition): the same three states stacked as rows, the current
 * issue as a large card.
 *
 * A page-based box (`CampaignStory.pages` set, GMW today — `gmw-comic-reader.dc/*-the-run.png`) instead shows each
 * issue as its own comic page (`RunIssueRow.pageCrop`, `view/campaign-run-model.ts`): finished full color with a
 * green "READ ▸" chip that opens the comic reader as a reread, current the same crop highlighted with a
 * page-and-panel bookmark line instead of the speech-bubble teaser, sealed as a few big pixels (baked off the main thread,
 * `dom/pixelated-crop.ts`) so no panel reads through — detected from the model's own data, never `campaignId`, so a later page-based
 * box picks this up for free. A box with no `pages` (MC10) keeps the plain villain-picture columns above untouched.
 *
 * The whole screen is one page element over the canvas (`views/run/mc-run-page`, mounted by the shared campaign host,
 * `shared/campaign-host.ts`), taking one typed model (`run/page-model.ts`, from `campaignRunModel`, which owns every status) and raising one
 * typed event, `mc-run`. This scene is the thin owner: the load (latest wins; a missing run or a failure shows a message with Try again and
 * Back), the sealed pages' bakes, the focus route and navigation. Nothing here computes campaign state.
 */
import Phaser from "phaser";
import { campaignCardsById } from "../../content/campaign-pool.js";
import { storyFor } from "../../campaign/story.js";
import { RUN_EVENT, type RunEvent } from "../../components/run/run.types.js";
import { pixelatedCrop, pixelatedCropNow } from "../../dom/pixelated-crop.js";
import { t } from "../../i18n/translate.js";
import { appSession, campaignService } from "../../session.js";
import { surface } from "../../tokens.js";
import { cssOf } from "../../ui/theme.js";
import { fadeScreenIn, requestScreenAsync } from "../../ui/transitions.js";
import { campaignRunModel, type CampaignRunModel } from "../../view/campaign-run-model.js";
import "../../views/run/mc-run-page/mc-run-page.js";
import { SCENES } from "../keys.js";
import { BriefingHints } from "./briefing/hints.js";
import { loadRun } from "./run/load.js";
import { runPageModelOf, SEALED_PIXEL_CELLS } from "./run/page-model.js";
import { CampaignHost } from "./shared/campaign-host.js";
import type { CampaignRunData } from "./routes.js";
import { LOADING, type StatusState } from "./status/status.js";
import { routeUnfoldedGame } from "./unfolded-game-route.js";

const cardName = (id: string): string => campaignCardsById().get(id)?.name ?? id;

export class CampaignRunScene extends Phaser.Scene {
  #data: CampaignRunData | null = null;
  #model: CampaignRunModel | null = null;
  #campaignId = "";
  #status: StatusState | null = LOADING;
  #hints: BriefingHints | null = null;
  readonly #host: CampaignHost<"mc-run-page"> = new CampaignHost(this, {
    tag: "mc-run-page",
    paint: (page, leases) => {
      page.model = runPageModelOf({
        scene: this,
        leases,
        campaignId: this.#campaignId,
        model: this.#model,
        status: this.#status,
        glyphs: { back: this.#hints?.glyph("back") ?? null, cta: this.#hints?.glyph("confirm") ?? null },
        pixels: (src, crop) => this.#pixels(src, crop),
      });
    },
    route: () => ({
      onCancel: () => this.#back(),
      // Start and A with nothing focused: the bar's one button (Briefing, Read issue, Finale).
      primary: () =>
        this.#host.stops.has("briefing")
          ? "briefing"
          : this.#host.stops.has("finale")
            ? "finale"
            : this.#host.stops.has("retry")
              ? "retry"
              : "status-back",
      // The phone's issue list scrolls under the right stick and Page Up / Down.
      onScroll: (_dx, dy) => this.#scrollBy(dy),
      onPage: (direction) => this.#scrollBy(direction * 400),
    }),
  });

  constructor() {
    super(SCENES.campaignRun);
  }

  create(data: CampaignRunData): void {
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
    host.element.addEventListener(RUN_EVENT, (event) => this.#heard(event.detail));
    host.draw();
    void this.#load(data);
    fadeScreenIn(this);
  }

  /** The sealed page as a few big pixels, if it is baked; else null, with the bake asked for and the page drawn again once it is ready. */
  #pixels(src: string, crop: { x: number; y: number; w: number; h: number }): string | null {
    const pixelate = { crop, cells: SEALED_PIXEL_CELLS };
    const ready = pixelatedCropNow(src, pixelate);
    if (ready !== undefined) return ready;
    void pixelatedCrop(src, pixelate).then(() => {
      if (this.#host.alive) this.#host.draw();
    });
    return null;
  }

  #heard(detail: RunEvent): void {
    const data = this.#data;
    if (!data) return;
    switch (detail.type) {
      case "open":
        return this.#go(SCENES.campaignIssue, { runId: data.runId, nodeId: detail.nodeId });
      case "read":
        // The READ ▸ chip on a page-based finished issue: straight into the comic reader, back to The Run once done.
        return this.#go(SCENES.campaignOpener, {
          runId: data.runId,
          nodeId: detail.nodeId,
          returnTo: { key: SCENES.campaignRun, data: { runId: data.runId } },
        });
      case "briefing":
        return this.#go(SCENES.campaignBriefing, { runId: data.runId });
      case "finale":
        return this.#go(SCENES.campaignFinale, { runId: data.runId });
      case "back":
        return this.#back();
      case "retry":
        this.#status = LOADING;
        this.#host.draw();
        return void this.#load(data);
    }
  }

  #go(key: string, data: object): void {
    void this.#host.navigate(() => requestScreenAsync(this, key, data));
  }

  async #load(data: CampaignRunData): Promise<void> {
    const fail = (message: string, retry: boolean): void => {
      this.#model = null;
      this.#status = { kind: "error", message, retry };
      this.#host.draw();
    };
    // Visit-scoped and latest-wins, through the visit's scope (`CampaignHost.scope`): once the visit is replaced the load is stale, the
    // unfolded game is never resumed and nothing navigates.
    const scope = this.#host.scope();
    const service = campaignService();
    const outcome = await loadRun(scope, {
      runId: data.runId,
      load: (runId) => service.load(runId),
      resume: (record, guard) => routeUnfoldedGame(this, record, guard),
      build: (record) => {
        const campaignId = record.campaignId as string;
        return campaignRunModel(record, service.definitionFor(record), storyFor(campaignId), cardName);
      },
      open: () => this.#host.alive,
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
    this.#campaignId = outcome.value.campaignId;
    this.#model = outcome.value.model;
    this.#status = null;
    this.#host.draw();
  }

  #back(): void {
    const data = this.#data;
    if (!data) return;
    // The cover of *this* run: without `runId` it is a fresh volume's cover ("Sign the roster"). A run that never
    // loaded has no box to show a cover for, so it goes back to the shelf.
    const campaignId = this.#campaignId;
    if (!campaignId) this.#go(SCENES.campaignSaga, {});
    else this.#go(SCENES.campaignCover, { campaignId, runId: data.runId });
  }

  #scrollBy(top: number): void {
    if (this.#host.alive) this.#host.element.scroller?.scrollBy({ top });
  }
}
