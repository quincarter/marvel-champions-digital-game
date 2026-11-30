/**
 * Between-issue deck editing (MC10 p. 3; docs/campaign-mode-design.md §8): a seat's identity is locked for the
 * whole campaign, but the player may change aspects and the rest of the deck's contents. There is no dedicated
 * design tile for this step — it reuses the in-app deck builder (`../deck-builder.ts`) rather than a second card
 * grid, filter rail and pool list, handing it a campaign mode via `DeckBuilderCampaignData`.
 *
 * This scene's own job is thin, on purpose: load the run, discard a composed-but-unplayed attempt (a deck can't
 * change under a composed issue — the Briefing recomposes on return), assemble the `CampaignDeckContext`
 * (`campaignDeckContextOf`) and a starting `Deck` from the seat's stored `DeckContents`, then hand off to
 * `SCENES.deckBuilder`. It never judges the deck itself — `campaignDeckEditModel`/`validateDeck`, read inside the
 * builder, own every verdict.
 *
 * What it shows while it works is the campaign status page (`status/status.ts`): a wait, or an error with Back (and Try again when
 * a storage or engine failure could pass), so it never sticks on a blank screen.
 *
 * **Once the deck is frozen (MC16 p. 5), this hands off to `SCENES.campaignFrozenDeck` instead** — a read-only
 * summary (design tile 20) in place of the builder. The branch reads `frozenNonCampaignCardsOf`'s own result, not
 * `current.campaignId`: any future box whose `DECK_FREEZE_POLICY` marks it `"mandatory"` gets this same swap for
 * free, the way `isMarketPendingChoice` (`campaign-market-model.ts`) detects its own screen by shape.
 */
import Phaser from "phaser";
import { deckId, type Deck } from "@mc/content";
import { CAMPAIGNS } from "@mc/cards";
import { surface } from "../../tokens.js";
import { cssOf } from "../../ui/theme.js";
import { fadeScreenIn, requestScreenAsync } from "../../ui/transitions.js";
import { campaignRecordOf } from "../../campaign/pack-campaigns.js";
import { campaignService } from "../../session.js";
import { t } from "../../i18n/translate.js";
import {
  campaignDeckContextOf,
  deckFreezePolicyOf,
  frozenNonCampaignCardsOf,
} from "../../view/campaign-deck-edit-model.js";
import { campaignPool } from "../../content/campaign-pool.js";
import { cardDisplayName } from "../../view/hero-names.js";
import { SCENES } from "../keys.js";
import type { DeckBuilderCampaignData } from "../deck-builder.js";
import type { CampaignDeckEditData } from "./routes.js";
import { viewWithoutAttempt, frozenCardsOf } from "./shared/read-only-record.js";
import { runDeckEditTransaction } from "./deck-edit/transaction.js";
import type { VisitScope } from "./shared/campaign-host.js";
import { WriteGate } from "./deck-edit/write-gate.js";
import type { CampaignRecord } from "../../engine/campaign-storage.js";
import { LOADING, statusScreenOf } from "./status/status.js";

