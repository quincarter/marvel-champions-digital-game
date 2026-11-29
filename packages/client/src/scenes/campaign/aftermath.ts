/**
 * C05/C06 — Aftermath: folding a finished campaign game back into the log (docs/campaign-mode-design.md §7).
 *
 * Entered straight from Game over ("Continue the campaign ▸"). The whole screen is one page element over the canvas
 * (`views/aftermath/mc-aftermath-page`): it composes the Aftermath's elements (`components/aftermath/`), takes one typed model and
 * raises one typed event, `mc-aftermath` (`components/aftermath/aftermath.types.ts`). This scene is the thin owner: the shared
 * campaign host (`shared/campaign-host.ts`), the collection picker's search worker, Inspect, the model (`aftermath/page-model.ts`),
 * the fold (`aftermath/flow.ts`, which also holds the rules this screen follows) and navigation.
 *
 * The guided comic read of a page-based box is a simplified stage here: the beat's region of the page fitted whole, its caption and
 * lines, the fold's log tags and the step controls; the cinematic camera of the Phaser reader (tweens between panels, a slow pan
 * within a beat) is not carried over.
 */
import Phaser from "phaser";
import "@mc/ui";
import "../../views/aftermath/mc-aftermath-page/mc-aftermath-page.js";
import { AFTERMATH_EVENT, type AftermathEvent } from "../../components/aftermath/aftermath.types.js";
import type { CardId } from "@mc/content";
import { POOL_VERSION } from "../../content/pool.js";
import { campaignCardsById } from "../../content/campaign-pool.js";
import { surface } from "../../tokens.js";
import { cssOf } from "../../ui/theme.js";
import { fadeScreenIn, requestScreen } from "../../ui/transitions.js";
import {
  collectionPickerAspects,
  collectionPickerRows,
  collectionPickerSearchDocumentsOf,
} from "../../view/campaign-collection-picker-model.js";
import { CinematicDriver, drawComicReaderStep, SpotlightAutoPan } from "../../ui/comic-reader.js";
import { appSession } from "../../session.js";
import { comicReaderViewOf, nextComicBeat, prevComicBeat } from "../../view/comic-reader-model.js";
import { DeckSearchClient } from "../../view/deck-search-client.js";
import { leaveSummaryDestination } from "../../view/campaign-aftermath-model.js";
import { SCENES } from "../keys.js";
import { bindTextFieldEscape } from "../text-field-escape.js";
import { BriefingHints } from "./briefing/hints.js";
import { AftermathFlow } from "./aftermath/flow.js";
import { aftermathPageModelOf } from "./aftermath/page-model.js";
import { newAftermathState, type AftermathState } from "./aftermath/state.js";
import { searchKeyOf } from "./roster/search-key.js";
import { CampaignHost } from "./shared/campaign-host.js";
import type { CampaignAftermathData } from "./routes.js";

