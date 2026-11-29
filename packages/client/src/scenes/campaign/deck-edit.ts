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
import { LOADING, statusScreenOf } from "./status/status.js";

export class CampaignDeckEditScene extends Phaser.Scene {
  #data: CampaignDeckEditData | null = null;
  /** Latest wins: a retry starts a load that makes an older one still in flight do nothing. */
  #request = 0;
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
    const { signal } = this.#screen.host;
    const request = ++this.#request;
    const live = (): boolean => !signal.aborted && request === this.#request;
    try {
      await this.#open(data, live);
    } catch {
      // A storage or engine failure shows the error with Try again: the screen never sticks on Loading.
      if (live()) this.#fail(t("deckEdit.failed"), true);
    }
  }

  /** Hands over to `key` through the host; a refused or failed hand-over shows an error with Try again, never a stuck Loading. */
  async #handOver(key: string, data: object): Promise<void> {
    const accepted = await this.#screen.host.navigate(() => requestScreen(this, key, data));
    if (!accepted && this.#screen.host.alive) this.#fail(t("deckEdit.failed"), true);
  }

  async #open(data: CampaignDeckEditData, live: () => boolean): Promise<void> {
    const service = campaignService();
    const record = await service.load(data.runId);
    if (!live()) return;
    if (!record) return this.#fail(t("deckEdit.notFound"));

    // Decided first, read-only: nothing is written until this is known to be the editing path. A frozen deck, a missing seat and a Back
    // out of here leave the record, its composed attempt and its RNG exactly as they were (`shared/read-only-record.ts`).
    const view = viewWithoutAttempt(record);
    const viewSeat = view.seats.find((candidate) => candidate.seatNumber === data.seatNumber);
    if (!viewSeat) return this.#fail(t("deckEdit.noSeat", { number: data.seatNumber }));
    const viewContent = campaignRecordOf(view.campaignId as string, view);
    if (!viewContent) return this.#fail(t("deckEdit.noContent", { box: view.campaignId as string }));
    const identityOf = (identityCardId: string): string => {
      const identity = campaignPool().find((card) => (card.id as string) === identityCardId);
      return identity ? cardDisplayName(identity) : identityCardId;
    };
    if (frozenCardsOf(service, view, data.seatNumber)) {
      return this.#handOver(SCENES.campaignFrozenDeck, {
        runId: data.runId,
        seatNumber: data.seatNumber,
        returnTo: data.returnTo,
        title: identityOf(viewSeat.identityCardId as string),
      });
    }

    // The editing path. A composed attempt freezes the log's own snapshot; editing a deck under it would go stale the moment the
    // Briefing recomposes, so the attempt is thrown away first (campaign-service.ts's `discardAttempt`) and the Briefing composes the
    // issue again on the way back. A save from before the freeze opt-in moved off `localStorage` (`deck-freeze-choice.ts`) folds its
    // seat's legacy key into the record here — see `campaign-service.ts`'s doc comment.
    const discarded = record.attempt ? await service.discardAttempt(record) : record;
    if (!live()) return;
    const current = await service.migrateLegacyDeckFreezeOptIn(discarded);
    if (!live()) return;

    const seat = current.seats.find((candidate) => candidate.seatNumber === data.seatNumber);
    if (!seat) return this.#fail(t("deckEdit.noSeat", { number: data.seatNumber }));
    const content = campaignRecordOf(current.campaignId as string, current);
    if (!content) return this.#fail(t("deckEdit.noContent", { box: current.campaignId as string }));

    const definition = CAMPAIGNS[current.campaignId as string];
    const policy = deckFreezePolicyOf(current.campaignId as string);
    const optedIn = policy === "optional" && service.isDeckFreezeOptedIn(current, data.seatNumber);
    // Whether opting in *would* freeze right now (expert campaign, scenario 1 attempted) — shown as a standing
    // offer in the ordinary builder (MC27 p. 6's freeze is optional, so nothing chooses it for the player). Only
    // computed when the seat hasn't already opted in.
    const optionalFreezeEligible =
      policy === "optional" && !optedIn && definition
        ? frozenNonCampaignCardsOf(definition, current, data.seatNumber, true) !== null
        : false;
    const context = campaignDeckContextOf(content, current, data.seatNumber, {});
    const identityName = identityOf(seat.identityCardId as string);
    const title = t("deckEdit.seatTitle", { name: current.name, number: data.seatNumber, hero: identityName });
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
    const campaign: DeckBuilderCampaignData = {
      runId: data.runId,
      seatNumber: data.seatNumber,
      returnTo: data.returnTo,
      context,
      title,
      grants: seat.grants,
      ...(optionalFreezeEligible ? { optionalFreeze: { eligible: true as const } } : {}),
    };
    return this.#handOver(SCENES.deckBuilder, { deck, campaign });
  }
}
