/**
 * The Market: reached from Briefing (`briefing.ts`) whenever the between-games composer hits a Market-shaped pending choice
 * (`view/campaign-market-model.ts`'s `isMarketPendingChoice`): the "spend units to add a card from The Market" step MC16 p. 5 prints,
 * wherever a later campaign's own currency-priced choice lands in its graph. Nothing here reads `campaignId`: the redirect out of
 * Briefing and everything this screen draws is driven by the shape of the choice the engine actually asked.
 *
 * The whole screen is one page element over the canvas (`views/market/mc-market-page`): it composes the Market's elements
 * (`components/market/`), takes one typed model and raises one typed event, `mc-market` (`components/market/market.types.ts`). This
 * scene is the thin owner: the shared campaign host (`shared/campaign-host.ts`), Inspect, the model (`market/page-model.ts`), the
 * conversation with the campaign service (`market/flow.ts`) and navigation. How the visit bounces between Briefing and this screen,
 * and how a cart is checked out, is in `market/flow.ts`.
 *
 * Layouts (#175, the owner's mockups of 2026-10-16): phone (wallets and chips pinned, one scrolling column), phone held sideways
 * (wallets and chips in a left pane, the tiers in two columns), an upright tablet (art and the printed line across the top, then
 * the pinned header over a two-column list) and a tablet on its side or desktop (art | wallets, chips and the list | This visit).
 */
import Phaser from "phaser";
import "@mc/ui";
import "../../views/market/mc-market-page/mc-market-page.js";
import { MARKET_EVENT, type MarketEvent } from "../../components/market/market.types.js";
import type { CardId } from "@mc/content";
import { surface } from "../../tokens.js";
import { cssOf } from "../../ui/theme.js";
import { fadeScreenIn, requestScreenAsync } from "../../ui/transitions.js";
import { SCENES } from "../keys.js";
import { BriefingHints } from "./briefing/hints.js";
import { MarketFlow } from "./market/flow.js";
import { afterIssueOf, marketPageModelOf } from "./market/page-model.js";
import { newMarketState, type MarketState } from "./market/state.js";
import { CampaignHost, type VisitScope } from "./shared/campaign-host.js";
import type { CampaignMarketData } from "./routes.js";

export class CampaignMarketScene extends Phaser.Scene {
  #state: MarketState = newMarketState({ runId: "", answers: [] });
  #flow!: MarketFlow;
  #hints: BriefingHints | null = null;
  readonly #host: CampaignHost<"mc-market-page"> = new CampaignHost(this, {
    tag: "mc-market-page",
    ready: () => this.#hints !== null,
    paint: (page, leases) => {
      page.model = marketPageModelOf({
        scene: this,
        state: this.#state,
        leases,
        glyphs: {
          back: this.#hints!.glyph("back"),
          done: this.#hints!.glyph("open"),
          add: this.#hints!.glyph("activate"),
          inspect: this.#hints!.glyph("inspect"),
          cancel: this.#hints!.glyph("cancel"),
        },
      });
    },
    // Behind the receipt sheet nothing but its Close can be reached.
    arrange: (keys) => (this.#state.receiptOpen ? keys.filter((key) => key === "receipt-close") : keys),
    hoverBlocked: () => this.#state.receiptOpen,
    route: () => ({
      // B: close the receipt, then take back what is in the cart, then leave (the pending purchase goes first).
      onCancel: () => this.#cancel(),
      blocked: () => this.scene.isActive(SCENES.inspect),
      onPage: (direction) => this.#scrollBy(direction * (this.#scrollerNow()?.clientHeight ?? 0) * 0.85),
      onHomeEnd: (edge) => {
        const scroller = this.#scrollerNow();
        if (scroller) scroller.scrollTop = edge === "home" ? 0 : scroller.scrollHeight;
      },
      // LB / RB step the price tiers, as the chips do.
      onTab: (direction) => this.#stepTier(direction),
      // X (G) is the "only what I can afford" filter.
      onToggle: () => this.#toggleAffordable(),
      // Start finishes shopping; with the receipt open it closes the sheet.
      onPause: () => (this.#state.receiptOpen ? this.#setReceipt(false) : void this.#flow.checkout()),
      onScroll: (_dx, dy) => this.#scrollBy(dy),
      // The legend rides on the focused card.
      onFocusChange: (key) => {
        if (this.#host.alive) this.#host.element.focusedStop = key ?? "";
      },
    }),
  });

  constructor() {
    super(SCENES.campaignMarket);
  }

  init(data: CampaignMarketData): void {
    this.#state = newMarketState(data);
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
    host.element.addEventListener(MARKET_EVENT, (event) => this.#heard(event.detail));
    const scope = host.scope();
    this.#flow = new MarketFlow(this.#state, () => scope.draw(), {
      load: (key, run) => scope.load(key, run),
      leave: (to) => this.#leaveTo(to, scope),
      alive: () => !scope.signal.aborted,
    });
    void this.#flow.load();
    fadeScreenIn(this);
  }

