/**
 * A card on the table as this device reads it: through the eyes of the players whose own cards it sees
 * (`handVisibleHere`), whoever must act. The card sheet, the hover popover and the encounter deck's focus stop all
 * ask here, so they agree on which cards are open.
 */
import type { GameState, InstanceId, PlayerId } from "@mc/engine";
import { gameDeps } from "../content/game-deps.js";
import { appSession } from "../session.js";
import { inspectModel, inspectViewOf, type InspectModel } from "../view/inspect-model.js";
import { handVisibleHere } from "./hand-privacy-here.js";
import type { ViewOf } from "./inspect/opening.js";

/** Whose eyes this device reads a card in the game through, for its words, its face and its links alike. */
export const viewOf: ViewOf = (game, id) => {
  const { perspectiveId } = appSession().store.state;
  return perspectiveId ? inspectViewOf(game, id, perspectiveId, gameDeps(), handVisibleHere) : undefined;
};

export const tableCardModelOf = (game: GameState, id: InstanceId, perspectiveId: PlayerId): InspectModel =>
  inspectModel(game, id, null, perspectiveId, gameDeps(), { seesAs: handVisibleHere });
