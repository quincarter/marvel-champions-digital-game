/** A discard pile shown as it was until the card on its way to it lands: its count and its top card. */
import type { BoardModel } from "./board-model.js";

/** `live` with that pile as `before` had it: the shown seat's own, or the encounter's. */
export function keepDiscardPile(live: BoardModel, before: BoardModel, pile: "mine" | "encounter"): BoardModel {
  return pile === "mine"
    ? {
        ...live,
        myPiles: { ...live.myPiles, discard: before.myPiles.discard },
        myDiscard: before.myDiscard,
        myDiscardTop: before.myDiscardTop,
      }
    : {
        ...live,
        encounterPiles: { ...live.encounterPiles, discard: before.encounterPiles.discard },
        encounterDiscard: before.encounterDiscard,
        encounterDiscardTop: before.encounterDiscardTop,
        encounterDiscardTopInstanceId: before.encounterDiscardTopInstanceId,
      };
}
