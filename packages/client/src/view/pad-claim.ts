/**
 * Pad buttons a scene has claimed for itself while it shows (the room ready check's toast answers with X and R3).
 *
 * A press of a claimed button reaches the claiming scene's own binding and no other scene's (`scenes/board/input.ts`
 * asks `padButtonClaimedElsewhere` for every press, ahead of the intent it means), so a button that answers a prompt never
 * also does what it means on the screen under it (Expand on a decision popup, the guide's focus toggle). Layer combos
 * (LT + X) and bumper picks are not bare presses and are never held back. Buttons are standard-layout meaning indices
 * (`GAMEPAD_BUTTON`), after the Nintendo swap.
 */

const claims = new Map<string, ReadonlySet<number>>();

/** `owner` (a scene key) holds exactly `meanings` now; an empty list is no claim. */
export function claimPadButtons(owner: string, meanings: Iterable<number>): void {
  const next = new Set(meanings);
  if (next.size === 0) claims.delete(owner);
  else claims.set(owner, next);
}

export function releasePadButtons(owner: string): void {
  claims.delete(owner);
}

/** True when another scene than `scene` holds the button `meaning`. */
export function padButtonClaimedElsewhere(scene: string, meaning: number): boolean {
  for (const [owner, held] of claims) if (owner !== scene && held.has(meaning)) return true;
  return false;
}
