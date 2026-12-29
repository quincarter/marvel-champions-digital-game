/** Which cards belong to the campaign itself: the rewards and marks its log hands the players. */
import { cardOf, type GameState, type InstanceId } from "@mc/engine";

/** A card's other face is `…a` / `…b`; campaign cards often say so on one face only. */
export function isCampaignCard(state: GameState, id: InstanceId): boolean {
  const card = cardOf(state, id);
  if (!card) return false;
  const faces = [card.id, `${card.id.replace(/b$/, "a")}`] as (typeof card.id)[];
  return faces.some((face) => {
    const printed = state.cardPool[face];
    return !!printed && "specificTo" in printed && printed.specificTo?.kind === "campaign";
  });
}
