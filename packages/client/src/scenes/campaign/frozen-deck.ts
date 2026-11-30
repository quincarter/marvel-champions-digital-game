/**
 * The frozen-deck screen (design tile 20, "Deck edit — Expert"): what `scenes/campaign/deck-edit.ts` shows in
 * place of the ordinary deck builder once MC16 p. 5's Expert Campaign freeze has locked a seat's deck. A read-only
 * summary — what's locked, what's still open (campaign cards), and when The Market next opens — never a second
 * legality engine: every verdict comes from `view/campaign-frozen-deck-model.ts`'s `frozenDeckModelOf`, itself
 * built on `campaignDeckEditModel`/`validateDeck`, the same functions the ordinary builder reads.
 *
 * The whole screen is one page element over the canvas (`views/frozen-deck/mc-frozen-deck-page`, mounted by the shared campaign host,
 * `shared/campaign-host.ts`): it composes the elements of `components/frozen-deck/`, takes one typed model (`frozen-deck/page-model.ts`)
 * and raises one typed event, `mc-frozen-deck`. This scene is the thin owner: the load, the focus route and navigation. A load that
 * fails, or a run that is gone, shows the message with Back (and Try again for a failure that could pass) instead of sticking.
 *
 * **A display screen writes nothing.** `deck-edit.ts` (which routes here) already discarded a composed attempt and folded the legacy
 * freeze opt-in into the run; this screen only reads, looking past a composed attempt in memory and reading the legacy opt-in too.
 * THE MARKET's own enabled state is `campaignService().previewNextChoice`: the next question, read-only, never stored.
 */
import Phaser from "phaser";
import type { AnyCard, CardId } from "@mc/content";
import { CAMPAIGNS } from "@mc/cards";
import { campaignCardsById, campaignPool } from "../../content/campaign-pool.js";
import { CAMPAIGN_RECORDS } from "../../campaign/campaign-service.js";
import type { CampaignRecord } from "../../engine/campaign-storage.js";
import { FROZEN_DECK_EVENT, type FrozenDeckEvent } from "../../components/frozen-deck/frozen-deck.types.js";
import { t } from "../../i18n/translate.js";
import { campaignService } from "../../session.js";
import { surface } from "../../tokens.js";
import { cssOf } from "../../ui/theme.js";
import { fadeScreenIn, requestScreenAsync } from "../../ui/transitions.js";
import { campaignDeckContextOf, campaignDeckEditModel } from "../../view/campaign-deck-edit-model.js";
import { frozenDeckModelOf, type FrozenDeckModel } from "../../view/campaign-frozen-deck-model.js";
import "../../views/frozen-deck/mc-frozen-deck-page/mc-frozen-deck-page.js";
import { SCENES } from "../keys.js";
import { BriefingHints } from "./briefing/hints.js";
import { frozenDeckPageModelOf } from "./frozen-deck/page-model.js";
import { CampaignHost } from "./shared/campaign-host.js";
import { frozenCardsOf, viewWithoutAttempt } from "./shared/read-only-record.js";
import type { CampaignFrozenDeckData } from "./routes.js";
import { LOADING, type StatusState } from "./status/status.js";

const cardOf = (id: string): AnyCard | undefined => campaignCardsById().get(id);

export class CampaignFrozenDeckScene extends Phaser.Scene {
  #data: CampaignFrozenDeckData | null = null;
  #model: FrozenDeckModel | null = null;
  #status: StatusState | null = LOADING;
  #campaignId = "";
  #hints: BriefingHints | null = null;
  readonly #host: CampaignHost<"mc-frozen-deck-page"> = new CampaignHost(this, {
    tag: "mc-frozen-deck-page",
    paint: (page, leases) => {
      page.model = frozenDeckPageModelOf({
        scene: this,
        leases,
        campaignId: this.#campaignId,
        heroName: this.#data?.title ?? null,
        status: this.#status,
        model: this.#model,
        glyphs: { back: this.#hints?.glyph("back") ?? null, done: this.#hints?.glyph("confirm") ?? null },
      });
    },
    // Start and A with nothing focused: Done (or Try again while the load failed).
    route: () => ({
      onCancel: () => this.#goBack(),
      onPage: (direction) => this.#scrollBy(direction * 400),
      onScroll: (_dx, dy) => this.#scrollBy(dy),
      primary: () => (this.#host.stops.has("done") ? "done" : this.#host.stops.has("retry") ? "retry" : "status-back"),
    }),
  });

  constructor() {
    super(SCENES.campaignFrozenDeck);
  }

  create(data: CampaignFrozenDeckData): void {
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
    host.element.addEventListener(FROZEN_DECK_EVENT, (event) => this.#heard(event.detail));
    host.draw();
    fadeScreenIn(this);
    void this.#load(data);
  }

  #heard(detail: FrozenDeckEvent): void {
    switch (detail.type) {
      case "back":
      case "done":
        return this.#goBack();
      case "market": {
        const data = this.#data;
        if (!data) return;
        return void this.#host.navigate(() => requestScreenAsync(this, SCENES.campaignBriefing, { runId: data.runId }));
      }
      case "retry": {
        const data = this.#data;
        if (!data) return;
        this.#status = LOADING;
        this.#host.draw();
        return void this.#load(data);
      }
    }
  }

  #goBack(): void {
    const data = this.#data;
    if (!data) return;
    void this.#host.navigate(() => requestScreenAsync(this, data.returnTo.key, data.returnTo.data));
  }

  #scrollBy(top: number): void {
    if (this.#host.alive) this.#host.element.scroller?.scrollBy({ top });
  }

  #fail(message: string, retry = false): void {
    this.#status = { kind: "error", message, retry };
    this.#host.draw();
  }

  async #load(data: CampaignFrozenDeckData): Promise<void> {
    // Visit-scoped and latest-wins (`CampaignHost.load`); the run is only read, nothing here writes it.
    const outcome = await this.#host.load("frozen-deck", () => this.#read(data));
    if (outcome.status === "stale") return;
    // A storage or engine failure shows the error with Try again: the screen never sticks on Loading.
    if (outcome.status === "error") return this.#fail(t("frozen.failed"), true);
    const result = outcome.value;
    if (result.kind === "failure") return this.#fail(result.message);
    if (result.kind === "unfrozen") {
      // The deck isn't (or is no longer) frozen — a stale link, or the freeze rule changed under this record. `deck-edit.ts` owns the real
      // branch; hand it straight back so it can route to the ordinary builder. A refused hand-over shows an error with Try again.
      const accepted = await this.#host.navigate(() =>
        requestScreenAsync(this, SCENES.campaignDeckEdit, {
          runId: data.runId,
          seatNumber: data.seatNumber,
          returnTo: data.returnTo,
        }),
      );
      if (!accepted && this.#host.alive) this.#fail(t("frozen.failed"), true);
      return;
    }
    this.#campaignId = result.campaignId;
    this.#model = result.model;
    this.#status = null;
    this.#host.draw();
  }

  async #read(data: CampaignFrozenDeckData): Promise<FrozenRead> {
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
}

/** What reading the run came to: the summary, a deck that is not frozen after all, or a message. */
type FrozenRead =
  | { readonly kind: "model"; readonly campaignId: string; readonly model: FrozenDeckModel }
  | { readonly kind: "unfrozen" }
  | { readonly kind: "failure"; readonly message: string };