export class CampaignAftermathScene extends Phaser.Scene {
  #state: AftermathState = newAftermathState({ runId: "" });
  #flow!: AftermathFlow;
  #hints: BriefingHints | null = null;
  /** The caret is in the picker's field: the route stands aside while someone types. */
  #typing = false;
  /** Ranks the collection picker's cards for the query off the main thread. */
  readonly #search = new DeckSearchClient();
  /**
   * The comic summary's page and camera are the Phaser reader's (`ui/comic-reader.ts`), drawn into the canvas behind the host's
   * transparent stage: what it adds to the display list is replaced on every paint, and its tweens redraw only that.
   */
  #comicObjects: Phaser.GameObjects.GameObject[] = [];
  readonly #cinematic = new CinematicDriver(() => this.#paintComic());
  #spotPan: SpotlightAutoPan | null = null;
  #comicSeen: unknown = null;
  #searchDocsKey = "";
  readonly #host: CampaignHost<"mc-aftermath-page"> = new CampaignHost(this, {
    tag: "mc-aftermath-page",
    ready: () => this.#hints !== null,
    paint: (page, leases) => {
      this.#syncSearchDocuments();
      page.model = aftermathPageModelOf({ scene: this, state: this.#state, leases, glyph: this.#hints!.glyph("open") });
      // Once the page has settled, the reader draws into its stage.
      void this.#host.after(() => this.#paintComic());
    },
    hoverBlocked: () => this.#typing,
    route: () => ({
      blocked: () => this.scene.isActive(SCENES.inspect) || this.#typing || this.#state.busy,
      // The guided read is skippable (B, Start and View leave it for the next stop); a question still open is not. Elsewhere B just
      // drops focus, as it did before (a question still open cannot be backed out of).
      onCancel: () => (this.#comic() ? this.#leaveToNext() : this.#host.route.focusKey(null)),
      onView: () => (this.#comic() ? this.#leaveToNext() : undefined),
      onPause: () => (this.#comic() ? this.#leaveToNext() : this.#press(this.#primaryKey())),
      primary: () => this.#primaryKey(),
      // The collection picker: LB / RB step the aspect chips; the stick and the page keys scroll.
      onTab: (direction) => this.#stepAspect(direction),
      onScroll: (_dx, dy) => this.#scrollBy(dy),
      onPage: (direction) => this.#scrollBy(direction * (this.#host.element.scroller?.clientHeight ?? 0) * 0.85),
      onHomeEnd: (edge) => {
        const scroller = this.#host.element.scroller;
        if (scroller) scroller.scrollTop = edge === "home" ? 0 : scroller.scrollHeight;
      },
    }),
  });

  constructor() {
    super(SCENES.campaignAftermath);
  }

  init(data: CampaignAftermathData): void {
    this.#state = newAftermathState(data);
    this.#typing = false;
    this.#searchDocsKey = "";
  }

  create(): void {
    this.cameras.main.setBackgroundColor(cssOf(surface.ink.hex));
    const host = this.#host;
    host.open();
    this.#hints = new BriefingHints(this, () => host.draw());
    this.#spotPan = new SpotlightAutoPan(this, () => this.#paintComic());
    host.own(() => {
      this.#clearComic();
      this.#cinematic.destroy();
      this.#spotPan?.destroy();
      this.#spotPan = null;
      this.#hints?.dispose();
      this.#hints = null;
      this.#search.destroy();
    });
    // Before the route, so the press that puts the caret in the picker's search field is not also the one that takes it out.
    bindTextFieldEscape(
      this,
      () => {
        const field = host.alive ? host.element.picker?.field : null;
        return field ? { focused: field.focused ?? false, blur: () => field.blurInput?.() } : null;
      },
      () => this.scene.isActive(SCENES.inspect),
    );
    host.element.addEventListener(AFTERMATH_EVENT, (event) => this.#heard(event.detail));
    host.element.addEventListener("mc-search-focus", (event) => {
      this.#typing = event.detail.focused;
    });
    this.#flow = new AftermathFlow(
      this.#state,
      () => host.draw(),
      (key, data) => void host.navigate(() => requestScreen(this, key, data)),
      () => host.alive && !host.signal.aborted,
      () => this.#search.cancel(),
    );
    // Folding replays the finished game, which takes a phone a moment: the page says so rather than leave the screen black.
    void this.#flow.load();
    fadeScreenIn(this);
  }

  /** What the page said (a tap, or the focus route's click on a stop). */
  #heard(detail: AftermathEvent): void {
    const state = this.#state;
    // A fold in flight: a second tap must not act (a hold may still read a card).
    if (state.busy && detail.type !== "inspect") return;
    switch (detail.type) {
      case "pick":
        return this.#flow.pick(detail.seat, detail.cardId);
      case "decline":
        return this.#flow.pick(detail.seat, null);
      case "commit":
        return void (state.group?.dealtPerSeat || state.group?.collectionPick
          ? this.#flow.confirmSeat()
          : this.#flow.commit());
      case "next":
        // A tap while the camera is still settling skips ahead first, as the Phaser reader always did.
        if (this.#comic() && this.#cinematic.isSettling()) return this.#skipCamera();
        return this.#leaveToNext();
      case "comic":
        if (this.#cinematic.isSettling()) return this.#skipCamera();
        state.comicCurrent =
          detail.step === "next"
            ? nextComicBeat(state.comicCurrent, state.comicSteps.length)
            : prevComicBeat(state.comicCurrent);
        return this.#host.draw();
      case "aspect":
        state.pickerAspect = detail.aspect === "all" ? null : (detail.aspect as AftermathState["pickerAspect"]);
        return this.#host.draw();
      case "search":
        return this.#requestSearch(detail.value);
      case "inspect":
        return this.#inspectCard(detail.cardId);
      case "retry":
        return void this.#flow.retry();
      case "back":
        return this.#leaveToRun();
    }
  }

  /** Hands the search worker the picker's cards when the offered list changes, and re-asks the open query of the new list. */
  #syncSearchDocuments(): void {
    const group = this.#state.group;
    if (!group?.collectionPick) return;
    const optionIds = group.catalog.map((option) => option.cardId as string);
    const documents = collectionPickerSearchDocumentsOf(optionIds, campaignCardsById());
    const key = searchKeyOf(POOL_VERSION, documents);
    if (key === this.#searchDocsKey) return;
    this.#searchDocsKey = key;
    this.#search.setDocuments(documents, key);
    const text = this.#state.pickerText;
    // After this draw, not inside it: the answer draws again.
    if (text.trim() !== "") queueMicrotask(() => this.#host.alive && this.#requestSearch(text));
  }

  /** Asks the worker to rank the cards for the text; the picker draws when the newest answer arrives. An empty text clears at once. */
  #requestSearch(text: string): void {
    const state = this.#state;
    state.pickerText = text;
    if (text.trim() === "") {
      this.#search.cancel();
      state.pickerRanking = null;
      this.#host.draw();
      return;
    }
    this.#search.search(text, (ranked) => {
      if (!this.#host.alive || state.pickerText !== text) return;
      state.pickerRanking = new Map(ranked.map((r) => [r.id, r.score]));
      this.#host.draw();
    });
  }

  #clearComic(): void {
    for (const object of this.#comicObjects.splice(0)) object.destroy();
  }

  #skipCamera(): void {
    this.#cinematic.skipAhead();
    this.#paintComic();
  }

  /** Draws the current beat with the Phaser reader into the page's transparent stage (nothing outside the comic summary). */
  #paintComic(): void {
    this.#clearComic();
    const state = this.#state;
    const record = state.record;
    if (!this.#host.alive || !record || !this.#comic()) return;
    const stage = this.#host.element.comicStage;
    if (!stage) return;
    const rect = this.#host.region.rectOf(stage);
    if (rect.width <= 0 || rect.height <= 0) return;
    // A new read starts the camera from its own first framing.
    if (this.#comicSeen !== state.comicSteps) {
      this.#cinematic.reset();
      this.#comicSeen = state.comicSteps;
    }
    const view = comicReaderViewOf(
      state.comicSteps,
      state.comicCurrent,
      record.seats.map((seat) => seat.identityCardId),
    );
    const reducedMotion = appSession().settings.reducedMotion;
    const spotPan = this.#spotPan?.progressFor(view.step, { width: rect.width, height: rect.height }, reducedMotion);
    const before = this.children.list.length;
    drawComicReaderStep(
      this,
      rect,
      record.campaignId as string,
      view.step,
      () => this.#paintComic(),
      undefined,
      spotPan,
      { driver: this.#cinematic, reducedMotion },
    );
    this.#comicObjects = this.children.list.slice(before);
  }

  #comic(): boolean {
    return this.#state.phase === "summary" && this.#state.comicSteps.length > 0;
  }

  /** The one forward button of what is on screen right now: Next, Next issue, or Confirm. */
  #primaryKey(): string | null {
    const { phase } = this.#state;
    if (phase === "error" || phase === "loading") return null;
    if (this.#comic()) return "next";
    if (phase === "summary") return "next-issue";
    return "commit";
  }

  #press(key: string | null): void {
    if (key !== null) this.#host.stops.get(key)?.activate();
  }

  /** LB / RB on the collection picker: the previous or next aspect chip. */
  #stepAspect(direction: 1 | -1): void {
    const group = this.#state.group;
    if (!group?.collectionPick) return;
    const rows = collectionPickerRows(
      group.catalog.map((option) => option.cardId as string),
      campaignCardsById(),
    );
    const keys = ["picker-aspect:all", ...collectionPickerAspects(rows).map((aspect) => `picker-aspect:${aspect}`)];
    const current = `picker-aspect:${this.#state.pickerAspect ?? "all"}`;
    const at = Math.max(0, keys.indexOf(current));
    this.#press(keys[Math.min(keys.length - 1, Math.max(0, at + direction))] ?? null);
  }

  /** "On to issue #N ▸" (or the finale, past the last issue). */
  #leaveToNext(): void {
    const record = this.#state.record;
    if (!record || this.#state.busy) return;
    const finale = leaveSummaryDestination(record.status) === "finale";
    void this.#host.navigate(() =>
      requestScreen(this, finale ? SCENES.campaignFinale : SCENES.campaignOpener, { runId: record.id }),
    );
  }

  #leaveToRun(): void {
    const runId = this.#state.data.runId;
    void this.#host.navigate(() => requestScreen(this, SCENES.campaignRun, { runId }));
  }

  /** Y: the card in full. */
  #inspectCard(cardId: string): void {
    this.scene.launch(SCENES.inspect, { card: { cardId: cardId as CardId, face: { kind: "front" } } });
    this.scene.bringToTop(SCENES.inspect);
  }

  #scrollBy(top: number): void {
    this.#host.element.scroller?.scrollBy({ top });
  }
}
