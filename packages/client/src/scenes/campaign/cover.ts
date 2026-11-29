/**
 * C01 — Campaign cover: the box's own cover page. Full-bleed villain art, the box's pitch, the roster and issue
 * progress, and the one CTA that reads the next issue (or signs the roster, for a fresh volume).
 *
 * The whole screen is one page element over the canvas (`views/cover/mc-cover-page`, mounted with `dom/element-region.ts`): it
 * composes the Cover's elements (`components/cover/`), takes one typed model and raises one typed event, `mc-cover`
 * (`components/cover/cover.types.ts`). The scene keeps the focus route, the key and pad glyphs, loading and navigation.
 *
 * All status/unlock/pips/labels come from `view/campaign-cover-model.ts`; this scene hands them over and wires presses.
 */
import Phaser from "phaser";
import "@mc/ui";
import "../../views/cover/mc-cover-page/mc-cover-page.js";
import type { McCoverPage } from "../../views/cover/mc-cover-page/mc-cover-page.js";
import { COVER_EVENT, type CoverEvent } from "../../components/cover/cover.types.js";
import { campaignDefinitionIn, campaignRecordOf } from "../../campaign/pack-campaigns.js";
import { campaignCardsById } from "../../content/campaign-pool.js";
import { cardDisplayName } from "../../view/hero-names.js";
import { surface } from "../../tokens.js";
import { campaignFrame } from "../../ui/campaign-chrome.js";
import { cssOf } from "../../ui/theme.js";
import { fadeScreenIn, goToScreen } from "../../ui/transitions.js";
import { campaignService } from "../../session.js";
import { coverModelOf, type CoverModel } from "../../view/campaign-cover-model.js";
import { isMarketPendingChoice } from "../../view/campaign-market-model.js";
import { wonStandardOf } from "../../view/campaign-saga-model.js";
import type { CampaignRecord } from "../../engine/campaign-storage.js";
import { FocusRoute, type FocusStop } from "../focus-route.js";
import { SCENES } from "../keys.js";
import { routeUnfoldedGame } from "./unfolded-game-route.js";
import { onArtChange, onLanguageChange } from "../../language-change.js";
import { domFocusRing } from "../../dom/dom-ring.js";
import { mountElement, type MountedElement } from "../../dom/element-region.js";
import { settleElements } from "../../dom/element-settle.js";
import { bindStopFocus, focusStopsOf } from "../../dom/element-stops.js";
import { PictureLeases } from "../../dom/picture-leases.js";
import { BriefingHints } from "./briefing/hints.js";
import { pressCover } from "./cover/actions.js";
import { coverPageModelOf } from "./cover/page-model.js";
import type { CampaignCoverData } from "./routes.js";

const cardOf = (id: string) => campaignCardsById().get(id);

const identityNameOf = (id: string): string => {
  const card = campaignCardsById().get(id);
  return card ? cardDisplayName(card) : id;
};

/** The order the focus walks the page's stops. */
const ORDER = ["back", "cta", "dossier", "issues", "market", "expert"];

export class CampaignCoverScene extends Phaser.Scene {
  #route: FocusRoute | null = null;
  #hints: BriefingHints | null = null;
  #page: MountedElement<McCoverPage> | null = null;
  #unbind: (() => void) | null = null;
  #leases = new PictureLeases();
  #stops = new Map<string, FocusStop>();
  #model: CoverModel | null = null;
  #runId: string | null = null;
  #campaignId = "";
  #alive = false;
  /** A one-shot, throwaway peek at whether the runner's very next question is Market-shaped: see `frozen-deck.ts`'s doc comment for why
   * `compose(record, [])` is safe to call here. Only computed for a box `model.market` says has a Market at all; false otherwise. */
  #marketOpenNow = false;
  #version = 0;

  constructor() {
    super(SCENES.campaignCover);
  }

