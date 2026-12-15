/**
 * Between-issue deck editing of one visit (MC10 p. 3; docs/campaign-mode-design.md §8): a seat's identity is locked for the
 * whole campaign, but the player may change aspects and the rest of the deck's contents. There is no dedicated
 * design tile for this step: it reuses the in-app deck builder (`../../deck-builder.ts`) rather than a second card
 * grid, filter rail and pool list, handing it a campaign mode via `DeckBuilderCampaignData`.
 *
 * This screen's own job is thin, on purpose: load the run, discard a composed-but-unplayed attempt (a deck can't
 * change under a composed issue; the Briefing recomposes on return), assemble the `CampaignDeckContext`
 * (`campaignDeckContextOf`) and a starting `Deck` from the seat's stored `DeckContents`, then hand off to
 * `SCENES.deckBuilder`. It never judges the deck itself: `campaignDeckEditModel`/`validateDeck`, read inside the
 * builder, own every verdict.
 *
 * What it shows while it works is the campaign status page (`status/status.ts`): a wait, or an error with Back (and Try again when
 * a storage or engine failure could pass), so it never sticks on a blank screen.
 *
 * **Once the deck is frozen (MC16 p. 5), this hands off to `SCENES.campaignFrozenDeck` instead**: a read-only
 * summary (design tile 20) in place of the builder. The branch reads `frozenNonCampaignCardsOf`'s own result, not
 * `current.campaignId`: any future box whose `DECK_FREEZE_POLICY` marks it `"mandatory"` gets this same swap for
 * free, the way `isMarketPendingChoice` (`campaign-market-model.ts`) detects its own screen by shape.
 */
import { deckId, type Deck } from "@mc/content";
import { campaignSeatsHeldHere } from "../../../platform/campaign-seat-mine.js";
import { CAMPAIGNS } from "@mc/cards";
import { campaignRecordOf } from "../../../campaign/pack-campaigns.js";
import type { CampaignRecord } from "../../../engine/campaign-storage.js";
import { campaignService } from "../../../session.js";
import { t } from "../../../i18n/translate.js";
import { requestScreenAsync } from "../../../ui/transitions.js";
import {
  campaignDeckContextOf,
  deckFreezePolicyOf,
  frozenNonCampaignCardsOf,
} from "../../../view/campaign-deck-edit-model.js";
import { campaignPool } from "../../../content/campaign-pool.js";
import { cardDisplayName } from "../../../view/hero-names.js";
import { SCENES } from "../../keys.js";
import type { DeckBuilderCampaignData } from "../../deck-builder.js";
import type { CampaignDeckEditData } from "../routes.js";
import { requestAndAwaitCommit } from "../shared/await-route-commit.js";
import { viewWithoutAttempt, frozenCardsOf } from "../shared/read-only-record.js";
import type { CampaignRouteStart, CampaignScreenView, VisitScope } from "../shared/campaign-screen-host.js";
import { LOADING, routedStatusScreen, type StatusScreen } from "../status/status.js";
import { runDeckEditTransaction } from "./transaction.js";
import { WriteGate } from "./write-gate.js";

const identityNameOf = (identityCardId: string): string => {
  const identity = campaignPool().find((card) => (card.id as string) === identityCardId);
  return identity ? cardDisplayName(identity) : identityCardId;
};

/** What reading the run decided: a message, a frozen deck (read-only summary), or the editing path (with the record as read). */
type Decision =
  | { readonly kind: "failure"; readonly message: string }
  | { readonly kind: "frozen"; readonly title: string }
  | { readonly kind: "edit"; readonly record: CampaignRecord };

