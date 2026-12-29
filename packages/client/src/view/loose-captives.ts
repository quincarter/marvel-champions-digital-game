/**
 * A captive ally on a loose-cards table is a card of his own by the schemes, never one of the enemies. The table splits
 * its model once, before anything counts or lays out the minions.
 */

import type { BoardModel, CharacterPanel } from "./board-model.js";

export const isHeldCaptive = (panel: Pick<CharacterPanel, "heldBy">): boolean => panel.heldBy?.kind === "captive";

/** `model` with its captives in `captives` and only the enemies in `minions`. */
export function splitCaptives(model: BoardModel): BoardModel {
  const captives = model.minions.filter(isHeldCaptive);
  if (captives.length === 0) return model;
  return { ...model, minions: model.minions.filter((panel) => !isHeldCaptive(panel)), captives };
}
