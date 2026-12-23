/**
 * What runs around Past games' "Remove from history" (#1159): device sync registers one (`sync/sync-wiring.ts`) that
 * waits out a sync run in progress and keeps the next from starting until the removal settles, so no run's snapshot or
 * apply lands between a removed game's kept progress being written and the game being deleted (Codex review, PR #1403).
 * With none registered (sync never started, a test), the removal just runs.
 */
type RemovalGuard = <T>(work: () => Promise<T>, removing: readonly string[]) => Promise<T>;

let guard: RemovalGuard | null = null;

export function setSaveRemovalGuard(next: RemovalGuard | null): void {
  guard = next;
}

/** Runs a removal's `work` inside the registered guard, if any. `removing`: the games it is to delete. */
export function guardSaveRemoval<T>(work: () => Promise<T>, removing: readonly string[] = []): Promise<T> {
  return guard ? guard(work, removing) : work();
}
