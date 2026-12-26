/**
 * Whether a new state is one command on from the version a table scenery (#1682) last saw, the only change one may
 * animate: an undo, a resume and a room guest's catch-up over several commands all show where things stand.
 */
export function oneCommandOn(
  seen: number,
  update: { readonly version: number; readonly resumedHistory: readonly unknown[] },
): boolean {
  return update.version === seen + 1 && update.resumedHistory.length === 0;
}

/**
 * The clock of a passing moment (a door, a title card): it starts only when it may, and from then on runs exactly while
 * the last draw showed it, so it is not spent behind a strip and does not stop while the player picks a target.
 */
export function shownClock(
  elapsed: number,
  deltaMs: number,
  now: { readonly mayStart: boolean; readonly drawn: boolean },
): number {
  return (elapsed === 0 ? now.mayStart : now.drawn) ? elapsed + Math.max(1, deltaMs) : elapsed;
}
