/**
 * A card on the table as the card sheet reads it, through the eyes of the players whose own cards this device sees
 * (`handVisibleHere`), whoever must act. The hover popover draws from it.
 */
import type { GameState, InstanceId, PlayerId } from "@mc/engine";
import { gameDeps } from "../content/game-deps.js";
import { inspectModel, type InspectModel } from "../view/inspect-model.js";
import { handVisibleHere } from "./hand-privacy-here.js";

export const tableCardModelOf = (game: GameState, id: InstanceId, perspectiveId: PlayerId): InspectModel =>
  inspectModel(game, id, null, perspectiveId, gameDeps(), { seesAs: handVisibleHere });
