/**
 * C10/C10b/C10c — Dossier: the printed campaign log sheet, tabbed OVERVIEW / LOG / HEROES / ISSUES under the top bar
 * (Campaign - Desktop #12/#13/#14). Every number, note and citation comes from `view/campaign-dossier-model.ts` over the real
 * `CampaignRecord` and `CampaignDefinition`; Issues reuses `campaignRunModel`'s rows.
 *
 * The whole screen is one page element over the canvas (`views/dossier/mc-dossier-page`): it composes the Dossier's elements
 * (`components/dossier/`), takes one typed model and raises one typed event, `mc-dossier` (`components/dossier/dossier.types.ts`). This
 * scene is the thin owner: the shared campaign host (`shared/campaign-host.ts`), the load of the record, the model
 * (`dossier/page-model.ts`) and navigation. It only reads the campaign record: looking at the Dossier writes nothing.
 */
import Phaser from "phaser";
import "@mc/ui";
import "../../views/dossier/mc-dossier-page/mc-dossier-page.js";
import { DOSSIER_EVENT, type DossierEvent } from "../../components/dossier/dossier.types.js";
import { heroFaceDisplayName } from "../../view/hero-names.js";
import { campaignCardsById } from "../../content/campaign-pool.js";
import { storyFor } from "../../campaign/story.js";
import { appSession, campaignService } from "../../session.js";
import { surface } from "../../tokens.js";
import { cssOf } from "../../ui/theme.js";
import { fadeScreenIn, requestScreenAsync } from "../../ui/transitions.js";
import { campaignDossierLog, campaignDossierOverview } from "../../view/campaign-dossier-model.js";
import { campaignRunModel, lostAtLineOf } from "../../view/campaign-run-model.js";
import { SCENES } from "../keys.js";
import { BriefingHints } from "./briefing/hints.js";
import { dossierPageModelOf } from "./dossier/page-model.js";
import { readRun } from "./dossier/read-run.js";
import { TABS, newDossierState, type DossierState, type LoadedDossier } from "./dossier/state.js";
import { CampaignHost } from "./shared/campaign-host.js";
import type { CampaignDossierData, DossierTab } from "./routes.js";
import { routeUnfoldedGame } from "./unfolded-game-route.js";

const cardName = (id: string): string => campaignCardsById().get(id)?.name ?? id;
const cardTypeOf = (name: string): { readonly type: string } | undefined => {
  for (const card of campaignCardsById().values()) if (card.name === name) return { type: card.type };
  return undefined;
};
const heroNameOf = (identityCardId: string): string => {
  const card = campaignCardsById().get(identityCardId);
  return card && card.type === "hero_identity" ? heroFaceDisplayName(card) : identityCardId;
};

