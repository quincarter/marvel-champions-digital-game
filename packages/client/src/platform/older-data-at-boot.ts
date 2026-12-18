/**
 * Whether this install already held a player's settings or unlocks when the app started, decided once at module load,
 * before anything of this launch writes (the Steam Deck and Bazzite launch writes `mc-settings` for its forced Fullscreen,
 * which would make a fresh install look like an update to the first-launch media flow, #1486). `main.ts` imports it first.
 * Null where there is no storage.
 */

/** Keys only a player's own play writes: their settings and their unlocks. */
export const PLAYER_KEYS: readonly string[] = ["mc-settings", "mc-unlocks"];

function snapshot(): boolean | null {
  try {
    const storage = globalThis.localStorage;
    if (!storage) return null;
    return PLAYER_KEYS.some((key) => storage.getItem(key) !== null);
  } catch {
    return null;
  }
}

let atBoot: boolean | null = snapshot();

/** True or false as the storage stood at boot; null when it could not be read. */
export function olderDataAtBoot(): boolean | null {
  return atBoot;
}

/** Tests only. */
export function setOlderDataAtBootForTests(value: boolean | null): void {
  atBoot = value;
}
