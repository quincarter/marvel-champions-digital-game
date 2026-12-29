/**
 * Where the environments with a goal and the captive allies lie as picture tiles by the schemes
 * (`scenes/board/loose/goal-tile.ts`): under them where the schemes are a column, at the end of them where they are a
 * row. Null leaves the goals where the other environments lie, rather than crowd the schemes out; a captive always has
 * a place. Pure layout.
 */
import type { EnvironmentPanel } from "./board-model.js";
import type { Rect } from "./layout.js";

const GAP = 6;
/** A tile under the schemes: its height as a share of their room, and the room they must keep. */
const UNDER = { share: 0.22, least: 54, most: 66, schemesKeep: 120 } as const;
const TILE_WIDTH = { least: 56, most: 230 } as const;
/** In a row: the width a tile takes, and what each scheme must keep. */
const BESIDE = { share: 0.24, least: 96, most: 230, schemeKeeps: 130, wideScheme: 260, height: 54 } as const;

export interface GoalTileRoom {
  /** What is left for the schemes. */
  readonly rest: Rect;
  readonly slots: readonly Rect[];
}

/** A tile says one count: a card with more than that to show, or with cards on or under it to press, stays a card. */
export const fitsGoalTile = (environment: EnvironmentPanel): boolean =>
  environment.goal !== undefined &&
  environment.attachments.length === 0 &&
  environment.tuckedCount === 0 &&
  environment.counters.every((counter) => counter.name === environment.goal!.name || counter.count === 0);

const row = (area: Rect, count: number, width: number): Rect[] =>
  Array.from({ length: count }, (_unused, index) => ({ ...area, x: area.x + index * (width + GAP), width }));

function under(area: Rect, count: number): GoalTileRoom | null {
  const height = Math.round(Math.max(UNDER.least, Math.min(UNDER.most, area.height * UNDER.share)));
  const width = Math.floor(Math.min(TILE_WIDTH.most, (area.width - GAP * (count - 1)) / count));
  const rest = { ...area, height: area.height - height - GAP };
  if (width < TILE_WIDTH.least || rest.height < UNDER.schemesKeep) return null;
  return { rest, slots: row({ ...area, y: area.y + area.height - height, height }, count, width) };
}

function beside(area: Rect, count: number, schemes: number, keeps: number = BESIDE.schemeKeeps): GoalTileRoom | null {
  const width = Math.floor(Math.max(BESIDE.least, Math.min(BESIDE.most, area.width * BESIDE.share)));
  const taken = count * (width + GAP);
  const rest = { ...area, width: area.width - taken };
  if (area.height < BESIDE.height || rest.width < schemes * keeps) return null;
  return { rest, slots: row({ ...area, x: area.x + rest.width + GAP }, count, width) };
}

export function goalTileRoom(area: Rect, count: number, across: boolean, schemes: number): GoalTileRoom | null {
  if (count <= 0) return null;
  if (across) return beside(area, count, schemes);
  // A column too low for a tile under it may still be wide enough for one at its side.
  return under(area, count) ?? beside(area, count, 1, BESIDE.wideScheme);
}

/** A captive's tile: placed as a goal's is, and where that has no room, narrow at the end of the schemes. */
export function captiveTileRoom(area: Rect, count: number, across: boolean, schemes: number): GoalTileRoom {
  const room = goalTileRoom(area, count, across, schemes);
  if (room) return room;
  const width = Math.floor(Math.min(TILE_WIDTH.least, (area.width - GAP * count) / (count + 1)));
  const rest = { ...area, width: area.width - count * (width + GAP) };
  return { rest, slots: row({ ...area, x: area.x + rest.width + GAP }, count, width) };
}
