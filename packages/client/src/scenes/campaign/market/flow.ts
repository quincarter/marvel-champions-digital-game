/**
 * What the Market does with the campaign: load the run, compose it with the answers so far, keep the active seat's cart, and check it
 * out. The scene owns the page and the navigation; this owns the conversation with the campaign service, so that every answer that
 * comes back is read only while its visit is open (`guarded`) and the newest compose wins.
 *
 * **The flow bounces, on purpose.** `resolveBetweenGames` composes a whole issue's setup in one pass and only persists once every
 * choice in it is answered (`campaign-service.ts`'s doc comment), so a Market visit is a stretch of pending choices inside that pass,
 * not a step the engine can pause at. Briefing hands this screen `runId` plus the answers accumulated before the Market started; this
 * screen keeps composing with its own growing answer list, and once the runner's next pending choice is no longer Market-shaped (or
 * the whole issue is done) it hands `runId` plus its answers back to Briefing. Neither screen re-decides an answer the other made.
 *
 * **A whole cart, one seat at a time** (`view/campaign-market-model.ts`). Clicking a shelf card only adds it to or removes it from the
 * active seat's cart. "Done shopping" answers each of the runner's tier-by-tier asks with a cart card of that price if one remains
 * (declining the rest of that tier), until the runner moves on to a different seat (who starts a fresh cart) or the issue is done.
 */
import type { CampaignChoiceAnswer } from "@mc/engine";
import { campaignCardsById } from "../../../content/campaign-pool.js";
import { t } from "../../../i18n/translate.js";
import { campaignService } from "../../../session.js";
import {
  answerMarketAsk,
  canAddToCart,
  isMarketPendingChoice,
  type MarketCartItem,
} from "../../../view/campaign-market-model.js";
import { guarded } from "../visit-guard.js";
import { cardOf, numberField } from "./catalog.js";
import type { MarketState } from "./state.js";

export class MarketFlow {
  /** Bumped on every compose: an older one's answer is not read. */
  #version = 0;

  constructor(
    private readonly state: MarketState,
    private readonly draw: () => void,
    /** The visit's end: the record is gone, or the next ask is not a Market one, so on to Briefing / the shelf. */
    private readonly leave: (to: "briefing" | "saga") => void,
    private readonly signal: AbortSignal,
  ) {}

  /** Loads the run, then composes it. A failure shows Retry; it never leaves the screen blank. */
  load(): Promise<void> {
    const state = this.state;
    state.status = "loading";
    state.busy = false;
    this.draw();
    return guarded(
      this.signal,
      async () => {
        const service = campaignService();
        const record = await service.load(state.data.runId);
        return { record, nodeIds: record ? service.definitionFor(record).graph.nodes.map((node) => node.id) : [] };
      },
      {
        onDone: ({ record, nodeIds }) => {
          if (!record) return this.leave("saga");
          state.record = record;
          state.nodeIds = nodeIds;
          this.draw();
          void this.compose();
        },
        onError: () => this.fail(),
      },
    );
  }

  /** Retry after a failure: where it stopped, the load or the compose. */
  retry(): Promise<void> {
    return this.state.record ? this.compose() : this.load();
  }

  private fail(): void {
    this.state.status = "error";
    this.state.busy = false;
    this.draw();
  }

  /** The first compose of a visit, over the answers brought in: a failure shows Retry (and Back) rather than a stuck screen. */
  async compose(): Promise<void> {
    const outcome = await this.#composeWith(this.state.answers);
    if (outcome === "failed") this.fail();
  }

