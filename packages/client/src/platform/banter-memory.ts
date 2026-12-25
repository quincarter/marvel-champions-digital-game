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

const isArrayOf = (value: unknown, is: (entry: never) => boolean): boolean =>
  Array.isArray(value) && value.every((entry) => typeof entry === "object" && entry !== null && is(entry as never));

/** What storage holds may be anything (another version's, or hand-edited): only a whole record is used. */
const isKept = (entry: unknown): boolean => {
  if (!Array.isArray(entry) || typeof entry[0] !== "string") return false;
  const record = entry[1] as Partial<BanterRecord> | null | undefined;
  return (
    isArrayOf(
      record?.marks,
      (mark: readonly unknown[]) => typeof mark[0] === "string" && typeof mark[1] === "number",
    ) &&
    isArrayOf(
      record?.said,
      (said: { slot?: unknown; version?: unknown; lineId?: unknown }) =>
        typeof said.slot === "number" && typeof said.version === "number" && typeof said.lineId === "string",
    )
  );
};

function read(): Kept {
  try {
    const kept: unknown = JSON.parse(globalThis.localStorage?.getItem(BANTER_MEMORY_KEY) ?? "[]");
    return Array.isArray(kept) ? (kept.filter(isKept) as Kept) : [];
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
