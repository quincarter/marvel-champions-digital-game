import type { GameState, InstanceId } from "@mc/engine";
import { artLanguageNow, printedFaceCodeOf } from "../art/art-source.js";
import { faceOf } from "./board-model.js";
import { localizedFaceOf } from "./card-text.js";
import { faceVisible } from "./visibility.js";

/** The name on the face now showing, in the card language, for words beside its picture; else `fallback`. */
export function shownName(game: GameState | null | undefined, id: InstanceId, fallback: string): string {
  const instance = game?.instances[id];
  if (!game || !instance || !faceVisible(game, id)) return fallback;
  const card = game.cardPool[instance.cardId];
  return localizedFaceOf(printedFaceCodeOf(card, faceOf(game, id)), artLanguageNow())?.n ?? fallback;
}
