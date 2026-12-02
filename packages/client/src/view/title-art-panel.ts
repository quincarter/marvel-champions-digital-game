import type { Rect } from "./layout.js";
import { setupMetrics } from "./setup-metrics.js";
import { onlineSideFits, sideArtWidth } from "./title-online-panel.js";

/** The art column's box for a screen of `width` x `height` (to pick a picture by), or null on a phone: the whole screen. */
export function artPanelOf(width: number, height: number): Rect | null {
  const { phone, pad } = setupMetrics(width, height);
  if (phone) return null;
  const side = onlineSideFits(width, height, pad, 520);
  return { x: 0, y: 0, width: side ? sideArtWidth(width, pad, 520) : Math.round(width * 0.45), height };
}