  create(data: CampaignCoverData): void {
    this.cameras.main.setBackgroundColor(cssOf(surface.ink.hex));
    this.#alive = true;
    this.#leases = new PictureLeases();
    this.#stops = new Map();
    this.scale.on("resize", this.#compose, this);
    this.#hints = new BriefingHints(this, () => this.#compose());
    // A language switch (#390) reads the model's words again; a picture that resolves later draws in place.
    const offLanguage = onLanguageChange(() => {
      if (this.sys.isActive()) void this.#load();
    });
    const offArt = onArtChange(() => {
      if (this.sys.isActive()) this.#compose();
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.#alive = false;
      this.scale.off("resize", this.#compose, this);
      offLanguage();
      offArt();
      this.#unbind?.();
      this.#unbind = null;
      this.#hints?.dispose();
      this.#hints = null;
      this.#leases.dispose();
      this.#page = null;
      this.#route = null;
    });
    this.#route = new FocusRoute(this, {
      ring: domFocusRing,
      onCancel: () => goToScreen(this, SCENES.campaignSaga),
      // Start and A with nothing focused: the cover's one big button (Sign the roster, Read issue #N).
      primary: () => "cta",
      onScroll: (_dx, dy) => this.#page?.element.scrollBy({ top: dy }),
    });
    this.#campaignId = data.campaignId;
    this.#runId = data.runId ?? null;
    this.#model = null;
    this.#mount();
    void this.#load();
    fadeScreenIn(this);
  }

  #mount(): void {
    const { width, height } = this.scale.gameSize;
    const mounted = mountElement(this, "mc-cover-page", { x: 0, y: 0, width, height });
    this.#page = mounted;
    const { element } = mounted;
    this.#leases.watch(element);
    element.addEventListener(COVER_EVENT, (event) => this.#heard(event.detail));
    // A native button took focus (a screen reader, Tab): the route follows. A pointer press is the screen's own tap.
    let pressing = false;
    element.addEventListener(
      "pointerdown",
      () => {
        pressing = true;
        setTimeout(() => (pressing = false), 0);
      },
      true,
    );
    this.#unbind = bindStopFocus(element, (key) => {
      if (!pressing) this.#route?.focusKey(key);
    });
  }

  #heard(event: CoverEvent): void {
    if (this.#model) pressCover(this, event, this.#model, this.#runId, this.#marketOpenNow);
  }

  async #load(): Promise<void> {
    const [record, summaries] = await Promise.all([
      this.#runId ? campaignService().load(this.#runId) : Promise.resolve<CampaignRecord | null>(null),
      campaignService().storage.list(),
    ]);
    if (!this.sys.isActive()) return;
    if (record && (await routeUnfoldedGame(this, record))) return;
    const content = campaignRecordOf(this.#campaignId, record ?? undefined);
    const definition = campaignDefinitionIn(this.#campaignId, record ?? undefined);
    this.#model = coverModelOf({
      campaignId: this.#campaignId,
      boxCode: content?.boxCode ?? "",
      name: content?.name ?? this.#campaignId,
      record,
      definition,
      expertUnlocked: wonStandardOf(this.#campaignId, summaries),
      identityNameOf,
    });
    this.#marketOpenNow = false;
    if (record && this.#model.market) {
      const service = campaignService();
      const current = record.attempt ? await service.discardAttempt(record) : record;
      const nextNodeId = current.attempt?.nodeId ?? current.position.nextNodeId;
      const peeked = nextNodeId ? await service.compose(current, []) : null;
      if (!this.sys.isActive()) return;
      this.#marketOpenNow = peeked?.kind === "pending" && isMarketPendingChoice(peeked.choice, cardOf);
    }
    this.#compose();
  }

  /** Builds the page model and hands it to the page; then reads its stops once it has rendered. */
  #compose(): void {
    const page = this.#page;
    const model = this.#model;
    if (!this.#alive || !page || !model || !this.#hints) return;
    const version = ++this.#version;
    this.#leases.begin();
    const frame = campaignFrame(this);
    page.region.setRect({ x: 0, y: 0, width: frame.width, height: frame.height });
    page.element.model = coverPageModelOf(model, frame, this.#leases, {
      back: this.#hints.glyph("back"),
      cta: this.#hints.glyph("open"),
    });
    void settleElements(page.element).then(() => {
      this.#leases.end();
      if (this.#alive && version === this.#version) this.#syncStops();
    });
  }

  #syncStops(): void {
    const page = this.#page;
    if (!page) return;
    const all = focusStopsOf(page.element, (target) => page.region.rectOf(target));
    const order = ORDER.filter((key) => all.has(key));
    this.#stops = new Map(order.map((key) => [key, all.get(key)!]));
    this.#route?.set(order, this.#stops);
  }
}
