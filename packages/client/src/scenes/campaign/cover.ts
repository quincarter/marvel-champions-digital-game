/**
 * C01 — Campaign cover: the box's own cover page. Full-bleed villain art, the box's pitch, the roster and issue
 * progress, and the one CTA that reads the next issue (or signs the roster, for a fresh volume).
 *
 * The whole screen is one page element over the canvas (`views/cover/mc-cover-page`): it composes the Cover's elements
 * (`components/cover/`), takes one typed model and raises one typed event, `mc-cover` (`components/cover/cover.types.ts`). The scene
 * is the thin owner: the shared campaign host (`shared/campaign-host.ts`: mount, render turns, art leases, focus route, visit
 * lifetime), loading and navigation.
 *
 * All status/unlock/pips/labels come from `view/campaign-cover-model.ts`; this scene hands them over and wires presses.
 */
import Phaser from "phaser";
import "@mc/ui";
import "../../views/cover/mc-cover-page/mc-cover-page.js";
import { COVER_EVENT, type CoverEvent } from "../../components/cover/cover.types.js";
import { campaignDefinitionIn, campaignRecordOf } from "../../campaign/pack-campaigns.js";
import { campaignCardsById } from "../../content/campaign-pool.js";
import { cardDisplayName } from "../../view/hero-names.js";
import { surface } from "../../tokens.js";
import { campaignFrame } from "../../ui/campaign-chrome.js";
import { cssOf } from "../../ui/theme.js";
import { fadeScreenIn, requestScreenAsync } from "../../ui/transitions.js";
import { campaignService } from "../../session.js";
import { coverModelOf, type CoverModel } from "../../view/campaign-cover-model.js";
import { isMarketPendingChoice } from "../../view/campaign-market-model.js";
import { wonStandardOf } from "../../view/campaign-saga-model.js";
import type { CampaignRecord } from "../../engine/campaign-storage.js";
import { SCENES } from "../keys.js";
import { routeUnfoldedGame } from "./unfolded-game-route.js";
import { onLanguageChange } from "../../language-change.js";
import { BriefingHints } from "./briefing/hints.js";
import { targetOf, type CoverTarget } from "./cover/actions.js";
import { coverLoadStateOf } from "./cover/load-state.js";
import { walletFieldsOf } from "../../view/campaign-dossier-model.js";
import { coverPageModelOf } from "./cover/page-model.js";
import { CampaignHost } from "./shared/campaign-host.js";
import type { CampaignCoverData } from "./routes.js";

const cardOf = (id: string) => campaignCardsById().get(id);

const identityNameOf = (id: string): string => {
  const card = campaignCardsById().get(id);
  return card ? cardDisplayName(card) : id;
};

/** The order the focus walks the page's stops. */
const ORDER = ["back", "cta", "dossier", "issues", "market", "expert", "retry"];

export class CampaignCoverScene extends Phaser.Scene {
  #hints: BriefingHints | null = null;
  #model: CoverModel | null = null;
  #runId: string | null = null;
  #campaignId = "";
  /** Whether the runner's very next question is Market-shaped: read without writing the run (`previewNextChoice`). */
  #marketOpenNow = false;
  /** The save would not open: the page offers a retry. */
  #problem: "error" | "missing" | "finished" | null = null;
  readonly #host: CampaignHost<"mc-cover-page"> = new CampaignHost(this, {
    tag: "mc-cover-page",
    ready: () => this.#model !== null && this.#hints !== null,
    paint: (page, leases) => {
      page.model = coverPageModelOf(
        this.#model!,
        campaignFrame(this),
        leases,
        { back: this.#hints!.glyph("back"), cta: this.#hints!.glyph("open") },
        this.#problem,
      );
    },
    arrange: (keys) => ORDER.filter((key) => keys.includes(key)),
    route: () => ({
      onCancel: () => this.#back(),
      // Start and A with nothing focused: the cover's one big button (Sign the roster, Read issue #N).
      primary: () => (this.#problem ? "retry" : "cta"),
      onScroll: (_dx, dy) => this.#host.element.scroller.scrollBy({ top: dy }),
    }),
  });

  constructor() {
    super(SCENES.campaignCover);
  }