/** What the deck builder is opened with, from the record as edited, or null when the seat or the box cannot be read. */
export function builderTargetOf(
  data: CampaignDeckEditData,
  current: CampaignRecord,
): { deck: Deck; campaign: DeckBuilderCampaignData } | null {
  const service = campaignService();
  const seat = current.seats.find((candidate) => candidate.seatNumber === data.seatNumber);
  const content = campaignRecordOf(current.campaignId as string, current);
  if (!seat || !content) return null;
  const definition = CAMPAIGNS[current.campaignId as string];
  const policy = deckFreezePolicyOf(current.campaignId as string);
  const optedIn = policy === "optional" && service.isDeckFreezeOptedIn(current, data.seatNumber);
  // Whether opting in *would* freeze right now (expert campaign, scenario 1 attempted), shown as a standing offer in the ordinary
  // builder (MC27 p. 6's freeze is optional, so nothing chooses it for the player). Only computed when the seat hasn't already opted in.
  const optionalFreezeEligible =
    policy === "optional" && !optedIn && definition
      ? frozenNonCampaignCardsOf(definition, current, data.seatNumber, true) !== null
      : false;
  // A hero switch: an empty deck for the offered hero, checked as that hero's with none of the old hero's rewards.
  const switching =
    data.switchTo !== undefined && (seat.heroSwitchOffers ?? []).some((o) => o.identityCardId === data.switchTo);
  const identityName = identityNameOf(switching ? (data.switchTo as string) : (seat.identityCardId as string));
  const checked = switching
    ? {
        ...current,
        seats: current.seats.map((candidate) =>
          candidate.seatNumber === data.seatNumber
            ? { ...candidate, identityCardId: data.switchTo as never, grants: [] }
            : candidate,
        ),
      }
    : current;
  const deck: Deck = {
    id: deckId(`campaign-${current.id}-seat-${data.seatNumber}`),
    name: `${current.name} — ${identityName}`,
    identityCardId: switching ? (data.switchTo as never) : seat.deck.identityCardId,
    aspects: switching ? [] : seat.deck.aspects,
    cards: switching ? [] : seat.deck.cards,
    // The seat's identity printing is its own for the whole campaign (issue #1186); a switch picks anew.
    ...(!switching && seat.identityPrinting !== undefined ? { identityPrinting: seat.identityPrinting } : {}),
    poolVersion: current.poolVersion,
    source: { kind: "userBuilt", createdAt: new Date(current.createdAt).toISOString() },
    updatedAt: new Date(current.updatedAt).toISOString(),
  };
  return {
    deck,
    campaign: {
      runId: data.runId,
      seatNumber: data.seatNumber,
      returnTo: data.returnTo,
      context: campaignDeckContextOf(content, checked, data.seatNumber, {}),
      title: t(switching ? "deckEdit.switchTitle" : "deckEdit.seatTitle", {
        name: current.name,
        number: data.seatNumber,
        hero: identityName,
      }),
      // A seat this device does not hold (an away guest's) is judged under the lifts recorded for it, not the host's own;
      // a seat it holds, recorded entry or not, is judged under this player's own live setting (as the launch plays it).
      ...(campaignSeatsHeldHere(current.id as string)(data.seatNumber)
        ? {}
        : { recordedLifts: current.seatLifts?.[String(data.seatNumber)] ?? null }),
      grants: switching ? [] : seat.grants,
      ...(switching ? { switchTo: data.switchTo as string } : {}),
      ...(optionalFreezeEligible ? { optionalFreeze: { eligible: true as const } } : {}),
    },
  };
}

/**
 * Read-only: which way this goes. A frozen deck, a missing seat and a Back out of here leave the record, its composed attempt and its RNG
 * exactly as they were (`shared/read-only-record.ts`).
 */
async function decide(data: CampaignDeckEditData): Promise<Decision> {
  const service = campaignService();
  const record = await service.load(data.runId);
  if (!record) return { kind: "failure", message: t("deckEdit.notFound") };
  const view = viewWithoutAttempt(record);
  const seat = view.seats.find((candidate) => candidate.seatNumber === data.seatNumber);
  if (!seat) return { kind: "failure", message: t("deckEdit.noSeat", { number: data.seatNumber }) };
  if (!campaignRecordOf(view.campaignId as string, view)) {
    return { kind: "failure", message: t("deckEdit.noContent", { box: view.campaignId as string }) };
  }
  if (frozenCardsOf(service, view, data.seatNumber)) {
    return { kind: "frozen", title: identityNameOf(seat.identityCardId as string) };
  }
  return { kind: "edit", record };
}

