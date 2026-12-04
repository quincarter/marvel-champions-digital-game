import { heroSwitchOffersOf, type CampaignLog } from "@mc/engine";
import type { AnyCard } from "@mc/content";
import { campaignCardsById } from "../content/campaign-pool.js";
import { cardDisplayName } from "../view/hero-names.js";

/**
 * The first hero switch a seat may still take (`CampaignOp offerHeroSwitch`), with the hero's printed name; null for
 * none. An offer of a hero another seat now plays is skipped (the engine refuses it: identities cannot match).
 */
export function heroSwitchOfferOf(
  loaded: { readonly record: Pick<CampaignLog, "seats"> } | null,
  seatNumber: number,
): { readonly identityCardId: string; readonly name: string } | null {
  if (!loaded) return null;
  const cards = campaignCardsById();
  // Only the identities the check compares, rather than the whole pool.
  const ids = loaded.record.seats.flatMap((seat) => [
    seat.identityCardId as string,
    ...(seat.heroSwitchOffers ?? []).map((offer) => offer.identityCardId as string),
  ]);
  const pool = ids.flatMap((id): AnyCard[] => {
    const card = cards.get(id);
    return card ? [card] : [];
  });
  const [offer] = heroSwitchOffersOf(loaded.record, seatNumber, pool);
  if (!offer) return null;
  const card = cards.get(offer.identityCardId as string);
  return {
    identityCardId: offer.identityCardId as string,
    name: card ? cardDisplayName(card) : (offer.identityCardId as string),
  };
}