  create(data: CampaignCoverData): void {
    this.cameras.main.setBackgroundColor(cssOf(surface.ink.hex));
    const host = this.#host;
    this.#campaignId = data.campaignId;
    this.#runId = data.runId ?? null;
    this.#model = null;
    this.#problem = null;
    this.#marketOpenNow = false;
    host.open();
    this.#hints = new BriefingHints(this, () => host.draw());
    host.own(() => {
      this.#hints?.dispose();
      this.#hints = null;
    });
    host.element.addEventListener(COVER_EVENT, (event) => this.#heard(event.detail));
    // A language switch (#390) reads the model's words again.
    host.own(onLanguageChange(() => void this.#load()));
    void this.#load();
    fadeScreenIn(this);
  }

  /**
   * Asks for another screen through the host: input and draws stop while the request is out, and only an accepted one ends the visit;
   * a refused one (a hand-over already under way, a chunk that would not load) gives the screen back.
   */
  #go(target: CoverTarget): void {
    void this.#host.navigate(() => requestScreenAsync(this, target.key, target.data));
  }

  #back(): void {
    this.#go({ key: SCENES.campaignSaga, data: {} });
  }

  #heard(event: CoverEvent): void {
    if (event.type === "retry") return void this.#load();
    const model = this.#model;
    if (!model || this.#problem) return;
    const target = targetOf(event, model, this.#runId, this.#marketOpenNow);
    if (target) this.#go(target);
  }

  /**
   * Reads the run and the shelf under the host's visit-scoped load: a newer read of the cover (a language switch, a retry) wins and an
   * ended visit gets nothing, so the answer never builds a model for a later visit or navigates it. The campaign and run are the ones
   * it was asked about. Nothing here writes the run: the Market button's availability is a read-only preview.
   */
  async #load(): Promise<void> {
    const campaignId = this.#campaignId;
    const runId = this.#runId;
    const outcome = await this.#host.load("cover", async (signal) => {
      const [record, summaries] = await Promise.all([
        runId ? campaignService().load(runId) : Promise.resolve<CampaignRecord | null>(null),
        campaignService().storage.list(),
      ]);
      if (signal.aborted) return null;
      // A finished game that was never folded is recovered and the screen hands over to its results. Refused: the page says so with Try
      // again (which re-runs this and re-asks only the hand-over) and never offers the mission that game already played.
      let finishedRefused = false;
      if (record) {
        const routed = await routeUnfoldedGame(this, record, {
          alive: () => this.#host.alive && !signal.aborted,
          signal,
          navigate: (go) => this.#host.navigate(go),
        });
        if (routed.kind === "routed") return null;
        finishedRefused = routed.kind === "refused";
      }
      let marketOpenNow = false;
      const definition = campaignDefinitionIn(campaignId, record ?? undefined);
      if (record && definition && walletFieldsOf(definition)) {
        // Whether the runner's very next question is Market-shaped, read without writing the run.
        try {
          const nextNodeId = record.attempt?.nodeId ?? record.position.nextNodeId;
          const choice = nextNodeId ? await campaignService().previewNextChoice(record) : null;
          marketOpenNow = choice !== null && isMarketPendingChoice(choice, cardOf);
        } catch {
          marketOpenNow = false;
        }
      }
      return { record, summaries, marketOpenNow, finishedRefused };
    });
    // A newer read answers, or the visit ended, or the game was resumed and the screen handed over: nothing to build.
    if (outcome.status === "stale" || (outcome.status === "ok" && outcome.value === null)) return;
    const read = outcome.status === "ok" ? outcome.value : null;
    const record = read?.record ?? null;
    // A run that was asked for and has no save is a missing save, never a fresh campaign.
    const loadState = coverLoadStateOf(runId, record, outcome.status === "error", read?.finishedRefused ?? false);
    const content = campaignRecordOf(campaignId, record ?? undefined);
    const definition = campaignDefinitionIn(campaignId, record ?? undefined);
    this.#model = coverModelOf({
      campaignId,
      boxCode: content?.boxCode ?? "",
      name: content?.name ?? campaignId,
      record,
      definition,
      expertUnlocked: wonStandardOf(campaignId, read?.summaries ?? []),
      identityNameOf,
    });
    this.#marketOpenNow = read?.marketOpenNow ?? false;
    this.#problem = loadState === "ready" ? null : loadState;
    this.#host.draw();
  }
}
