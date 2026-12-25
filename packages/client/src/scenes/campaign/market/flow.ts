/**
 * What the Market does with the campaign: load the run, compose it with the answers so far, keep the active seat's cart, and check it
 * out. The screen module (`screen.ts`) owns the page and the navigation; this owns the conversation with the campaign service, on the host's primitives:
 * every request is a visit-scoped `load` (the newest of its key wins, a visit that ended reads nothing) and every ask of a checkout is
 * a `runTransaction`.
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
 * **One ask is one transaction**: its answer is staged, and the answers, the pending ask and the cart move together only when the
 * compose succeeds; a failure restores what the ask found, so pressing Done again resumes without buying anything twice.
 */
import type { CampaignChoiceAnswer, CampaignPendingChoice } from "@mc/engine";
import { campaignCardsById } from "../../../content/campaign-pool.js";
import { t } from "../../../i18n/translate.js";
import { campaignService } from "../../../session.js";
import {
  answerMarketAsk,
  canAddToCart,
  cartTotalOf,
  isMarketPendingChoice,
  type MarketCartItem,
} from "../../../view/campaign-market-model.js";
import { keeperReactionOf } from "../../../view/market-keeper.js";
import { holdKeeper } from "./keeper-model.js";
import type { CampaignScreenHost } from "../shared/campaign-screen-host.js";
import { runTransaction, step as step_ } from "../shared/transaction.js";
import { cardOf, marketCatalog, numberField } from "./catalog.js";
import type { MarketState } from "./state.js";

type ComposeResult = Awaited<ReturnType<ReturnType<typeof campaignService>["compose"]>>;

export interface MarketFlowHost {
  readonly load: CampaignScreenHost<"mc-market-page">["load"];
  /** The visit's hand-over: whether it was accepted (the next ask is not a Market one, so on to Briefing / the shelf). */
  readonly leave: (to: "briefing" | "saga") => Promise<boolean>;
  readonly alive: () => boolean;
}

/** A checkout whose compose was superseded (a newer request, or the visit ended): not a failure to tell the player about. */
class StaleCheckout extends Error {}

export class MarketFlow {
  constructor(
    private readonly state: MarketState,
    private readonly draw: () => void,
    private readonly host: MarketFlowHost,
  ) {}

  /** Loads the run, then composes it. A failure shows Retry (and Back); it never leaves the screen blank. */
  async load(): Promise<void> {
    const state = this.state;
    state.status = "loading";
    state.busy = false;
    this.draw();
    const outcome = await this.host.load("run", async () => {
      const service = campaignService();
      const record = await service.load(state.data.runId);
      return { record, nodeIds: record ? service.definitionFor(record).graph.nodes.map((node) => node.id) : [] };
    });
    if (outcome.status === "stale") return;
    if (outcome.status === "error") return this.fail();
    const { record, nodeIds } = outcome.value;
    if (!record) {
      await this.host.leave("saga");
      return;
    }
    state.record = record;
    state.nodeIds = nodeIds;
    this.draw();
    await this.compose();
  }

