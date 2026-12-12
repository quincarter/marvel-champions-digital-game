/**
 * The installed mods a save-data file lists (issue #1424 §2). A pack's bytes stay out of the file (they live in the
 * `mc-packs` database, `packs/pack-store.ts`, and can run to many megabytes); the file names each one instead, so an
 * import on another device can say which are missing there and reinstall them from the Mod Store's catalog through
 * the store's own install (`mod-reinstall.ts`). Nothing here ever removes a pack.
 */
import { IdbPackStore, type InstalledPack } from "../packs/pack-store.js";

/** One installed pack, as a file lists it. */
export interface SavedPack {
  readonly id: string;
  readonly version: string;
  /** The pack's name, for the player. */
  readonly name: string;
  readonly kind: string;
  /**
   * It is known to be the Mod Store's own (its zip checksum was checked). False for a sideloaded pack, and for one installed
   * before the pack store kept where a pack came from.
   */
  readonly fromStore: boolean;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export function savedPackOf(pack: InstalledPack): SavedPack {
  return {
    id: pack.id,
    version: pack.version,
    name: pack.manifest.name,
    kind: pack.manifest.kind,
    fromStore: pack.source !== undefined,
  };
}

/** The installed packs as a file lists them, by id. */
export function savedPacksOf(installed: readonly InstalledPack[]): SavedPack[] {
  return installed.map(savedPackOf).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/** How long the list may take: on iOS an IndexedDB open can stay pending for good (#871). */
const LIST_MS = 5000;

/**
 * Reads the installed packs from `factory`'s `mc-packs` database and lists them. A store that cannot be read, or does not
 * answer in time, is null, which is not the same as none: neither an export nor a restore (which reads this with everything
 * else already replaced) is ever held up by it.
 */
export async function readSavedPacks(factory: IDBFactory, ms = LIST_MS): Promise<SavedPack[] | null> {
  const store = new IdbPackStore({ factory });
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<null>((resolve) => (timer = setTimeout(() => resolve(null), ms)));
  try {
    const packs = await Promise.race([store.list(), late]);
    return packs && savedPacksOf(packs);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    // Not waited for: a database that opens later still is closed then.
    void store.close().catch(() => undefined);
  }
}

/**
 * A file's `packs` list, checked: an entry without a string id and version is dropped, not refused, so a hand-edited
 * list never stops the rest of a restore. Undefined when the file has no list (one written before it did).
 */
export function parseSavedPacks(raw: unknown): SavedPack[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: SavedPack[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (!isRecord(item) || typeof item.id !== "string" || typeof item.version !== "string" || item.id === "") continue;
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    out.push({
      id: item.id,
      version: item.version,
      name: typeof item.name === "string" && item.name !== "" ? item.name : item.id,
      kind: typeof item.kind === "string" ? item.kind : "",
      fromStore: item.fromStore === true,
    });
  }
  return out;
}

/** The file's packs this device has no version of (an older or newer one installed counts as there). */
export function missingPacksOf(listed: readonly SavedPack[], installedIds: ReadonlySet<string>): SavedPack[] {
  return listed.filter((pack) => !installedIds.has(pack.id));
}