export function startDeckEditScreen(
  start: CampaignRouteStart<"mc-campaign-status-page", CampaignDeckEditData>,
): CampaignScreenView<"mc-campaign-status-page"> {
  const { scene, data, host } = start;
  /** The run is being written: Back, Try again and the pad take no input until it settles (a write must not race a hand-over). */
  const writing = new WriteGate();

  const goBack = (): void => {
    if (writing.busy) return;
    void host.navigate(() => requestScreenAsync(scene, data.returnTo.key, data.returnTo.data));
  };
  // The status screens (loading, a run that is gone, a load that failed) have one control; B and A leave through it.
  const status: StatusScreen = routedStatusScreen(start, {
    title: () => t("deckEdit.title"),
    back: goBack,
    retry: () => {
      if (writing.busy) return;
      status.show(LOADING);
      void load();
    },
  });

  const fail = (message: string, retry = false): void => status.show({ kind: "error", message, retry });

  /** Hands over to `key` through the host; a refused or failed hand-over shows an error with Try again, never a stuck Loading. */
  const handOver = async (scope: VisitScope, key: string, target: object): Promise<void> => {
    const accepted = await scope.navigate(() => requestScreenAsync(scene, key, target));
    // The scope was captured before the await: a refusal that arrives after Back and a reopened screen belongs to the old visit and says nothing.
    if (!accepted && !scope.signal.aborted) fail(t("deckEdit.failed"), true);
  };

  /**
   * The editing path, as one transaction (`transaction.ts`): the discard and the legacy opt-in migration in one write, compensated
   * if the hand-over is refused or the visit ended. The screen takes no input while the write is pending, and reports a compensation that
   * failed as its own error.
   */
  const edit = async (before: CampaignRecord, scope: VisitScope): Promise<void> => {
    const hold = writing.hold();
    try {
      const { result } = await runDeckEditTransaction({
        service: campaignService(),
        scope,
        before,
        targetOf: (current) => builderTargetOf(data, current),
        // Committed only once the editor is up: a fade that began is not the editor opening (`await-route-commit.ts`).
        open: (target) => {
          // A fresh object per open: it is this hand-over's identity from the preload to the router's commit, so only this
          // start settles the wait and a deadline can cancel exactly it (`await-route-commit.ts`).
          const handoff = { ...target };
          return requestAndAwaitCommit(
            () => requestScreenAsync(scene, SCENES.deckBuilder, handoff),
            SCENES.deckBuilder,
            { data: handoff },
          );
        },
      });
      if (result.status === "committed" || result.status === "cancelled" || scope.signal.aborted) return;
      const lost = result.status !== "skipped" && result.compensationErrors.length > 0;
      writing.release(hold);
      fail(lost ? t("deckEdit.rollbackFailed") : t("deckEdit.failed"), true);
    } finally {
      writing.release(hold);
    }
  };

  const load = async (): Promise<void> => {
    // Visit-scoped and latest-wins (`host.load`). The decision is read-only: nothing is written until it says this is the editing path.
    const scope = host.scope();
    const outcome = await scope.load("deck-edit", () => decide(data));
    if (outcome.status === "stale") return;
    // A storage or engine failure shows the error with Try again: the screen never sticks on Loading.
    if (outcome.status === "error") return fail(t("deckEdit.failed"), true);
    const decision = outcome.value;
    if (decision.kind === "failure") return fail(decision.message);
    if (decision.kind === "frozen") {
      return handOver(scope, SCENES.campaignFrozenDeck, {
        runId: data.runId,
        seatNumber: data.seatNumber,
        returnTo: data.returnTo,
        title: decision.title,
      });
    }
    return edit(decision.record, scope);
  };

  void load();
  return { paint: status.paint, focus: status.focus };
}
