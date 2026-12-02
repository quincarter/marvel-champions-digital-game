/**
 * The Frozen deck screen of one visit (design tile 20, "Deck edit — Expert"): what `scenes/campaign/deck-edit.ts` shows in
 * place of the ordinary deck builder once MC16 p. 5's Expert Campaign freeze has locked a seat's deck. A read-only
 * summary — what's locked, what's still open (campaign cards), and when The Market next opens — never a second
 * legality engine: every verdict comes from `view/campaign-frozen-deck-model.ts`'s `frozenDeckModelOf`, itself
 * built on `campaignDeckEditModel`/`validateDeck`, the same functions the ordinary builder reads.
 *
 * The routed page (`mc-frozen-deck-route`) draws what `paint` sets; this module is the load, the page's `mc-frozen-deck`
 * presses, the focus rules and the navigation. A load that fails, or a run that is gone, shows the message with Back (and
 * Try again for a failure that could pass) instead of sticking.
 *
 * **A display screen writes nothing.** `deck-edit.ts` (which routes here) already discarded a composed attempt and folded the legacy
 * freeze opt-in into the run; this screen only reads, looking past a composed attempt in memory and reading the legacy opt-in too.
 * THE MARKET's own enabled state is `campaignService().previewNextChoice`: the next question, read-only, never stored.
 */
import type { AnyCard, CardId } from "@mc/content";
import { CAMPAIGNS } from "@mc/cards";
import { campaignCardsById, campaignPool } from "../../../content/campaign-pool.js";
import { CAMPAIGN_RECORDS } from "../../../campaign/campaign-service.js";
import type { CampaignRecord } from "../../../engine/campaign-storage.js";
import { FROZEN_DECK_EVENT, type FrozenDeckEvent } from "../../../components/frozen-deck/frozen-deck.types.js";
import { t } from "../../../i18n/translate.js";
import { campaignService } from "../../../session.js";
import { requestScreenAsync } from "../../../ui/transitions.js";
import { campaignDeckContextOf, campaignDeckEditModel } from "../../../view/campaign-deck-edit-model.js";
import { frozenDeckModelOf, type FrozenDeckModel } from "../../../view/campaign-frozen-deck-model.js";
import "../../../views/frozen-deck/mc-frozen-deck-page/mc-frozen-deck-page.js";
import { SCENES } from "../../keys.js";
import type { CampaignFrozenDeckData } from "../routes.js";
import type { CampaignRouteStart, CampaignScreenView } from "../shared/campaign-screen-host.js";
import { frozenCardsOf, viewWithoutAttempt } from "../shared/read-only-record.js";
import { LOADING, type StatusState } from "../status/status-state.js";
import { frozenDeckPageModelOf } from "./page-model.js";

const cardOf = (id: string): AnyCard | undefined => campaignCardsById().get(id);

/** What reading the run came to: the summary, a deck that is not frozen after all, or a message. */
type FrozenRead =
  | { readonly kind: "model"; readonly campaignId: string; readonly model: FrozenDeckModel }
  | { readonly kind: "unfrozen" }
  | { readonly kind: "failure"; readonly message: string };

