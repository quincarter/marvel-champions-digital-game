/**
 * What keeps threat on a main scheme: the cards showing a crisis icon, by name, asked of the engine
 * (`removalBlockOf`), which knows which main scheme the icon protects and which game area it counts in.
 */

import { cardOf, currentName, removalBlockOf, type EngineDeps, type GameState, type InstanceId } from "@mc/engine";
import { t } from "../i18n/translate.js";
import type { SchemePanel } from "./board-model.js";

const nameOf = (state: GameState, id: InstanceId): string => currentName(state, id) ?? cardOf(state, id)?.name ?? "";

/** `main` with the note, or as it was where no crisis guards it. */
export function withCrisisNote(main: SchemePanel, state: GameState, deps: EngineDeps): SchemePanel {
  const block = removalBlockOf(state, deps, main.instanceId, null);
  if (block?.reason !== "crisis" || block.sources.length === 0) return main;
  const name = block.sources.map((id) => nameOf(state, id)).join(", ");
  // Only a side scheme is cleared; a villain, minion or attachment showing the icon is named as its source.
  const schemes = block.sources.every((id) => cardOf(state, id)?.type === "side_scheme");
  return { ...main, crisisNote: t(schemes ? "scheme.crisisFirst" : "scheme.crisisFrom", { name }) };
}