export class CampaignDeckEditScene extends Phaser.Scene {
  #data: CampaignDeckEditData | null = null;
  /** The run is being written: Back, Try again and the pad take no input until it settles (a write must not race a hand-over). */
  readonly #writing = new WriteGate();
  // The status screens (loading, a run that is gone, a load that failed) have one control; B and A leave through it.
  readonly #screen = statusScreenOf(this, {
    title: () => t("deckEdit.title"),
    back: () => this.#goBack(),
    retry: () => this.#retry(),
  });

  constructor() {
    super(SCENES.campaignDeckEdit);
  }

  create(data: CampaignDeckEditData): void {
    this.#data = data;
    // A scene object is reused: a hold of an older visit (a committed edit never released it) must not block this one.
    this.#writing.reset();
    this.cameras.main.setBackgroundColor(cssOf(surface.paper.hex));
    this.#screen.open();
    this.#screen.show(LOADING);
    fadeScreenIn(this);
    void this.#load(data);
  }

  #goBack(): void {
    const data = this.#data;
    if (!data || this.#writing.busy) return;
    void this.#screen.host.navigate(() => requestScreenAsync(this, data.returnTo.key, data.returnTo.data));
  }

  #retry(): void {
    if (!this.#data || this.#writing.busy) return;
    this.#screen.show(LOADING);
    void this.#load(this.#data);
  }

  #fail(message: string, retry = false): void {
    this.#screen.show({ kind: "error", message, retry });
  }

  async #load(data: CampaignDeckEditData): Promise<void> {
    // Visit-scoped and latest-wins (`CampaignHost.load`). The decision is read-only: nothing is written until it says this is the editing path.
    const scope = this.#screen.host.scope();
    const outcome = await scope.load("deck-edit", () => this.#decide(data));
    if (outcome.status === "stale") return;
    // A storage or engine failure shows the error with Try again: the screen never sticks on Loading.
    if (outcome.status === "error") return this.#fail(t("deckEdit.failed"), true);
    const decision = outcome.value;
    if (decision.kind === "failure") return this.#fail(decision.message);
    if (decision.kind === "frozen") {
      return this.#handOver(scope, SCENES.campaignFrozenDeck, {
        runId: data.runId,
        seatNumber: data.seatNumber,
        returnTo: data.returnTo,
        title: decision.title,
      });
    }
    return this.#edit(data, decision.record, scope);
  }

  /** Hands over to `key` through the host; a refused or failed hand-over shows an error with Try again, never a stuck Loading. */
  async #handOver(scope: VisitScope, key: string, data: object): Promise<void> {
    const accepted = await scope.navigate(() => requestScreenAsync(this, key, data));
    // The scope was captured before the await: a refusal that arrives after Back and a reopened screen belongs to the old visit and says nothing.
    if (!accepted && !scope.signal.aborted) this.#fail(t("deckEdit.failed"), true);
  }

  /**
   * Read-only: which way this goes. A frozen deck, a missing seat and a Back out of here leave the record, its composed attempt and its RNG
   * exactly as they were (`shared/read-only-record.ts`).
   */
  async #decide(data: CampaignDeckEditData): Promise<Decision> {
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

  /**
   * The editing path, as one transaction (`deck-edit/transaction.ts`): the discard and the legacy opt-in migration in one write, compensated
   * if the hand-over is refused or the visit ended. The scene takes no input while the write is pending, and reports a compensation that
   * failed as its own error.
   */
  async #edit(data: CampaignDeckEditData, before: CampaignRecord, scope: VisitScope): Promise<void> {
    const hold = this.#writing.hold();
    try {
      const { result } = await runDeckEditTransaction({
        service: campaignService(),
        scope,
        before,
        targetOf: (current) => this.#builderTarget(data, current),
        open: (target) => requestScreenAsync(this, SCENES.deckBuilder, target),
      });
      if (result.status === "committed" || result.status === "cancelled" || scope.signal.aborted) return;
      const lost = result.status !== "skipped" && result.compensationErrors.length > 0;
      this.#writing.release(hold);
      this.#fail(lost ? t("deckEdit.rollbackFailed") : t("deckEdit.failed"), true);
    } finally {
      this.#writing.release(hold);
    }
  }

  /** What the deck builder is opened with, from the record as edited, or null when the seat or the box cannot be read. */
  #builderTarget(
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
    // Whether opting in *would* freeze right now (expert campaign, scenario 1 attempted) — shown as a standing offer in the ordinary
    // builder (MC27 p. 6's freeze is optional, so nothing chooses it for the player). Only computed when the seat hasn't already opted in.
    const optionalFreezeEligible =
      policy === "optional" && !optedIn && definition
        ? frozenNonCampaignCardsOf(definition, current, data.seatNumber, true) !== null
        : false;
    const identityName = identityNameOf(seat.identityCardId as string);
    const deck: Deck = {
      id: deckId(`campaign-${current.id}-seat-${data.seatNumber}`),
      name: `${current.name} — ${identityName}`,
      identityCardId: seat.deck.identityCardId,
      aspects: seat.deck.aspects,
      cards: seat.deck.cards,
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
        context: campaignDeckContextOf(content, current, data.seatNumber, {}),
        title: t("deckEdit.seatTitle", { name: current.name, number: data.seatNumber, hero: identityName }),
        grants: seat.grants,
        ...(optionalFreezeEligible ? { optionalFreeze: { eligible: true as const } } : {}),
      },
    };
  }
}

const identityNameOf = (identityCardId: string): string => {
  const identity = campaignPool().find((card) => (card.id as string) === identityCardId);
  return identity ? cardDisplayName(identity) : identityCardId;
};

/** What reading the run decided: a message, a frozen deck (read-only summary), or the editing path (with the record as read). */
type Decision =
  | { readonly kind: "failure"; readonly message: string }
  | { readonly kind: "frozen"; readonly title: string }
  | { readonly kind: "edit"; readonly record: CampaignRecord };
