/** The Market's stock: what the stall sells, and the small readers the screen shares with its flow. */
import type { AnyCard } from "@mc/content";
import type { LogValue } from "@mc/engine";
import { campaignCardsById } from "../../../content/campaign-pool.js";
import { POOL_CARDS } from "../../../content/pool.js";
import { openRunPacksNow, poolWithRunPacks } from "../../../campaign/run-packs.js";
import { marketCatalogOf } from "../../../view/campaign-market-model.js";
import type { FormFactor } from "../../../view/layout.js";
import type { MarketLayout } from "../../../components/market/market.types.js";

export const cardOf = (id: string): AnyCard | undefined => campaignCardsById().get(id);

/**
 * The Market-priced catalog: the build's cards plus the open run's own copies of any custom pack it carries (#978), never an
 * installed pack the run doesn't carry, so checkout only ever submits cards the campaign's choice draws from the run's pool
 * (`CampaignService`'s `#depsFor`). Kept until another run's packs are open (`unitCost` never changes).
 */
let catalogOf: {
  readonly runPacks: readonly unknown[];
  readonly cards: readonly AnyCard[];
  readonly prices: readonly number[];
} | null = null;

export function marketCatalog(): { readonly cards: readonly AnyCard[]; readonly prices: readonly number[] } {
  const runPacks = openRunPacksNow();
  if (catalogOf?.runPacks !== runPacks) {
    const cards = marketCatalogOf(poolWithRunPacks(POOL_CARDS, runPacks));
    // Every price the stall sells, cheapest first: one "jump to price" chip each, whatever the filter hides.
    const prices = [...new Set(cards.map((card) => (card as { readonly unitCost?: number }).unitCost ?? 0))].sort(
      (a, b) => a - b,
    );
    catalogOf = { runPacks, cards, prices };
  }
  return catalogOf;
}

/** A campaign log's numeric field, read the same defensive way `campaign-market-model.ts`'s own `numberField` does. */
export const numberField = (value: LogValue | undefined): number => (value?.kind === "number" ? value.value : 0);

export const layoutOf = (formFactor: FormFactor): MarketLayout =>
  formFactor === "phone" || formFactor === "phoneLandscape" || formFactor === "tabletPortrait" ? formFactor : "wide";
