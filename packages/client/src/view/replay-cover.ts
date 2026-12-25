/**
 * What a replay's transport draws over the table, its bar with any notice strip on it, or null with none up. The
 * transport publishes it as it draws and withdraws it when it goes; the Board's hover popover keeps clear of it (#1687).
 */
import type { Rect } from "./layout.js";

let cover: Rect | null = null;

export function setReplayCover(rect: Rect | null): void {
  cover = rect;
}

export function replayCover(): Rect | null {
  return cover;
}
