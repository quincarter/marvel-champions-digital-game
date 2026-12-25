/** A small stable hash (FNV-1a), so a pick seeded by the game comes out the same after an undo, a redo or a reload. */
export function hashOf(words: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < words.length; i++) hash = Math.imul(hash ^ words.charCodeAt(i), 0x01000193);
  return hash >>> 0;
}

/** One of `items` for this seed, or undefined when there are none. */
export const seededPick = <T>(items: readonly T[], seed: string): T | undefined => items[hashOf(seed) % items.length];
