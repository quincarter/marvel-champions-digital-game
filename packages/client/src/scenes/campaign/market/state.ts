/**
 * The Market's own state: the run it shops in, the answers composed so far this visit, the runner's pending Market question, the
 * active seat's uncommitted cart, and what the player has chosen (the filter, the receipt sheet). See `../market.ts` for how the visit
 * bounces between Briefing and this screen.
 */
import type { CampaignChoiceAnswer, CampaignPendingChoice } from "@mc/engine";
import type { CampaignRecord } from "../../../engine/campaign-storage.js";
import type { MarketCartItem, MarketView } from "../../../view/campaign-market-model.js";
import type { CampaignMarketData } from "../routes.js";

export interface MarketState {
  data: CampaignMarketData;
  record: CampaignRecord | null;
  nodeIds: readonly string[];
  answers: CampaignChoiceAnswer[];
  pending: CampaignPendingChoice | null;
  /** A compose (the runner working out the next ask) or a checkout is under way: Done and Back wait. */
  busy: boolean;
  /** The active seat's own basket this visit ("A whole cart, one seat at a time", `../market.ts`). */
  cart: MarketCartItem[];
  /** Which seat `cart` belongs to, so a new active seat always starts from an empty basket. */
  cartSeatNumber: number | null;
  /** "Only what I can afford": the shelf keeps the cards the active seat can add or has in its cart. */
  onlyAffordable: boolean;
  receiptOpen: boolean;
  /**
   * The composition is committed (a `done` compose wrote the composed record): only the hand-over to Briefing remains, and a refused
   * one leaves Retry asking that alone, never composing again from the old record.
   */
  composed: boolean;
  /** Why the last checkout did not go through (nothing was spent past what it says); null otherwise. */
  notice: string | null;
  /** "loading" until the first compose answers; "error" after a failed load or compose, with Retry. */
  status: "loading" | "ready" | "error";
  /** The shelf view for the inputs it was built from, so a resize or a language change does not build it again. */
  view: { readonly key: string; readonly value: MarketView } | null;
}

export function newMarketState(data: CampaignMarketData): MarketState {
  return {
    data,
    record: null,
    nodeIds: [],
    answers: data.answers ? [...data.answers] : [],
    pending: null,
    busy: false,
    cart: [],
    cartSeatNumber: null,
    onlyAffordable: false,
    receiptOpen: false,
    composed: false,
    notice: null,
    status: "loading",
    view: null,
  };
}
