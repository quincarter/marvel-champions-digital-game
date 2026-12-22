/**
 * What the sync service needs to know about a move in progress (issue #1159): when a sign-in to the parcel's other
 * account must replace this device's saves with that account's, and which of them it may delete. Only a save proven to
 * be in the account being left is deleted; anything else stays on this device.
 */
import { RETAINED_PROGRESS_PREFIX } from "../progression/retained-progress.js";
import { lastSpaceOf } from "../sync/last-space.js";
import type { CodeStorage } from "../sync/sync-credentials.js";
import type { LogicalRecord, SyncStateStore } from "../sync/sync-types.js";
import type { ParcelStore } from "./parcel-store.js";

export interface MoveGuard {
  /**
   * Signing in to `space` on a device last synced with `last` (another space): null for the ordinary sign-in; else
   * replace this device's saves with the account's, keeping the records in `spare`.
   */
  replacing(
    last: string,
    space: string,
    records: readonly LogicalRecord[],
  ): Promise<{ readonly spare: ReadonlySet<string> } | null>;
  /** The account last left was deleted: nothing is proven to be in it any more. */
  forget(): Promise<void>;
}

const GAME = /^game:(.+):(?:meta|baseline|log:\d+)$/;

const isSaveKey = (key: string): boolean =>
  key.startsWith("game:") || key.startsWith("db:") || key.startsWith(`ls:${RETAINED_PROGRESS_PREFIX}`);

/** The save records `proven` does not hold as they are now; a game with any such record is spared whole. */
export function unprovenOf(records: readonly LogicalRecord[], proven: ReadonlyMap<string, string>): Set<string> {
  const out = new Set<string>();
  const games = new Set<string>();
  for (const { key, hash } of records) {
    if (!isSaveKey(key) || proven.get(key) === hash) continue;
    out.add(key);
    const game = GAME.exec(key)?.[1];
    if (game !== undefined) games.add(game);
  }
  for (const { key } of records) {
    const game = GAME.exec(key)?.[1];
    if (game !== undefined && games.has(game)) out.add(key);
  }
  return out;
}

async function hashesIn(state: SyncStateStore): Promise<[string, string][]> {
  const entries = await state.entries();
  return [...entries.values()]
    .filter((entry) => !entry.deleted && !entry.kept && !entry.against)
    .map((entry) => [entry.key, entry.hash]);
}

export function moveGuard(parcels: ParcelStore, state: SyncStateStore): MoveGuard {
  return {
    async replacing(last, space, records) {
      const parcel = await parcels.parcel();
      if (!parcel || parcel.phase === "finished") return null;
      const source = parcel.source.spaceId;
      const toSource = space === source;
      const fromSource = last === source && (parcel.target === null || parcel.target.spaceId === space);
      if (!toSource && !fromSource) return null;
      // Still linked to `last`, its state says; signed out, the note taken then does.
      const meta = await state.meta();
      const note = meta.spaceId === last ? null : await parcels.note();
      const hashes = meta.spaceId === last ? await hashesIn(state) : note?.spaceId === last ? note.hashes : null;
      // Nothing proven: the ordinary question, so the player decides.
      return hashes === null ? null : { spare: unprovenOf(records, new Map(hashes)) };
    },
    forget: () => parcels.putNote(null),
  };
}

/**
 * `state`, noting what was proven to be in the last synced account's space before it is forgotten (a sign-out clears it),
 * while a parcel is pending. A note that cannot be written only means the next sign-in asks instead.
 */
export function notingWhatIsLeft(state: SyncStateStore, parcels: ParcelStore, storage: CodeStorage): SyncStateStore {
  return {
    meta: () => state.meta(),
    setMeta: (meta) => state.setMeta(meta),
    entries: () => state.entries(),
    putEntries: (entries) => state.putEntries(entries),
    clear: async () => {
      try {
        const { spaceId } = await state.meta();
        if (spaceId !== null && spaceId === lastSpaceOf(storage)) {
          const parcel = await parcels.parcel();
          if (parcel && parcel.phase !== "finished") await parcels.putNote({ spaceId, hashes: await hashesIn(state) });
        }
      } catch {
        // As above.
      }
      await state.clear();
    },
  };
}
