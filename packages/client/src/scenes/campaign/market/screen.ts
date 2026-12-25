/**
 * The Market screen of one visit: the model, the page's `mc-market` presses, the focus rules (B, LB / RB tiers, X, Start, the
 * receipt sheet), Inspect and the navigation, over the conversation with the campaign service in `flow.ts`. The routed page
 * (`views/market/mc-market-route`) draws what `paint` sets; `scenes/campaign/market.ts` is only the scene identity.
 */
import type { CardId } from "@mc/content";
import { MARKET_EVENT, type MarketEvent } from "../../../components/market/market.types.js";
import { requestScreenAsync } from "../../../ui/transitions.js";
import "../../../views/market/mc-market-page/mc-market-page.js";
import { SCENES } from "../../keys.js";
import type { CampaignMarketData } from "../routes.js";
import type { CampaignRouteStart, CampaignScreenView } from "../shared/campaign-screen-host.js";
import { MarketFlow } from "./flow.js";
import { greetKeeper } from "./keeper-model.js";
import { afterIssueOf, marketPageModelOf, viewOf } from "./page-model.js";
import { newMarketState } from "./state.js";

export function startMarketScreen(
  start: CampaignRouteStart<"mc-market-page", CampaignMarketData>,
): CampaignScreenView<"mc-market-page"> {
  const { scene, data, host, screen, hints } = start;
  const state = newMarketState(data);

  host.own(() => screen.stopOwn(SCENES.inspect));

  /**
   * Hands the flow back to Briefing with whatever this visit has decided so far (`market/flow.ts`), or to the shelf if the run is gone.
   * Answers whether the hand-over was accepted; a refused one gives the screen back with Retry, and only for the visit that asked.
   */
  const leaveTo = async (to: "briefing" | "saga"): Promise<boolean> => {
    const { signal } = host;
    const { record, answers } = state;
    const went = await host.navigate(() =>
      to === "saga" || !record
        ? requestScreenAsync(scene, SCENES.campaignSaga)
        : requestScreenAsync(scene, SCENES.campaignBriefing, {
            runId: record.id,
            answers,
            ...(data.replaySeed === undefined ? {} : { replaySeed: data.replaySeed }),
          }),
    );
    if (!went && !signal.aborted) {
      state.status = "error";
      state.busy = false;
      host.draw();
    }
    return went;
  };

  const flow = new MarketFlow(state, () => host.draw(), {
    load: (key, run) => host.load(key, run),
    leave: leaveTo,
    alive: () => !host.signal.aborted,
  });

  /** Back to the issue whose victory paid for this visit. Not while a compose or a checkout is under way. */
  const back = (): void => {
    const record = state.record;
    // Nothing loaded (a failed or slow first load): Back goes to the shelf, never nowhere.
    if (!record) {
      void host.navigate(() => requestScreenAsync(scene, SCENES.campaignSaga));
      return;
    }
    if (state.busy) return;
    const { previousNodeId } = afterIssueOf(state);
    void host.navigate(() =>
      previousNodeId
        ? requestScreenAsync(scene, SCENES.campaignIssue, { runId: record.id, nodeId: previousNodeId })
        : requestScreenAsync(scene, SCENES.campaignRun, { runId: record.id }),
    );
  };

  const setReceipt = (open: boolean): void => {
    state.receiptOpen = open;
    host.draw();
  };

  /** B: close the receipt, then take back what is in the cart, then leave (the pending purchase goes first). */
  const cancel = (): void => {
    if (state.receiptOpen) setReceipt(false);
    else if (state.cart.length > 0 && !state.busy) {
      state.cart = [];
      host.draw();
    } else back();
  };

  const toggleAffordable = (): void => {
    if (state.receiptOpen) return;
    state.onlyAffordable = !state.onlyAffordable;
    host.draw();
    void host.after(() => {
      const shelf = host.element.scroller;
      if (shelf) shelf.scrollTop = 0;
    });
  };

  /** LB / RB: the previous or next price tier, with focus on its first card. */
  const stepTier = (direction: 1 | -1): void => {
    if (state.receiptOpen) return;
    const first = host.element.stepTier(direction, host.route.focused == null);
    if (first !== null) host.route.focusKey(first);
  };

  /** The card's full sheet (Inspect), with why it cannot be bought when it cannot. */
  const inspectCard = (cardId: string, note: string): void => {
    screen.launch(SCENES.inspect, {
      card: { cardId: cardId as CardId, face: { kind: "front" } },
      ...(note ? { note } : {}),
    });
  };

  const scrollerNow = (): HTMLElement | null => (host.alive ? host.element.scrollerFor(host.focusedElement()) : null);
  const scrollBy = (top: number): void => scrollerNow()?.scrollBy({ top });

  /** What the page said (a tap, or the focus route's click on a stop). */
  const heard = (detail: MarketEvent): void => {
    switch (detail.type) {
      case "back":
        return back();
      case "retry":
        return void flow.retry();
      case "toggle":
        return flow.toggleCart(detail.cardId, detail.price);
      case "jump":
        if (state.receiptOpen) return;
        host.element.jumpTo(detail.price);
        return;
      case "affordable":
        return toggleAffordable();
      case "receipt":
        return setReceipt(detail.open);
      case "done":
        return void flow.checkout();
      case "inspect":
        return inspectCard(detail.cardId, detail.note);
    }
  };

  host.element.addEventListener(MARKET_EVENT, (event) => heard(event.detail));
  void flow.load();

  return {
    paint: (page, leases, frame) => {
      // The keeper greets a new shopper before the page is built, so building it changes nothing.
      const view = viewOf(state);
      if (view) greetKeeper(state, view, afterIssueOf(state));
      page.model = marketPageModelOf({
        frame,
        state,
        leases,
        glyphs: {
          back: hints.glyph("back"),
          done: hints.glyph("open"),
          add: hints.glyph("activate"),
          inspect: hints.glyph("inspect"),
          cancel: hints.glyph("cancel"),
        },
      });
    },
    renderedEvent: "mc-market-rendered",
    // Behind the receipt sheet nothing but its Close can be reached.
    arrange: (keys) => (state.receiptOpen ? keys.filter((key) => key === "receipt-close") : keys),
    hoverBlocked: () => state.receiptOpen,
    focus: () => ({
      onCancel: cancel,
      blocked: () => screen.isActive(SCENES.inspect),
      onPage: (direction) => scrollBy(direction * (scrollerNow()?.clientHeight ?? 0) * 0.85),
      onHomeEnd: (edge) => {
        const scroller = scrollerNow();
        if (scroller) scroller.scrollTop = edge === "home" ? 0 : scroller.scrollHeight;
      },
      // LB / RB step the price tiers, as the chips do.
      onTab: (direction) => stepTier(direction),
      // X (G) is the "only what I can afford" filter.
      onToggle: toggleAffordable,
      // Start finishes shopping; with the receipt open it closes the sheet.
      onPause: () => (state.receiptOpen ? setReceipt(false) : void flow.checkout()),
      onScroll: (_dx, dy) => scrollBy(dy),
      // The legend rides on the focused card.
      onFocusChange: (key) => {
        if (host.alive) host.element.focusedStop = key ?? "";
      },
    }),
  };
}
