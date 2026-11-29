/**
 * C09 — Rewind: the villain's taunt after a lost issue, and the three ways forward (docs/campaign-mode-design.md
 * §6.2). Everything here is read from the fold that already happened (`Aftermath`'s loss branch calls
 * `campaignService().fold` before routing here) — this screen never folds anything itself, only reads
 * `view/campaign-rewind-model.ts`'s summary of what the log kept and what it struck.
 *
 * MC10's expert-only Red Skull defeat can end the whole campaign on a loss (`record.status === "lost"`): that's
 * shown as its own message, with no "REWIND ▸" — there is nothing left to retry.
 *
 * The whole screen is one page element over the canvas (`views/rewind/mc-rewind-page`, mounted by the shared campaign host,
 * `shared/campaign-host.ts`), taking one typed model (`rewind/page-model.ts`) and raising one typed event, `mc-rewind`. This scene is the thin
 * owner: the load (latest wins; a missing run or a failure shows a message with Back to the saga and Try again, never a blank screen), the
 * focus route and navigation. It writes nothing to the run.
 */
import Phaser from "phaser";
import { issueNumberOf } from "../../campaign/story.js";
import { campaignCardsById } from "../../content/campaign-pool.js";
import { REWIND_EVENT, type RewindEvent } from "../../components/rewind/rewind.types.js";
import type { CampaignRecord } from "../../engine/campaign-storage.js";
import { t } from "../../i18n/translate.js";
import { appSession, campaignService } from "../../session.js";
import { surface } from "../../tokens.js";
import { cssOf } from "../../ui/theme.js";
import { fadeScreenIn, requestScreen } from "../../ui/transitions.js";
import { rewindViewOf, type RewindView } from "../../view/campaign-rewind-model.js";
import "../../views/rewind/mc-rewind-page/mc-rewind-page.js";
import { SCENES } from "../keys.js";
import { BriefingHints } from "./briefing/hints.js";
import { rewindPageModelOf } from "./rewind/page-model.js";
import { CampaignHost } from "./shared/campaign-host.js";
import type { CampaignRewindData } from "./routes.js";
import { LOADING, type StatusState } from "./status/status.js";

export class CampaignRewindScene extends Phaser.Scene {
  #data!: CampaignRewindData;
  #record: CampaignRecord | null = null;
  #view: RewindView | null = null;
  #status: StatusState | null = LOADING;
  /** Latest wins: a retry starts a load that makes an older one still in flight do nothing. */
  #request = 0;
  #hints: BriefingHints | null = null;
  readonly #host: CampaignHost<"mc-rewind-page"> = new CampaignHost(this, {
    tag: "mc-rewind-page",
    paint: (page, leases) => {
      page.model = rewindPageModelOf({
        scene: this,
        leases,
        nodeId: this.#data.nodeId,
        record: this.#record,
        view: this.#view,
        status: this.#status,
        glyphs: { primary: this.#hints?.glyph("confirm") ?? null },
      });
    },
    route: () => ({
      // B shelves the run (back to the saga, nothing lost); Start and A with nothing focused rewind.
      onCancel: () => this.#saga(),
      onScroll: (_dx, dy) => this.#scrollBy(dy),
      onPage: (direction) => this.#scrollBy(direction * 400),
      primary: () =>
        this.#host.stops.has("rewind")
          ? "rewind"
          : this.#host.stops.has("saga")
            ? "saga"
            : this.#host.stops.has("retry")
              ? "retry"
              : null,
    }),
  });

  constructor() {
    super(SCENES.campaignRewind);
  }

  init(data: CampaignRewindData): void {
    this.#data = data;
    this.#record = null;
    this.#view = null;
    this.#status = LOADING;
  }

  create(): void {
    this.cameras.main.setBackgroundColor(cssOf(surface.void.hex));
    const host = this.#host;
    host.open();
    this.#hints = new BriefingHints(this, () => host.draw());
    host.own(() => {
      this.#hints?.dispose();
      this.#hints = null;
    });
    host.element.addEventListener(REWIND_EVENT, (event) => this.#heard(event.detail));
    host.draw();
    void this.#load();
    fadeScreenIn(this);
  }

  #heard(detail: RewindEvent): void {
    switch (detail.type) {
      case "rewind":
        return this.#rewind();
      case "same-hands":
        return this.#rewind(this.#view?.replaySeed ?? undefined);
      case "edit-decks":
        return this.#editDecks();
      case "saga":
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
      if (!record) return fail(t("rewind.notFound"), false);
      appSession().music?.playInterlude(record.campaignId as string);
      const definition = service.definitionFor(record);
      const nodeIds = definition.graph.nodes.map((node) => node.id);
      this.#record = record;
      this.#view = rewindViewOf(
        record,
        this.#data.nodeId,
        (id) => issueNumberOf(nodeIds, id),
        campaignCardsById(),
        definition,
      );
      this.#status = null;
      this.#host.draw();
    } catch {
      // A storage or engine failure shows the error with Try again: the screen never sticks on Loading.
      if (live()) fail(t("rewind.failed"), true);
    }
  }

  #saga(): void {
    void this.#host.navigate(() => requestScreen(this, SCENES.campaignSaga));
  }

  /** A plain rewind deals a fresh shuffle; `replaySeed` replays the lost attempt's own deal instead. */
  #rewind(replaySeed?: number): void {
    const record = this.#record;
    if (!record) return;
    void this.#host.navigate(() =>
      requestScreen(this, SCENES.campaignBriefing, {
        runId: record.id,
        ...(replaySeed === undefined ? {} : { replaySeed }),
      }),
    );
  }

  #editDecks(): void {
    const record = this.#record;
    const seatNumber = record?.seats[0]?.seatNumber;
    if (!record || seatNumber === undefined) return;
    void this.#host.navigate(() =>
      requestScreen(this, SCENES.campaignDeckEdit, {
        runId: record.id,
        seatNumber,
        returnTo: { key: SCENES.campaignRewind, data: this.#data },
      }),
    );
  }

  #scrollBy(top: number): void {
    if (this.#host.alive) this.#host.element.scroller?.scrollBy({ top });
  }
}
