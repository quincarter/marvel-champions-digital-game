/** A discard pile shown as it was until the card on its way to it lands: its count and its top card. */
import type { InstanceId } from "@mc/engine";
import type { ArtSource } from "../art/art-source.js";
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

/** `live` with the `held` cards not yet in the discard piles it shows: the counts, the lists and the top cards. */
export function withoutFromDiscards(
  live: BoardModel,
  held: ReadonlySet<InstanceId>,
  topOf: (pile: readonly InstanceId[]) => ArtSource | null,
): BoardModel {
  let model = live;
  const mine = model.myDiscard.filter((id) => !held.has(id));
  const fewer = model.myDiscard.length - mine.length;
  if (fewer > 0)
    model = {
      ...model,
      myPiles: { ...model.myPiles, discard: model.myPiles.discard - fewer },
      myDiscard: mine,
      myDiscardTop: topOf(mine),
    };
  const theirs = model.encounterDiscard.filter((id) => !held.has(id));
  const gone = model.encounterDiscard.length - theirs.length;
  if (gone > 0)
    model = {
      ...model,
      encounterPiles: { ...model.encounterPiles, discard: model.encounterPiles.discard - gone },
      encounterDiscard: theirs,
      encounterDiscardTop: topOf(theirs),
      encounterDiscardTopInstanceId: theirs[0] ?? null,
    };
  return model;
}
