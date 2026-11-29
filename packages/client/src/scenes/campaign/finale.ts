/**
 * C11 — Finale: the campaign's own last page (docs/campaign-mode-design.md §10.2). Reached only for a won run
 * (`Aftermath`'s `#onFolded` routes here the moment `record.status === "won"`); this screen only reads the
 * finished record (`view/campaign-finale-model.ts`) and the box's story (`campaign/story.ts`).
 *
 * Handles 1, 3 or 4 heroes gracefully: the design's own comic grid is drawn for MC10's two heroes, but the hero
 * panel column simply stacks however many seats the run actually had, and `finaleHeroLineFor` reuses the story's
 * last written line for a roster longer than the box wrote dialogue for.
 *
 * The whole screen is one page element over the canvas (`views/finale/mc-finale-page`, mounted by the shared campaign host,
 * `shared/campaign-host.ts`), taking one typed model (`finale/page-model.ts`) and raising one typed event, `mc-finale`. This scene is the thin
 * owner: the load (latest wins; a missing run or a failure shows a message with Back to the saga and Try again), the focus route and navigation.
 * It writes nothing to the run.
 */
import Phaser from "phaser";
import { FINALE_EVENT, type FinaleEvent } from "../../components/finale/finale.types.js";
import type { CampaignRecord } from "../../engine/campaign-storage.js";
import { t } from "../../i18n/translate.js";
import { storyFor } from "../../campaign/story.js";
import { appSession, campaignService } from "../../session.js";
import { signal as palette } from "../../tokens.js";
import { cssOf } from "../../ui/theme.js";
import { fadeScreenIn, requestScreen } from "../../ui/transitions.js";
import { finaleSpreadCropFor, finaleViewOf, type FinaleView } from "../../view/campaign-finale-model.js";
import "../../views/finale/mc-finale-page/mc-finale-page.js";
import { SCENES } from "../keys.js";
import { BriefingHints } from "./briefing/hints.js";
import { finalePageModelOf } from "./finale/page-model.js";
import { CampaignHost } from "./shared/campaign-host.js";
import { campaignStartTarget } from "./start-route.js";
import type { CampaignFinaleData } from "./routes.js";
import { LOADING, type StatusState } from "./status/status.js";

export class CampaignFinaleScene extends Phaser.Scene {
  #data!: CampaignFinaleData;
  #record: CampaignRecord | null = null;
  #view: FinaleView | null = null;
  #lastNodeId = "";
  #status: StatusState | null = LOADING;
  /** Latest wins: a retry starts a load that makes an older one still in flight do nothing. */
  #request = 0;
  #hints: BriefingHints | null = null;
  readonly #host: CampaignHost<"mc-finale-page"> = new CampaignHost(this, {
    tag: "mc-finale-page",
    paint: (page, leases) => {
      page.model = finalePageModelOf({
        scene: this,
        leases,
        record: this.#record,
        view: this.#view,
        lastNodeId: this.#lastNodeId,
        status: this.#status,
        glyphs: { primary: this.#hints?.glyph("confirm") ?? null },
      });
    },
    route: () => ({
      // B goes back to the saga; Start and A with nothing focused take the big button (Expert campaign / Back to the saga).
      onCancel: () => this.#saga(),
      onScroll: (_dx, dy) => this.#scrollBy(dy),
      onPage: (direction) => this.#scrollBy(direction * 400),
      primary: () => (this.#host.stops.has("primary") ? "primary" : this.#host.stops.has("retry") ? "retry" : "back"),
    }),
  });

  constructor() {
    super(SCENES.campaignFinale);
  }

  init(data: CampaignFinaleData): void {
    this.#data = data;
    this.#record = null;
    this.#view = null;
    this.#status = LOADING;
  }

  create(): void {
    this.cameras.main.setBackgroundColor(cssOf(palette.caution.hex));
    const host = this.#host;
    host.open();
    this.#hints = new BriefingHints(this, () => host.draw());
    host.own(() => {
      this.#hints?.dispose();
      this.#hints = null;
    });
    host.element.addEventListener(FINALE_EVENT, (event) => this.#heard(event.detail));
    host.draw();
    void this.#load();
    fadeScreenIn(this);
  }

  #heard(detail: FinaleEvent): void {
    switch (detail.type) {
      case "primary":
        return this.#onPrimary();
      case "reread":
        return this.#reread();
      case "page":
        return this.#readFinalePage();
      case "back":
        return this.#saga();
      case "retry":
        this.#status = LOADING;
        this.#host.draw();
        return void this.#load();
    }
  }

  async #load(): Promise<void> {
    const { signal } = this.#host;
    const request = ++this.#request;
    const live = (): boolean => !signal.aborted && request === this.#request;
    const fail = (message: string, retry: boolean): void => {
      this.#status = { kind: "error", message, retry };
      this.#host.draw();
    };
    try {
      const service = campaignService();
      const record = await service.load(this.#data.runId);
      if (!live()) return;
      if (!record) return fail(t("finale.notFound"), false);
      appSession().music?.playFinale(record.campaignId as string);
      const definition = service.definitionFor(record);
      const stats = storyFor(record.campaignId as string)?.finale.stats;
      this.#record = record;
      this.#lastNodeId = definition.graph.nodes.at(-1)?.id ?? "";
      this.#view = stats ? finaleViewOf(definition, record, stats) : finaleViewOf(definition, record);
      this.#status = null;
      this.#host.draw();
    } catch {
      // A storage or engine failure shows the error with Try again: the screen never sticks on Loading.
      if (live()) fail(t("finale.failed"), true);
    }
  }

  #saga(): void {
    void this.#host.navigate(() => requestScreen(this, SCENES.campaignSaga));
  }

  #onPrimary(): void {
    const record = this.#record;
    const view = this.#view;
    if (!record || !view) return;
    if (view.alreadyExpert) return this.#saga();
    const target = campaignStartTarget(record.campaignId as string, true);
    void this.#host.navigate(() => requestScreen(this, target.key, target.data));
  }

  /** The plain grid's own "restart the run at The Run screen"; a page-based box rereads through the comic reader from issue #1. */
  #reread(): void {
    const record = this.#record;
    if (!record) return;
    const paged = finaleSpreadCropFor(storyFor(record.campaignId as string)) !== null;
    if (!paged) {
      void this.#host.navigate(() => requestScreen(this, SCENES.campaignRun, { runId: record.id }));
      return;
    }
    const firstNodeId = campaignService().definitionFor(record).graph.nodes[0]?.id;
    if (!firstNodeId) return;
    void this.#host.navigate(() =>
      requestScreen(this, SCENES.campaignOpener, {
        runId: record.id,
        nodeId: firstNodeId,
        returnTo: { key: SCENES.campaignFinale, data: { runId: record.id } },
      }),
    );
  }

  /** A lettered finale page: the comic reader, back here once done. */
  #readFinalePage(): void {
    const record = this.#record;
    if (!record) return;
    void this.#host.navigate(() =>
      requestScreen(this, SCENES.campaignOpener, {
        runId: record.id,
        finale: true,
        returnTo: { key: SCENES.campaignFinale, data: { runId: record.id } },
      }),
    );
  }

  #scrollBy(top: number): void {
    if (this.#host.alive) this.#host.element.scroller?.scrollBy({ top });
  }
}
