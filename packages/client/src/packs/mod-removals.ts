/**
 * How many mods the player has removed since the app started. A read of the pack store that a removal overlapped may
 * still name the removed mod, so it must not put it back on the synced list (`save-data/synced-mods.ts`).
 */
let removals = 0;

export const noteModRemoval = (): void => void removals++;

export const modRemovalCount = (): number => removals;
