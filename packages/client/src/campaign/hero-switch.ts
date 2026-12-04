import type { CampaignLog } from "@mc/engine";
import { campaignCardsById } from "../content/campaign-pool.js";
import { cardDisplayName } from "../view/hero-names.js";

/** The first hero switch a seat may still take (`CampaignOp offerHeroSwitch`), with the hero's printed name; null for none. */
export function heroSwitchOfferOf(
  loaded: { readonly record: Pick<CampaignLog, "seats"> } | null,
  seatNumber: number,
): { readonly identityCardId: string; readonly name: string } | null {
  const offer = loaded?.record.seats.find((seat) => seat.seatNumber === seatNumber)?.heroSwitchOffers?.[0];
  if (!offer) return null;
  const card = campaignCardsById().get(offer.identityCardId as string);
  return {
    identityCardId: offer.identityCardId as string,
    name: card ? cardDisplayName(card) : (offer.identityCardId as string),
  };
}
