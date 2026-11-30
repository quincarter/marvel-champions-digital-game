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
import { fadeScreenIn, requestScreen } from "../../ui/transitions.js";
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
import { runTransaction } from "./shared/transaction.js";
import type { CampaignRecord } from "../../engine/campaign-storage.js";
import { LOADING, statusScreenOf } from "./status/status.js";

export class CampaignDeckEditScene extends Phaser.Scene {
  #data: CampaignDeckEditData | null = null;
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
    this.cameras.main.setBackgroundColor(cssOf(surface.paper.hex));
    this.#screen.open();
    this.#screen.show(LOADING);
    fadeScreenIn(this);
    void this.#load(data);
  }

  #goBack(): void {
    const data = this.#data;
    if (!data) return;
    void this.#screen.host.navigate(() => requestScreen(this, data.returnTo.key, data.returnTo.data));
  }

  #retry(): void {
    if (!this.#data) return;
    this.#screen.show(LOADING);
    void this.#load(this.#data);
  }

  #fail(message: string, retry = false): void {
    this.#screen.show({ kind: "error", message, retry });
  }

  async #load(data: CampaignDeckEditData): Promise<void> {
    // Visit-scoped and latest-wins (`CampaignHost.load`). The decision is read-only: nothing is written until it says this is the editing path.
    const outcome = await this.#screen.host.load("deck-edit", () => this.#decide(data));
    if (outcome.status === "stale") return;
    // A storage or engine failure shows the error with Try again: the screen never sticks on Loading.
    if (outcome.status === "error") return this.#fail(t("deckEdit.failed"), true);
    const decision = outcome.value;
    if (decision.kind === "failure") return this.#fail(decision.message);
    if (decision.kind === "frozen") {
      return this.#handOver(SCENES.campaignFrozenDeck, {
        runId: data.runId,
        seatNumber: data.seatNumber,
        returnTo: data.returnTo,
        title: decision.title,
      });
    }
    return this.#edit(data, decision.record);
  }

  /** Hands over to `key` through the host; a refused or failed hand-over shows an error with Try again, never a stuck Loading. */
  async #handOver(key: string, data: object): Promise<void> {
    const accepted = await this.#screen.host.navigate(() => requestScreen(this, key, data));
    if (!accepted && this.#screen.host.alive) this.#fail(t("deckEdit.failed"), true);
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
   * The editing path, as one transaction (`shared/transaction.ts`). A composed attempt freezes the log's own snapshot; editing a deck under it
   * would go stale the moment the Briefing recomposes, so the attempt is thrown away first (`discardAttempt`), and a save from before the
   * freeze opt-in moved off `localStorage` folds its seat's legacy key into the run (`migrateLegacyDeckFreezeOptIn`). If the hand-over to the
   * deck editor is refused, the run is put back as it was and the screen shows an error with Try again.
   */
  async #edit(data: CampaignDeckEditData, before: CampaignRecord): Promise<void> {
    const service = campaignService();
    const result = await runTransaction({
      apply: async () => {
        const discarded = before.attempt ? await service.discardAttempt(before) : before;
        // The legacy keys stay until the hand-over is committed: a refused one restores the run and the preference is still there.
        return service.migrateLegacyDeckFreezeOptIn(discarded, { keepLegacy: true });
      },
      proceed: async (current) => {
        const target = this.#builderTarget(data, current);
        if (!target) return false;
        return this.#screen.host.navigate(() => requestScreen(this, SCENES.deckBuilder, target));
      },
      rollback: async () => {
        // The store goes back to what it held before the writes; a failure here is reported below, never swallowed.
        await service.storage.put(before);
      },
      alive: () => this.#screen.host.alive && !this.#screen.host.signal.aborted,
    });
    if (result.status === "committed" || result.status === "cancelled") {
      service.clearMigratedLegacyDeckFreezeOptIns(result.value);
      return;
    }
    this.#fail(t("deckEdit.failed"), true);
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
