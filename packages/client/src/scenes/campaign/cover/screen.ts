/**
 * The Cover screen of one visit (C01): the load of the run and the shelf (latest wins; a language switch or Try again reads
 * it again), the page's `mc-cover` presses, the focus rules and the navigation. The routed page (`mc-cover-route`) draws what
 * `paint` sets; the scene is only its identity.
 */
import "@mc/ui";
import { COVER_EVENT, type CoverEvent } from "../../../components/cover/cover.types.js";
import { campaignMapOf } from "../../../campaign/maps/index.js";
import { campaignDefinitionIn, campaignRecordOf } from "../../../campaign/pack-campaigns.js";
import { campaignCardsById } from "../../../content/campaign-pool.js";
import type { CampaignRecord } from "../../../engine/campaign-storage.js";
import { onLanguageChange } from "../../../language-change.js";
import { campaignService } from "../../../session.js";
import { requestScreenAsync } from "../../../ui/transitions.js";
import { coverModelOf, type CoverModel } from "../../../view/campaign-cover-model.js";
import { walletFieldsOf } from "../../../view/campaign-dossier-model.js";
import { wonStandardOf } from "../../../view/campaign-saga-model.js";
import { cardDisplayName } from "../../../view/hero-names.js";
import "../../../views/cover/mc-cover-page/mc-cover-page.js";
import { unlocks } from "../../../progression/progression.js";
import { t } from "../../../i18n/translate.js";
import { SCENES } from "../../keys.js";
import type { CampaignCoverData } from "../routes.js";
import type { CampaignRouteStart, CampaignScreenView } from "../shared/campaign-screen-host.js";
import { marketOpenOf } from "../shared/market-open.js";
import { routeUnfoldedGame } from "../unfolded-game-route.js";
import { targetOf, type CoverTarget } from "./actions.js";
import { marketTargetOf } from "../story-route.js";
import type { CampaignMarketData } from "../routes.js";
import { coverLoadStateOf } from "./load-state.js";
import { coverPageModelOf } from "./page-model.js";

const identityNameOf = (id: string): string => {
  const card = campaignCardsById().get(id);
  return card ? cardDisplayName(card) : id;
};

/** The order the focus walks the page's stops. */
const ORDER = ["back", "cta", "dossier", "issues", "market", "expert", "retry"];

export function startCoverScreen(
  start: CampaignRouteStart<"mc-cover-page", CampaignCoverData>,
): CampaignScreenView<"mc-cover-page"> {
  const { scene, data, host, hints } = start;
  const campaignId = data.campaignId;
  const runId = data.runId ?? null;
  let model: CoverModel | null = null;
  /** Whether the runner's very next question is Market-shaped: read without writing the run (`previewNextChoice`). */
  let marketOpenNow = false;
  let run: CampaignRecord | null = null;
  /** The save would not open: the page offers a retry. */
  let problem: "error" | "missing" | "finished" | null = null;

  /**
   * Asks for another screen through the host: input and draws stop while the request is out, and only an accepted one ends the visit;
   * a refused one (a hand-over already under way, a chunk that would not load) gives the screen back.
   */
  const go = (target: CoverTarget): void => {
    void host.navigate(() => requestScreenAsync(scene, target.key, target.data));
  };

  const back = (): void => go({ key: SCENES.campaignSaga, data: {} });

  /**
   * Reads the run and the shelf under the host's visit-scoped load: a newer read of the cover (a language switch, a retry) wins and an
   * ended visit gets nothing, so the answer never builds a model for a later visit or navigates it. The campaign and run are the ones
   * it was asked about. Nothing here writes the run: the Market button's availability is a read-only preview.
   */
  const load = async (): Promise<void> => {
    const outcome = await host.load("cover", async (signal) => {
      const [record, summaries] = await Promise.all([
        runId ? campaignService().load(runId) : Promise.resolve<CampaignRecord | null>(null),
        campaignService().storage.list(),
      ]);
      if (signal.aborted) return null;
      // A finished game that was never folded is recovered and the screen hands over to its results. Refused: the page says so with Try
      // again (which re-runs this and re-asks only the hand-over) and never offers the mission that game already played.
      let finishedRefused = false;
      if (record) {
        const routed = await routeUnfoldedGame(scene, record, {
          alive: () => host.alive && !signal.aborted,
          signal,
          navigate: (next) => host.navigate(next),
        });
        if (routed.kind === "routed") return null;
        finishedRefused = routed.kind === "refused";
      }
      let marketOpen = false;
      const definition = campaignDefinitionIn(campaignId, record ?? undefined);
      if (record && definition && walletFieldsOf(definition) && !campaignMapOf(campaignId)) {
        // Only the Cover's own Market button asks; a campaign with a map leaves it to the map.
        try {
          marketOpen = await marketOpenOf(record);
        } catch {
          marketOpen = false;
        }
      }
      return { record, summaries, marketOpenNow: marketOpen, finishedRefused };
    });
    // A newer read answers, or the visit ended, or the game was resumed and the screen handed over: nothing to build.
    if (outcome.status === "stale" || (outcome.status === "ok" && outcome.value === null)) return;
    const read = outcome.status === "ok" ? outcome.value : null;
    const record = read?.record ?? null;
    run = record;
    // A run that was asked for and has no save is a missing save, never a fresh campaign.
    const loadState = coverLoadStateOf(runId, record, outcome.status === "error", read?.finishedRefused ?? false);
    const content = campaignRecordOf(campaignId, record ?? undefined);
    const definition = campaignDefinitionIn(campaignId, record ?? undefined);
    model = coverModelOf({
      campaignId,
      boxCode: content?.boxCode ?? "",
      name: content?.name ?? campaignId,
      record,
      definition,
      expertUnlocked: wonStandardOf(campaignId, read?.summaries ?? []),
      closedReason: unlocks().campaignClosed(campaignId) ? t("unlock.switchedOffShort") : null,
      identityNameOf,
    });
    marketOpenNow = read?.marketOpenNow ?? false;
    problem = loadState === "ready" ? null : loadState;
    host.draw();
  };

  const heard = (event: CoverEvent): void => {
    if (event.type === "retry") return void load();
    if (!model || problem) return;
    const target = targetOf(event, model, runId, marketOpenNow);
    if (!target) return;
    // The map and the Cover both open the Market: its story page stands in front of either way.
    go(target.key === SCENES.campaignMarket ? marketTargetOf(run, target.data as CampaignMarketData) : target);
  };

  host.element.addEventListener(COVER_EVENT, (event) => heard(event.detail));
  // A language switch (#390) reads the model's words again.
  host.own(onLanguageChange(() => void load()));
  void load();

  return {
    ready: () => model !== null,
    paint: (page, leases, frame) => {
      if (!model) return;
      page.model = coverPageModelOf(
        model,
        frame,
        leases,
        { back: hints.glyph("back"), cta: hints.glyph("open") },
        problem,
      );
    },
    arrange: (keys) => ORDER.filter((key) => keys.includes(key)),
    focus: () => ({
      onCancel: back,
      // Start and A with nothing focused: the cover's one big button (Sign the roster, Read issue #N).
      primary: () => (problem ? "retry" : "cta"),
      onScroll: (_dx, dy) => {
        if (host.alive) host.element.scroller?.scrollBy({ top: dy });
      },
    }),
  };
}
