/**
 * "These games belong to a deck" (issue #1827 §1.2): which deck's record the games filed under another key count in. The
 * saved games are never rewritten: this is a small alias from one record key (`loose:<hero>:<aspects>`, or a deleted
 * deck's `custom:<id>`) to a saved deck's (`custom:<id>`), applied each time a record is folded. So it covers games that
 * arrive later from another device, and undoing it puts every game back.
 *
 * Kept in `localStorage` under one `mc-*` key, so the save-data export and device sync carry it. An undo is kept as an
 * entry with `to: null`, so it wins over an older assignment another device still holds (`mergeDeckAssignments`).
 * Aliases chain (`a` to `b`, `b` to `c`), which is what an edited copy carrying its record on needs (#1827 §1.3): the
 * links are the deck's history, and each game keeps its own card list.
 */
import { notifySaveDataChanged } from "../sync/save-data-changed.js";

export const DECK_ASSIGNMENTS_KEY = "mc-deck-assignments";

export interface DeckAssignment {
  /** The record key the games count under, or null once undone. */
  readonly to: string | null;
  /** Epoch milliseconds of the choice: the later one wins between devices. */
  readonly at: number;
}

export type DeckAssignments = Readonly<Record<string, DeckAssignment>>;

/** Record keys resolved to the deck each counts under now (`resolveDeckAssignments`). */
export type AssignedKeys = Readonly<Record<string, string>>;

type PrefStorage = Pick<Storage, "getItem" | "setItem">;

const browserStorage = (): PrefStorage | null => {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
};

export function parseDeckAssignments(raw: unknown): DeckAssignments {
  const out: Record<string, DeckAssignment> = {};
  try {
    const value = (typeof raw === "string" ? JSON.parse(raw) : raw) as { decks?: unknown } | null;
    if (typeof value?.decks !== "object" || value.decks === null) return out;
    for (const [from, entry] of Object.entries(value.decks as Record<string, unknown>)) {
      const { to, at } = (entry ?? {}) as { to?: unknown; at?: unknown };
      if (typeof at !== "number" || !Number.isFinite(at) || !(to === null || typeof to === "string")) continue;
      out[from] = { to, at };
    }
  } catch {
    return {};
  }
  return out;
}

const textOf = (decks: DeckAssignments): string =>
  JSON.stringify({
    version: 1,
    decks: Object.fromEntries(Object.entries(decks).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))),
  });

export function readDeckAssignments(storage: PrefStorage | null = browserStorage()): DeckAssignments {
  try {
    return parseDeckAssignments(storage?.getItem(DECK_ASSIGNMENTS_KEY) ?? null);
  } catch {
    return {};
  }
}

/** False when the store refused the write, so the screen can say it did not happen. */
function choose(from: string, to: string | null, now: number, storage: PrefStorage | null): boolean {
  if (!storage) return false;
  const decks = readDeckAssignments(storage);
  // Never at or before the entry it replaces, whatever a device's clock said then: this is the later choice.
  const at = Math.max(now, (decks[from]?.at ?? 0) + 1);
  try {
    storage.setItem(DECK_ASSIGNMENTS_KEY, textOf({ ...decks, [from]: { to, at } }));
  } catch {
    return false;
  }
  notifySaveDataChanged("progress");
  return true;
}

export const assignDeckGames = (
  from: string,
  to: string,
  now: number = Date.now(),
  storage: PrefStorage | null = browserStorage(),
): boolean => choose(from, to, now, storage);

export const unassignDeckGames = (
  from: string,
  now: number = Date.now(),
  storage: PrefStorage | null = browserStorage(),
): boolean => choose(from, null, now, storage);

/** Device sync's (and an added export's) merge of two stored values: each key keeps its later choice. */
export function mergeDeckAssignments(local: unknown, remote: unknown): string {
  const out: Record<string, DeckAssignment> = { ...parseDeckAssignments(local) };
  for (const [from, entry] of Object.entries(parseDeckAssignments(remote))) {
    const had = out[from];
    // A tie (the same millisecond) settles the same way on both devices.
    if (!had || entry.at > had.at || (entry.at === had.at && String(entry.to) > String(had.to))) out[from] = entry;
  }
  return textOf(out);
}

/**
 * Each assigned key's deck now: the last deck along its chain that `isLive` still knows. A key whose decks are all gone
 * is left out, so its games are loose again (and come back if the deck does).
 */
export function resolveDeckAssignments(stored: DeckAssignments, isLive: (key: string) => boolean): AssignedKeys {
  const out: Record<string, string> = {};
  for (const from of Object.keys(stored)) {
    const seen = new Set([from]);
    let live: string | null = null;
    for (let at = stored[from]?.to; at && !seen.has(at); at = stored[at]?.to) {
      seen.add(at);
      if (isLive(at)) live = at;
    }
    if (live) out[from] = live;
  }
  return out;
}
