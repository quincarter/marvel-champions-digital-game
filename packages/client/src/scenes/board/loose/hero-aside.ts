/**
 * The small whole cards over the name on a hero's side of the table (#659): the form cards and second decks the hero
 * brings, then the cards a campaign gave. `view/own-cards.ts` gives out the room; what gets none lies in the play area.
 */
import type { CardRoom } from "../../../view/character-card.js";
import type { TableSide } from "../../../view/layout.js";
import type { HeroSideCards } from "../../../view/hero-side-cards.js";
import { heroAside } from "../../../view/own-cards.js";
import type { BoardDrawContext } from "../context.js";
import { drawSmallCampaignCards } from "./campaign-cards.js";
import { drawOwnCards } from "./own-cards.js";

export function heroAsideOf(
  ctx: BoardDrawContext,
  side: TableSide,
  { own, campaign, seat }: HeroSideCards,
  room: CardRoom,
): { readonly top: number; readonly keeps: number; readonly draw: () => void } | null {
  const aside = heroAside(side, { own: own.length, campaign: campaign.length }, room);
  if (!aside) return null;
  return {
    top: aside.top,
    keeps: aside.keeps,
    draw: () => {
      const { laidAside } = ctx.frame;
      if (aside.own.length > 0) {
        for (const each of own) laidAside.own.add(each.key);
        drawOwnCards(ctx, own, aside.own, "card", seat);
      }
      if (aside.campaign.length > 0) {
        for (const panel of campaign) laidAside.campaign.add(panel.instanceId);
        drawSmallCampaignCards(ctx, aside.campaign, campaign);
      }
    },
  };
}