async function readFrozen(data: CampaignFrozenDeckData): Promise<FrozenRead> {
  const service = campaignService();
  const record = await service.load(data.runId);
  if (!record) return { kind: "failure", message: t("frozen.notFound") };
  // The summary reflects the log a fresh Briefing visit would recompose from: a composed-but-unplayed attempt is looked past in
  // memory (its snapshot's seats and position), not discarded, because this screen does not write the run.
  const current: CampaignRecord = viewWithoutAttempt(record);
  const seat = current.seats.find((candidate) => candidate.seatNumber === data.seatNumber);
  if (!seat) return { kind: "failure", message: t("frozen.noSeat", { number: data.seatNumber }) };
  const campaignId = current.campaignId as string;
  const content = CAMPAIGN_RECORDS[campaignId];
  const definition = CAMPAIGNS[campaignId];
  if (!content || !definition) return { kind: "failure", message: t("frozen.noContent", { box: campaignId }) };
  const frozenNonCampaignCards = frozenCardsOf(service, current, data.seatNumber);
  if (!frozenNonCampaignCards) return { kind: "unfrozen" };
  const context = campaignDeckContextOf(content, current, data.seatNumber, { frozenNonCampaignCards });
  const editModel = campaignDeckEditModel(seat.deck, campaignPool(), context, seat.grants);
  // The runner's very next question, read-only (`previewNextChoice`): never persisted.
  const nextNodeId = current.attempt?.nodeId ?? current.position.nextNodeId;
  const nextPending = nextNodeId ? await service.previewNextChoice(record) : null;
  const grantedCardIdsCampaignWide = new Set<CardId>(
    current.seats.flatMap((candidate) => candidate.grants.map((grant) => grant.cardId)),
  );
  const model = frozenDeckModelOf({
    frozenCards: frozenNonCampaignCards,
    editModel,
    pool: campaignPool(),
    grants: seat.grants,
    definition,
    frozenAtNodeId: definition.graph.kind === "linear" ? (definition.graph.nodes[0]?.id ?? "") : "",
    nextNodeId: current.position.nextNodeId,
    nextPending,
    cardOf,
    seatFields: seat.fields,
    grantedCardIdsCampaignWide,
  });
  return { kind: "model", campaignId, model };
}

export function startFrozenDeckScreen(
  start: CampaignRouteStart<"mc-frozen-deck-page", CampaignFrozenDeckData>,
): CampaignScreenView<"mc-frozen-deck-page"> {
  const { scene, data, host, hints } = start;
  let model: FrozenDeckModel | null = null;
  let status: StatusState | null = LOADING;
  let campaignId = "";

  const goBack = (): void => {
    void host.navigate(() => requestScreenAsync(scene, data.returnTo.key, data.returnTo.data));
  };
  const scrollBy = (top: number): void => {
    if (host.alive) host.element.scroller?.scrollBy({ top });
  };
  const fail = (message: string, retry = false): void => {
    status = { kind: "error", message, retry };
    host.draw();
  };

  const load = async (): Promise<void> => {
    // Visit-scoped and latest-wins (`host.load`); the run is only read, nothing here writes it.
    const outcome = await host.load("frozen-deck", () => readFrozen(data));
    if (outcome.status === "stale") return;
    // A storage or engine failure shows the error with Try again: the screen never sticks on Loading.
    if (outcome.status === "error") return fail(t("frozen.failed"), true);
    const result = outcome.value;
    if (result.kind === "failure") return fail(result.message);
    if (result.kind === "unfrozen") {
      // The deck isn't (or is no longer) frozen — a stale link, or the freeze rule changed under this record. `deck-edit.ts` owns the real
      // branch; hand it straight back so it can route to the ordinary builder. A refused hand-over shows an error with Try again.
      const accepted = await host.navigate(() =>
        requestScreenAsync(scene, SCENES.campaignDeckEdit, {
          runId: data.runId,
          seatNumber: data.seatNumber,
          returnTo: data.returnTo,
        }),
      );
      if (!accepted && host.alive) fail(t("frozen.failed"), true);
      return;
    }
    campaignId = result.campaignId;
    model = result.model;
    status = null;
    host.draw();
  };

  const heard = (detail: FrozenDeckEvent): void => {
    switch (detail.type) {
      case "back":
      case "done":
        return goBack();
      case "market":
        return void host.navigate(() => requestScreenAsync(scene, SCENES.campaignBriefing, { runId: data.runId }));
      case "retry":
        status = LOADING;
        host.draw();
        return void load();
    }
  };

  host.element.addEventListener(FROZEN_DECK_EVENT, (event) => heard(event.detail));
  void load();

  return {
    paint: (page, leases, frame) => {
      page.model = frozenDeckPageModelOf({
        frame,
        leases,
        campaignId,
        heroName: data.title ?? null,
        status,
        model,
        glyphs: { back: hints.glyph("back"), done: hints.glyph("confirm") },
      });
    },
    // Start and A with nothing focused: Done (or Try again while the load failed).
    focus: () => ({
      onCancel: goBack,
      onPage: (direction) => scrollBy(direction * 400),
      onScroll: (_dx, dy) => scrollBy(dy),
      primary: () => (host.stops.has("done") ? "done" : host.stops.has("retry") ? "retry" : "status-back"),
    }),
  };
}