  /** The hand-over to Briefing; a refusal says so and keeps what was composed. */
  async #handOver(): Promise<void> {
    const state = this.state;
    state.busy = false;
    if (await this.host.leave("briefing")) return;
    state.status = "error";
    this.draw();
  }

  /** Retry after a failure: only the hand-over if the composition is committed, else where it stopped, the load or the compose. */
  retry(): Promise<void> {
    if (this.state.composed) return this.#handOver();
    return this.state.record ? this.compose() : this.load();
  }

  private fail(): void {
    this.state.status = "error";
    this.state.busy = false;
    this.draw();
  }

  /** The first compose of a visit, over the answers brought in. */
  async compose(): Promise<void> {
    const state = this.state;
    state.busy = true;
    state.status = "loading";
    this.draw();
    const outcome = await this.#compose(state.answers);
    if (outcome.status === "stale") return;
    state.busy = false;
    if (outcome.status === "error") return this.fail();
    await this.#adopt(state.answers, outcome.value);
  }

  #compose(answers: readonly CampaignChoiceAnswer[]) {
    const record = this.state.record;
    return this.host.load<ComposeResult>("compose", () => campaignService().compose(record!, answers));
  }

  /**
   * Makes a compose's answer the state: the next Market ask, or the hand-over to Briefing. `carry` is the cart left after the ask that
   * was just answered, and `seat` the seat that ask belonged to: the leftover belongs to that seat only, so a new seat's ask starts
   * from an empty basket and never inherits it. Answers "stays" (the next Market ask is up), "left" or "refused" (the hand-over was).
   */
  async #adopt(
    answers: readonly CampaignChoiceAnswer[],
    result: ComposeResult,
    carry?: { readonly cart: readonly MarketCartItem[]; readonly seat: number | null },
  ): Promise<"stays" | "left" | "refused"> {
    const state = this.state;
    state.answers = [...answers];
    if (result.kind === "done") {
      // A done compose has written the composed record: that is a committed result, not something a refused hand-over undoes. Adopt
      // it and keep the answers, so Retry only asks the hand-over again.
      state.record = result.record;
      state.composed = true;
      state.pending = null;
      await this.#handOver();
      return "left";
    }
    if (!isMarketPendingChoice(result.choice, cardOf)) {
      state.pending = null;
      return (await this.host.leave("briefing")) ? "left" : "refused";
    }
    state.pending = result.choice;
    this.syncSeat();
    if (carry && result.choice.seatNumber === carry.seat) state.cart = [...carry.cart];
    state.status = "ready";
    this.draw();
    return "stays";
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
      const line = keeperReactionOf({
        added: { cardId, price },
        cartSize: state.cart.length,
        left: remaining - cartTotalOf(state.cart),
        prices: marketCatalog().prices,
      });
      // A card that earns no word leaves the last one up.
      if (line) state.keeper.reaction = { cart: state.cart.map((item) => item.cardId), line };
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
   * Turns the active seat's cart into engine answers, one ask at a time: for each of the runner's own asks, a cart card of that price
   * if one remains (taken out of the cart), or a decline. Loops until the runner moves off this seat or the issue is done.
   */
  async checkout(): Promise<void> {
    const state = this.state;
    if (state.busy || state.receiptOpen) return;
    const seatNumber = state.pending?.seatNumber ?? null;
    state.notice = null;
    holdKeeper(state);
    state.checkingOut = true;
    try {
      for (;;) {
        const pending = state.pending;
        if (!pending || pending.seatNumber !== seatNumber || !isMarketPendingChoice(pending, cardOf)) break;
        if (!(await this.#askOnce(pending))) return;
      }
    } finally {
      state.checkingOut = false;
      state.keeper.held = null;
    }
    this.syncSeat();
    this.draw();
  }

  /**
   * One ask as one transaction (`runTransaction`). The step stages its answer and composes with it; `proceed` makes the result the
   * state (the answers, the next ask and the cart move together; a hand-over to Briefing is awaited and may be refused); a refused
   * hand-over or a failed compose puts back what the ask found. Returns whether the checkout may go on.
   */
  async #askOnce(pending: CampaignPendingChoice): Promise<boolean> {
    const state = this.state;
    const before = { answers: state.answers, pending, cart: state.cart };
    const seat = pending.seatNumber;
    const step = answerMarketAsk(pending, before.cart);
    const staged: readonly CampaignChoiceAnswer[] = [...before.answers, step.answer];
    state.busy = true;
    this.draw();
    let composed: ComposeResult | null = null;
    const adopted: { value: "stays" | "left" | "refused" } = { value: "refused" };
    const result = await runTransaction({
      steps: [
        step_({
          name: "compose",
          apply: async () => {
            const outcome = await this.#compose(staged);
            if (outcome.status === "stale") throw new StaleCheckout();
            if (outcome.status === "error") throw outcome.error;
            composed = outcome.value;
            return null;
          },
          compensate: () => undefined,
        }),
      ],
      proceed: async () => {
        state.busy = false;
        adopted.value = await this.#adopt(staged, composed!, { cart: step.remainingCart, seat });
        return adopted.value !== "refused";
      },
      visit: () => this.host.alive(),
    });
    state.busy = false;
    // Over, for a checkout that failed: its last draw is of a shelf in use again.
    if (result.status !== "committed") state.checkingOut = false;
    if (result.status === "refused") {
      // The hand-over was refused: the ask is put back as it was found, with a word for the player.
      state.answers = before.answers;
      state.pending = before.pending;
      state.cart = before.cart;
      state.notice = t("market.checkoutFailed");
      this.draw();
      return false;
    }
    if (result.status === "failed") {
      // The compose failed (or a newer one took over): nothing was staged. A failure says so; the cart is as it was.
      if (!(result.error instanceof StaleCheckout)) {
        state.notice = t("market.checkoutFailed");
        this.draw();
      }
      return false;
    }
    return result.status === "committed" && adopted.value === "stays";
  }

  /** A new active seat always starts from an empty basket. */
  private syncSeat(): void {
    const seat = this.state.pending?.seatNumber ?? null;
    if (seat === null || this.state.cartSeatNumber === seat) return;
    this.state.cart = [];
    this.state.cartSeatNumber = seat;
  }
}