  /** What the page said (a tap, or the focus route's click on a stop). */
  #heard(detail: MarketEvent): void {
    switch (detail.type) {
      case "back":
        return this.#back();
      case "retry":
        return void this.#flow.retry();
      case "toggle":
        return this.#flow.toggleCart(detail.cardId, detail.price);
      case "jump":
        if (this.#state.receiptOpen) return;
        this.#host.element.jumpTo(detail.price);
        return;
      case "affordable":
        return this.#toggleAffordable();
      case "receipt":
        return this.#setReceipt(detail.open);
      case "done":
        return void this.#flow.checkout();
      case "inspect":
        return this.#inspectCard(detail.cardId, detail.note);
    }
  }

  /**
   * Hands the flow back to Briefing with whatever this visit has decided so far (`market/flow.ts`), or to the shelf if the run is gone.
   * Answers whether the hand-over was accepted; a refused one gives the screen back with Retry, and only for the visit that asked.
   */
  async #leaveTo(to: "briefing" | "saga", scope: VisitScope): Promise<boolean> {
    const state = this.#state;
    const { signal } = scope;
    const record = state.record;
    const { answers, data } = state;
    const went = await scope.navigate(() =>
      to === "saga" || !record
        ? requestScreenAsync(this, SCENES.campaignSaga)
        : requestScreenAsync(this, SCENES.campaignBriefing, {
            runId: record.id,
            answers,
            ...(data.replaySeed === undefined ? {} : { replaySeed: data.replaySeed }),
          }),
    );
    // Only this visit's own refusal counts: a reopened scene is a new visit with its own state.
    if (!went && !signal.aborted && state === this.#state) {
      state.status = "error";
      state.busy = false;
      this.#host.draw();
    }
    return went;
  }

  /** Back to the issue whose victory paid for this visit. Not while a compose or a checkout is under way. */
  #back(): void {
    const record = this.#state.record;
    // Nothing loaded (a failed or slow first load): Back goes to the shelf, never nowhere.
    if (!record) {
      void this.#host.navigate(() => requestScreenAsync(this, SCENES.campaignSaga));
      return;
    }
    if (this.#state.busy) return;
    const { previousNodeId } = afterIssueOf(this.#state);
    void this.#host.navigate(() =>
      previousNodeId
        ? requestScreenAsync(this, SCENES.campaignIssue, { runId: record.id, nodeId: previousNodeId })
        : requestScreenAsync(this, SCENES.campaignRun, { runId: record.id }),
    );
  }

  #cancel(): void {
    const state = this.#state;
    if (state.receiptOpen) this.#setReceipt(false);
    else if (state.cart.length > 0 && !state.busy) {
      state.cart = [];
      this.#host.draw();
    } else this.#back();
  }

  #setReceipt(open: boolean): void {
    this.#state.receiptOpen = open;
    this.#host.draw();
  }

  #toggleAffordable(): void {
    if (this.#state.receiptOpen) return;
    this.#state.onlyAffordable = !this.#state.onlyAffordable;
    this.#host.draw();
    void this.#host.after(() => {
      const shelf = this.#host.element.scroller;
      if (shelf) shelf.scrollTop = 0;
    });
  }

  /** LB / RB: the previous or next price tier, with focus on its first card. */
  #stepTier(direction: 1 | -1): void {
    if (this.#state.receiptOpen) return;
    const first = this.#host.element.stepTier(direction, this.#host.route.focused == null);
    if (first !== null) this.#host.route.focusKey(first);
  }

  /** The card's full sheet (Inspect), with why it cannot be bought when it cannot. */
  #inspectCard(cardId: string, note: string): void {
    this.scene.launch(SCENES.inspect, {
      card: { cardId: cardId as CardId, face: { kind: "front" } },
      ...(note ? { note } : {}),
    });
    this.scene.bringToTop(SCENES.inspect);
  }

  #scrollerNow(): HTMLElement | null {
    return this.#host.alive ? this.#host.element.scrollerFor(this.#host.focusedElement()) : null;
  }

  #scrollBy(top: number): void {
    this.#scrollerNow()?.scrollBy({ top });
  }
}
