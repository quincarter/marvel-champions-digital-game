/** Which captive allies the enemies of a loose-cards table leave out: only those a scheme drew under itself. */

import type { InstanceId } from "@mc/engine";
import type { BoardModel } from "./board-model.js";

export function withoutCaptivesShown(model: BoardModel, shown: ReadonlySet<InstanceId>): BoardModel {
  if (shown.size === 0) return model;
  return { ...model, minions: model.minions.filter((panel) => !shown.has(panel.instanceId)) };
}