export class CampaignDossierScene extends Phaser.Scene {
  #state: DossierState = newDossierState({ runId: "" });
  #hints: BriefingHints | null = null;
  readonly #host: CampaignHost<"mc-dossier-page"> = new CampaignHost(this, {
    tag: "mc-dossier-page",
    ready: () => this.#hints !== null,
    paint: (page, leases) => {
      page.model = dossierPageModelOf({
        scene: this,
        state: this.#state,
        leases,
        glyphs: { back: this.#hints!.glyph("back"), edit: this.#hints!.glyph("open") },
      });
    },
    route: () => ({
      onCancel: () => this.#back(),
      blocked: () => this.scene.isActive(SCENES.inspect),
      // LB / RB (and the zone keys) step the tabs, wrapping at the ends.
      onTab: (direction) => {
        const at = TABS.indexOf(this.#state.tab);
        const next = TABS[(at + direction + TABS.length) % TABS.length];
        if (next && this.#state.loaded) this.#setTab(next);
      },
      // The right stick, Page Up / Down and Home / End scroll whichever column holds the focus.
      onScroll: (_dx, dy) => this.#scrollBy(dy),
      onPage: (direction) => this.#scrollBy(direction * (this.#scrollerNow()?.clientHeight ?? 0) * 0.85),
      onHomeEnd: (edge) => {
        const scroller = this.#scrollerNow();
        if (scroller) scroller.scrollTop = edge === "home" ? 0 : scroller.scrollHeight;
      },
      // Start and A with nothing focused: the Heroes tab's one action.
      primary: () => (this.#host.stops.has("edit-deck") ? "edit-deck" : null),
    }),
  });

  constructor() {
    super(SCENES.campaignDossier);
  }

  create(data: CampaignDossierData): void {
    this.cameras.main.setBackgroundColor(cssOf(surface.paper.hex));
    this.#state = newDossierState(data);
    const host = this.#host;
    host.open();
    this.#hints = new BriefingHints(this, () => host.draw());
    host.own(() => {
      this.#hints?.dispose();
      this.#hints = null;
    });
    host.element.addEventListener(DOSSIER_EVENT, (event) => this.#heard(event.detail));
    void this.#load(data);
    host.draw();
    fadeScreenIn(this);
  }

  /**
   * Loads the run under the host's visit-scoped `load` (the newest request wins; a visit that ended, or a Retry that superseded it,
   * reads nothing). The request's own signal goes to the unfolded-game resume, so a superseded request never resumes a game.
   */
  async #load(data: CampaignDossierData): Promise<void> {
    const state = this.#state;
    state.status = "loading";
    this.#host.draw();
    const outcome = await this.#host.load("run", (signal) => this.#fetch(data, signal));
    if (outcome.status === "stale") return;
    if (outcome.status === "error") {
      // A failed load says so and offers Retry (and Back, in the bar): never a blank or a stuck screen.
      state.status = "error";
      this.#host.draw();
      return;
    }
    const result = outcome.value;
    if (result.kind === "routed") return;
    if (result.kind === "refused") {
      state.status = "refused";
      this.#host.draw();
      return;
    }
    if (result.kind === "notFound") {
      state.status = "notFound";
      this.#host.draw();
      return;
    }
    appSession().music?.playInterlude(result.loaded.campaignId);
    state.loaded = result.loaded;
    if (!result.loaded.seatNumbers.includes(state.seatNumber)) state.seatNumber = result.loaded.seatNumbers[0] ?? 1;
    this.#host.draw();
  }

  /** Reads the record (and sends an unfolded finished game on to its Aftermath), then builds what the screen shows. */
  async #fetch(
    data: CampaignDossierData,
    signal: AbortSignal,
  ): Promise<
    | { readonly kind: "notFound" }
    | { readonly kind: "routed" }
    | { readonly kind: "refused" }
    | { readonly kind: "loaded"; readonly loaded: LoadedDossier }
  > {
    const service = campaignService();
    const host = this.#host;
    const read = await readRun(
      {
        load: (runId) => service.load(runId),
        route: (found, own) =>
          routeUnfoldedGame(this, found, {
            alive: () => host.alive && !own.aborted,
            navigate: host.navigate.bind(host),
            signal: own,
          }),
      },
      data.runId,
      signal,
    );
    if (read.kind !== "record") return read;
    const { record } = read;
    const definition = service.definitionFor(record);
    const withMeta = { ...record, name: record.name, box: record.box };
    const story = storyFor(record.campaignId as string);
    const firstPlayerSeat = record.seats.find((seat) => seat.seatNumber === 1) ?? record.seats[0];
    const firstPlayerName = firstPlayerSeat ? heroNameOf(firstPlayerSeat.identityCardId as string) : undefined;
    const overview = campaignDossierOverview(
      withMeta,
      definition,
      heroNameOf,
      cardName,
      cardTypeOf,
      story?.poolCopy,
      firstPlayerName,
    );
    const log = campaignDossierLog(record, definition, cardName, heroNameOf);
    const run = campaignRunModel(withMeta, definition, story, cardName);
    // "After issue #N" names the *last finished* issue, not the current/next one `run.issueNumber` tracks: the highest
    // 1-based position among nodes marked `completed`, in the definition's own printed order. Null on a fresh run.
    const completed = definition.graph.nodes
      .map((node, index) => (record.position.resolved[node.id] === "completed" ? index + 1 : null))
      .filter((n): n is number => n !== null);
    const seatNumbers = record.seats.map((seat) => seat.seatNumber);
    const loaded: LoadedDossier = {
      campaignName: record.name,
      box: record.box,
      campaignId: record.campaignId as string,
      issueNumber: run.issueNumber,
      totalIssues: run.totalIssues,
      lastCompletedNumber: completed.length > 0 ? Math.max(...completed) : null,
      lostLine: lostAtLineOf(
        record,
        definition.graph.nodes.map((node) => node.id),
      ),
      finishedRun: record.status !== "active",
      overview,
      log,
      issues: run.issues,
      seatNumbers,
      record,
      definition,
      heroes: new Map(),
    };
    return { kind: "loaded", loaded };
  }

  /** What the page said (a tap, or the focus route's click on a stop). */
  #heard(detail: DossierEvent): void {
    switch (detail.type) {
      case "back":
        return this.#back();
      case "retry":
        return void this.#load(this.#state.data);
      case "tab":
        return this.#setTab(detail.tab as DossierTab);
      case "seat":
        this.#state.seatNumber = detail.seat;
        return this.#host.draw();
      case "edit-deck":
        return this.#editDeck();
      case "issue":
        return this.#openIssue(detail.nodeId);
    }
  }

  #back(): void {
    // The cover of *this* run: without `runId` it is a fresh volume's cover ("Sign the roster"). A run that never loaded has no box
    // to show a cover for, so it goes back to the shelf.
    const campaignId = this.#state.loaded?.campaignId;
    if (!campaignId) this.#go(SCENES.campaignSaga);
    else this.#go(SCENES.campaignCover, { campaignId, runId: this.#state.data.runId });
  }

  /** The one way out of this screen: the host's requested-then-committed hand-over (a refused one gives the screen back). */
  #go(key: (typeof SCENES)[keyof typeof SCENES], data?: object): void {
    void this.#host.navigate(() => requestScreenAsync(this, key, data));
  }

  #setTab(tab: DossierTab): void {
    if (tab === this.#state.tab) return;
    this.#state.tab = tab;
    this.#host.draw();
    // The tabs share one scroller: a tab opens at its top, not wherever the last one was left.
    void this.#host.after(() => {
      const scroller = this.#host.element.scroller;
      if (scroller) scroller.scrollTop = 0;
    });
  }

  /** "EDIT <HERO>'S DECK" → the deck editor, returning to this seat's Heroes tab. */
  #editDeck(): void {
    const { runId } = this.#state.data;
    const seatNumber = this.#state.seatNumber;
    this.#go(SCENES.campaignDeckEdit, {
      runId,
      seatNumber,
      returnTo: { key: SCENES.campaignDossier, data: { runId, tab: "heroes", seatNumber } },
    });
  }

  #openIssue(nodeId: string): void {
    this.#go(SCENES.campaignIssue, { runId: this.#state.data.runId, nodeId });
  }

  /** The scroller that holds the focused control (the Heroes tab's columns scroll on their own), else the page's one. */
  #scrollerNow(): HTMLElement | null {
    return this.#host.alive ? this.#host.element.scrollerFor(this.#host.focusedElement()) : null;
  }

  #scrollBy(top: number): void {
    this.#scrollerNow()?.scrollBy({ top });
  }
}
