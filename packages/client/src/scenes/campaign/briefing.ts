/**
 * C08 - Briefing: composes the next issue's between-games setup (answering any question it asks), shows what happened automatically
 * and what the player still has to decide, shows the two decks, and starts the game.
 *
 * The whole screen is one page element over the canvas (`views/briefing/mc-briefing-page`, mounted with `dom/element-region.ts`): it
 * composes section and call elements (`components/briefing/`), takes one typed model and raises one typed event, `mc-briefing`
 * (`components/briefing/briefing.types.ts`). This scene is the thin owner: the shared campaign host (`shared/campaign-host.ts`: mount, render turns,
 * art leases, focus route, visit lifetime), Inspect, the model (`briefing/page-model.ts`, from the state `briefing/context.ts`), compose / answer / open / edit decks (`briefing/flow.ts`) and
 * navigation.
 */
import Phaser from "phaser";
import "@mc/ui";
import "../../views/briefing/mc-briefing-page/mc-briefing-page.js";
import { BRIEFING_EVENT, type BriefingDetail } from "../../components/briefing/briefing.types.js";
import { liveWatchDefault } from "../../platform/live-watch.js";
import { cssOf } from "../../ui/theme.js";
import { surface } from "../../tokens.js";
import { fadeScreenIn, requestScreenAsync } from "../../ui/transitions.js";
import type { CardId } from "@mc/content";
import { SCENES } from "../keys.js";
import { FORWARD_STOPS, briefingBusy, newBriefingState } from "./briefing/context.js";
import { BriefingFlow } from "./briefing/flow.js";
import { BriefingHints } from "./briefing/hints.js";
import { pageModelOf } from "./briefing/page-model.js";
import { CampaignHost } from "./shared/campaign-host.js";
import type { CampaignBriefingData } from "./routes.js";

export class CampaignBriefingScene extends Phaser.Scene {
  #state = newBriefingState({ runId: "" }, false);
  #flow!: BriefingFlow;
  #hints: BriefingHints | null = null;
  readonly #host: CampaignHost<"mc-briefing-page"> = new CampaignHost(this, {
    tag: "mc-briefing-page",
    ready: () => (this.#state.record !== null || this.#state.loadError !== null) && this.#hints !== null,
    paint: (page, leases) => {
      page.model = pageModelOf({
        scene: this,
        state: this.#state,
        leases,
        hints: this.#hints!,
        deckProblems: (record) => this.#flow.deckProblems(record),
      });
    },
    // The page order, the watch toggle after Open; nothing behind the "which deck?" chooser can be reached.
    arrange: (keys) => {
      const open = this.#state.seatPicker ? keys.filter((key) => key.startsWith("pick-")) : keys;
      return [...open.filter((key) => key !== "watch"), ...open.filter((key) => key === "watch")];
    },
    renderedEvent: "mc-briefing-rendered",
    hoverBlocked: () => this.#state.seatPicker,
    route: () => ({
      // B closes the "which deck?" chooser first, then leaves.
      onCancel: () => {
        if (this.#state.seatPicker) {
          this.#state.seatPicker = false;
          this.#host.draw();
        } else this.#back();
      },
      // No B or press while a game is being created, a deck attempt discarded or a mode saved: the shared store is busy.
      blocked: () => this.scene.isActive(SCENES.inspect) || briefingBusy(this.#state),
      onPage: (direction) => this.#scrollBy(direction * 400),
      onScroll: (_dx, dy) => this.#scrollBy(dy),
      onHomeEnd: (edge) => {
        const scroller = this.#scrollerNow();
        if (scroller) scroller.scrollTop = edge === "home" ? 0 : scroller.scrollHeight;
      },
      // Start and A with nothing focused: the screen one forward button (Open / Confirm), never an accept or decline.
      primary: () => (this.#state.seatPicker ? null : (FORWARD_STOPS.find((key) => this.#host.stops.has(key)) ?? null)),
    }),
  });

  constructor() {
    super(SCENES.campaignBriefing);
  }

  init(data: CampaignBriefingData): void {
    // The scene is reused: the toggle starts from the setting every time, not from the last visit's tick.
    this.#state = newBriefingState(data, liveWatchDefault());
  }

  create(): void {
    this.cameras.main.setBackgroundColor(cssOf(surface.paper.hex));
    const host = this.#host;
    host.open();
    this.#hints = new BriefingHints(this, () => host.draw());
    host.own(() => {
      this.#hints?.dispose();
      this.#hints = null;
    });
    this.game.events.on("mc-choice-toggle", this.#onInspectTake, this);
    host.own(() => this.game.events.off("mc-choice-toggle", this.#onInspectTake, this));
    host.element.addEventListener(BRIEFING_EVENT, (event) => this.#heard(event.detail));
    this.#flow = new BriefingFlow(this, this.#state, host.scope());
    void this.#flow.load();
    fadeScreenIn(this);
  }

  /** What the page said (a tap, or the focus route click on a stop). */
  #heard(detail: BriefingDetail): void {
    // Opening: a second tap must not act.
    if (this.#state.starting) return;
    switch (detail.type) {
      case "back":
        return this.#back();
      case "open":
        return void this.#flow.openIssue();
      case "retry":
        return this.#flow.retry();
      case "watch":
        this.#state.watchable = !this.#state.watchable;
        return this.#host.draw();
      case "edit-decks":
        return void this.#flow.editDecks(detail.seat);
      case "close-seat-picker":
        this.#state.seatPicker = false;
        return this.#host.draw();
      case "answer":
        return this.#flow.answer(detail.picked);
      case "toggle-easier":
        return void this.#flow.toggleEasierStart();
      case "set-mode":
        return void this.#flow.setIssueMode(detail.action);
      case "inspect":
        return this.#inspectCard(detail.cardId, detail.choice);
    }
  }

  #back(): void {
    void this.#host.navigate(() => requestScreenAsync(this, SCENES.campaignRun, { runId: this.#state.data.runId }));
  }

  #inspectCard(cardId: string, choice?: { readonly optionId: string; readonly label: string }): void {
    this.scene.launch(SCENES.inspect, {
      card: { cardId: cardId as CardId, face: { kind: "front" } },
      ...(choice ? { choice } : {}),
    });
  }

  /** A card chosen in the Inspect sheet ("Take this card") goes to the call, which opens its confirm step. */
  #onInspectTake(optionId: string): void {
    if (!this.sys.isActive()) return;
    this.#host.element.takeFromInspect(optionId);
  }

  /** The scroller that holds the focused control (the right pane's, the left column's, a call's list), else the first. */
  #scrollerNow(): HTMLElement | null {
    return this.#host.alive ? this.#host.element.scrollerFor(this.#host.focusedElement()) : null;
  }

  #scrollBy(top: number): void {
    this.#scrollerNow()?.scrollBy({ top });
  }
}
