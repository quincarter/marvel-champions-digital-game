/**
 * What a replay's transport draws over the table: its bar with any notice strip on it and, on a phone, the play and
 * step buttons in the title bar. Empty with none up. The transport publishes it as it draws and withdraws it when it
 * goes; the Board's hover popovers keep clear of it (#1687).
 */
import type { Rect } from "./layout.js";

let covers: readonly Rect[] = [];

export function setReplayCovers(rects: readonly Rect[]): void {
  covers = rects;
}

export function replayCovers(): readonly Rect[] {
  return covers;
}
