/**
 * The small whole cards over the name on a hero's side of the table (#659): the form cards and second decks the hero
 * brings, the cards a campaign gave, then those attached to the hero that count toward something. `view/own-cards.ts`
 * gives out the room; what gets none lies in the play area, or is said in words on the side.
 */
import type { InstanceId } from "@mc/engine";
import type { CardRoom } from "../../../view/character-card.js";
import type { CountedCard } from "../../../view/counted-cards.js";
import type { TableSide } from "../../../view/layout.js";
import type { HeroSideCards } from "../../../view/hero-side-cards.js";
import { heroAside } from "../../../view/own-cards.js";
import type { BoardDrawContext } from "../context.js";
import { drawCountedCard, drawSmallCampaignCards } from "./campaign-cards.js";
import { drawOwnCards } from "./own-cards.js";

/** Null too where `counted` finds no room: the side then says those in words, which take room of their own. */
export function heroAsideOf(
  ctx: BoardDrawContext,
  side: TableSide,
  { own, campaign, seat }: HeroSideCards,
  room: CardRoom,
  counted: { readonly host: InstanceId; readonly cards: readonly CountedCard[] },
): { readonly top: number; readonly keeps: number; readonly draw: () => void } | null {
  const aside = heroAside(side, { own: own.length, campaign: campaign.length + counted.cards.length }, room);
  if (!aside || (counted.cards.length > 0 && aside.campaign.length === 0)) return null;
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
        counted.cards.forEach((card, index) =>
          drawCountedCard(ctx, card, aside.campaign[campaign.length + index]!, counted.host),
        );
      }
    },
  };
}
