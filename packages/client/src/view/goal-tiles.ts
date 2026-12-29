/**
 * Which environments with a goal lie as wide picture tiles by the schemes (`view/beside-schemes.ts` finds them room,
 * `scenes/board/loose/wide-tile.ts` draws them). Pure.
 */
import type { EnvironmentPanel } from "./board-model.js";

/** A tile says one count: a card with more than that to show, or with cards on or under it to press, stays a card. */
export const fitsGoalTile = (environment: EnvironmentPanel): boolean =>
  environment.goal !== undefined &&
  environment.attachments.length === 0 &&
  environment.tuckedCount === 0 &&
  environment.counters.every((counter) => counter.name === environment.goal!.name || counter.count === 0);
