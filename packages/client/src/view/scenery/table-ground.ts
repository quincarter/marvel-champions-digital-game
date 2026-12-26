/**
 * The table's own ground, for a table scenery (#1682): the box round its panels. Something docked beside the table (the
 * villain phase's rail, the log, a guide rail) takes the panels' width with it, so nothing placed in the box stands in
 * a docked column, which the dock's own sheet covers or slides out of. Pure.
 */
import type { Rect } from "../layout.js";

/** The bars run the whole screen whatever is docked, so a panel as wide as the screen says nothing about the table. */
export function tableBox(viewport: Rect, panels: readonly Rect[]): Rect {
  const own = panels.filter((panel) => panel.width < viewport.width && panel.height > 0);
  if (own.length === 0) return viewport;
  const x = Math.max(viewport.x, Math.min(...own.map((panel) => panel.x)));
  const y = Math.max(viewport.y, Math.min(...own.map((panel) => panel.y)));
  const right = Math.min(viewport.x + viewport.width, Math.max(...own.map((panel) => panel.x + panel.width)));
  const bottom = Math.min(viewport.y + viewport.height, Math.max(...own.map((panel) => panel.y + panel.height)));
  return { x, y, width: right - x, height: bottom - y };
}