  /**
   * Composes with `answers`. Nothing of the state changes unless it succeeds ("ok": these answers and the new pending ask are now
   * the state; "left": the next ask is not a Market one, so the visit hands on), so a failed compose is a no-op the caller can retry.
   * "stale" is an older compose or a closed visit, which does nothing.
   */
  async #composeWith(answers: readonly CampaignChoiceAnswer[]): Promise<"ok" | "left" | "failed" | "stale"> {
    const state = this.state;
    const record = state.record;
    if (!record) return "stale";
    const version = ++this.#version;
    state.busy = true;
    this.draw();
    try {
      const result = await campaignService().compose(record, answers);
      if (this.signal.aborted || version !== this.#version) return "stale";
      state.busy = false;
      state.answers = [...answers];
      if (result.kind === "done" || !isMarketPendingChoice(result.choice, cardOf)) {
        this.leave("briefing");
        return "left";
      }
      state.pending = result.choice;
      this.syncSeat();
      state.status = "ready";
      this.draw();
      return "ok";
    } catch {
      if (this.signal.aborted || version !== this.#version) return "stale";
      state.busy = false;
      return "failed";
    }
  }

  /** Adds or removes `cardId` from the active seat's cart: never talks to the runner. */
  toggleCart(cardId: string, price: number): void {
    const state = this.state;
    if (state.busy || state.receiptOpen) return;
    state.notice = null;
    if (state.cart.some((item) => item.cardId === cardId)) {
      state.cart = state.cart.filter((item) => item.cardId !== cardId);
    } else {
      const seatNumber = state.pending?.seatNumber ?? null;
      const seat = state.record?.seats.find((candidate) => candidate.seatNumber === seatNumber);
      const remaining = numberField(seat?.fields.units) - this.spentThisVisit(seatNumber);
      if (!canAddToCart(price, state.cart, remaining)) return;
      state.cart = [...state.cart, { cardId, price }];
    }
    this.draw();
  }

  /** Units the active seat has already spent this visit via committed answers (not the cart). */
  private spentThisVisit(seatNumber: number | null): number {
    if (seatNumber === null) return 0;
    let spent = 0;
    for (const answer of this.state.answers) {
      if (answer.seatNumber !== seatNumber || !answer.slot.startsWith("market-") || answer.picked.length === 0)
        continue;
      const card = campaignCardsById().get(answer.picked[0] as string) as { readonly unitCost?: number } | undefined;
      if (card?.unitCost !== undefined) spent += card.unitCost;
    }
    return spent;
  }

  /**
   * Turns the active seat's cart into engine answers: for each of the runner's own asks, answers with a cart card of that price if
   * one remains (removing it from the cart), or declines. Loops until the runner moves off this seat or the issue is done.
   */
  async checkout(): Promise<void> {
    const state = this.state;
    if (state.busy || state.receiptOpen) return;
    const seatNumber = state.pending?.seatNumber ?? null;
    let cart: readonly MarketCartItem[] = state.cart;
    state.notice = null;
    for (;;) {
      const pending = state.pending;
      if (!pending || pending.seatNumber !== seatNumber || !isMarketPendingChoice(pending, cardOf)) break;
      const step = answerMarketAsk(pending, cart);
      // One ask is one transaction: its answer is staged, and the answers, the pending ask and the cart move together only when the
      // compose succeeds. A failure leaves everything as it was before this ask (earlier asks of this checkout stay done, with the
      // cart left as the successful ones left it), so pressing Done again resumes without buying anything twice.
      const outcome = await this.#composeWith([...state.answers, step.answer satisfies CampaignChoiceAnswer]);
      if (outcome === "stale" || outcome === "left") return;
      if (outcome === "failed") {
        if (state.pending?.seatNumber === seatNumber) state.cart = [...cart];
        state.notice = t("market.checkoutFailed");
        this.draw();
        return;
      }
      cart = step.remainingCart;
    }
    // The leftover stays with its seat: a new seat (already given a fresh basket by the compose) never inherits it.
    if (state.pending?.seatNumber === seatNumber) state.cart = [...cart];
    this.syncSeat();
    this.draw();
  }

  /** A new active seat always starts from an empty basket. */
  private syncSeat(): void {
    const seat = this.state.pending?.seatNumber ?? null;
    if (seat === null || this.state.cartSeatNumber === seat) return;
    this.state.cart = [];
    this.state.cartSeatNumber = seat;
  }
}
