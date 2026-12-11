/**
 * Where a reward or deck-edit press of the Between scenarios page goes. A participant may hold several seats, so each press
 * names its own seat; only a seat I hold now gets a request (the room refuses the rest anyway, but a stale or foreign press
 * should not even be sent).
 */
import type { CampaignBetweenEvent } from "../../components/campaign-between/campaign-between.types.js";

export type SeatPressEvent = Extract<CampaignBetweenEvent, { type: "reward" | "edit" }>;

/** What the screen does with a press: send an edit request with the named seat, or open the deck picker for it. */
export type SeatPressRoute =
  | {
      readonly kind: "send";
      readonly seat: string;
      readonly edit: "reward";
      readonly payload: { cardId: string; included: boolean };
    }
  | { readonly kind: "send"; readonly seat: string; readonly edit: "freeze" }
  | { readonly kind: "picker"; readonly seat: string; readonly edit: "deck" | "switch"; readonly hero?: string };

/** The route of a press, or null when the seat it names is not one I hold. */
export function routeSeatPress(held: ReadonlySet<string>, press: SeatPressEvent): SeatPressRoute | null {
  if (!held.has(press.seat)) return null;
  if (press.type === "reward") {
    return {
      kind: "send",
      seat: press.seat,
      edit: "reward",
      payload: { cardId: press.cardId, included: press.included },
    };
  }
  if (press.kind === "freeze") return { kind: "send", seat: press.seat, edit: "freeze" };
  return {
    kind: "picker",
    seat: press.seat,
    edit: press.kind,
    ...(press.kind === "switch" ? { hero: press.hero } : {}),
  };
}
