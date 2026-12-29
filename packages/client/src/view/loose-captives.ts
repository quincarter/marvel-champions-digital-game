/**
 * A captive ally on a loose-cards table is a card of his own by the schemes, never one of the enemies: which panels are
 * captives, and which of them the enemies leave out (only those already drawn, so none is ever off the table).
 */

import type { InstanceId } from "@mc/engine";
import type { BoardModel, CharacterPanel } from "./board-model.js";

export const isHeldCaptive = (panel: Pick<CharacterPanel, "heldBy">): boolean => panel.heldBy?.kind === "captive";

export function withoutCaptivesShown(model: BoardModel, shown: ReadonlySet<InstanceId>): BoardModel {
  if (shown.size === 0) return model;
  return { ...model, minions: model.minions.filter((panel) => !shown.has(panel.instanceId)) };
}
