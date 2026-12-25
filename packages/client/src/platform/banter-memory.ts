/**
 * What battle banter has already said in each saved game (#1681), so a reload neither repeats a threshold nor starts
 * the game's count over. Flavor alone: it is apart from the save and its checksum, and losing it only lets a line be
 * said twice. About this device, so it is not synced.
 */
import type { BanterMemory, BanterRecord } from "../view/battle-reactions-model.js";

const BANTER_MEMORY_KEY = "mc-banter-memory";
/** The games remembered, newest last. */
const GAMES_KEPT = 8;

type Kept = [game: string, record: BanterRecord][];

function read(): Kept {
  try {
    const kept: unknown = JSON.parse(globalThis.localStorage?.getItem(BANTER_MEMORY_KEY) ?? "[]");
    return Array.isArray(kept) ? (kept as Kept) : [];
  } catch {
    return [];
  }
}

export function banterMemory(): BanterMemory {
  return {
    load: (game) => read().find(([id]) => id === game)?.[1] ?? null,
    save: (game, record) => {
      const kept: Kept = [...read().filter(([id]) => id !== game), [game, record]];
      try {
        globalThis.localStorage?.setItem(BANTER_MEMORY_KEY, JSON.stringify(kept.slice(-GAMES_KEPT)));
      } catch {
        // A full or closed storage: the line may be said again after a reload.
      }
    },
  };
}
