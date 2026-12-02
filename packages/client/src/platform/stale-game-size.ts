/**
 * Keeps the game's size in step with its parent's (#1112).
 *
 * In RESIZE mode Phaser's `updateScale` copies the measured parent size into the game size, then measures the parent
 * again at its very end and keeps that new measure without acting on it. If #game changed size in between (a cold
 * launch of the iOS app, where the web view is still settling), the parent size is new and the game size is old, and
 * Phaser's own resize check compares #game with the parent size it already holds, sees no change, and never refreshes.
 * The game stayed laid out for a larger screen, the scenario select in its wide layout, cut off right and bottom, until
 * the player changed the render resolution, which runs `updateScale` again. This watches for that gap and refreshes.
 */
import type Phaser from "phaser";

type Size = { readonly width: number; readonly height: number };

/** How far apart the two sizes may be before the game size counts as stale (Phaser rounds the game size). */
const SLOP = 1;
/** At most one refresh in this long, so sizes that can never agree are not refreshed every frame. */
export const STALE_REFRESH_MS = 500;

/** True when the game size has fallen behind a measured, non-empty parent size. */
export function gameSizeStale(gameSize: Size, parentSize: Size): boolean {
  if (parentSize.width <= 0 || parentSize.height <= 0) return false;
  return Math.abs(gameSize.width - parentSize.width) > SLOP || Math.abs(gameSize.height - parentSize.height) > SLOP;
}

/** The refreshes this has made, newest last, for the issue report's Layout lines. */
const fixes: string[] = [];

export function staleGameSizeFixes(): readonly string[] {
  return fixes;
}

/**
 * Checks before every frame whether the game size has fallen behind its parent's in RESIZE mode, and refreshes the
 * scale manager when it has. `resizeMode` is `Phaser.Scale.RESIZE`, passed in so this module never loads Phaser.
 */
export function installStaleGameSizeGuard(game: Phaser.Game, preStep: string, resizeMode: number): void {
  let last = Number.NEGATIVE_INFINITY;
  game.events.on(preStep, (time: number) => {
    const scale = game.scale;
    if (scale.scaleMode !== resizeMode || !gameSizeStale(scale.gameSize, scale.parentSize)) return;
    if (time - last < STALE_REFRESH_MS) return;
    last = time;
    const from = `${Math.round(scale.gameSize.width)}x${Math.round(scale.gameSize.height)}`;
    const to = `${Math.round(scale.parentSize.width)}x${Math.round(scale.parentSize.height)}`;
    fixes.push(`${new Date().toISOString().slice(11, 19)} ${from} -> ${to}`);
    if (fixes.length > 6) fixes.shift();
    scale.refresh();
  });
}
