/**
 * "These games belong to a deck" (issue #1827 §1.2): which deck's record the games filed under another key count in. The
 * saved games are never rewritten: this is a small alias from one record key (`loose:<hero>:<aspects>`, or a deleted
 * deck's `custom:<id>`) to a saved deck's (`custom:<id>`), applied each time a record is folded. So it covers games that
 * arrive later from another device, and undoing it puts every game back.
 *
 * Kept in `localStorage` under one `mc-*` key, so the save-data export and device sync carry it. An undo is kept as an
 * entry with `to: null`, so it wins over an older assignment another device still holds (`mergeDeckAssignments`).
 * Aliases chain (`a` to `b`, `b` to `c`), which is what an edited copy carrying its record on needs (#1827 §1.3): the
 * links are the deck's history, and each game keeps its own card list. A chain only passes through decks that are gone
 * (`resolveDeckAssignments`).
 *
 * A stored value of a newer `version` than this build writes is read, never rewritten or stripped: no choice is saved
 * over it here, and a merge keeps its every field.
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

/** The shape this build writes. */
const VERSION = 1;

const sorted = (entries: Record<string, unknown>): Record<string, unknown> =>
  Object.fromEntries(Object.entries(entries).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));

const textOf = (decks: DeckAssignments): string => JSON.stringify({ version: VERSION, decks: sorted(decks) });

/** The stored value as it is, every field of it, or an empty object. */
function rawOf(value: unknown): Record<string, unknown> {
  try {
    const parsed: unknown = typeof value === "string" ? JSON.parse(value) : value;
    return typeof parsed === "object" && parsed !== null ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

const versionOf = (value: unknown): number => {
  const { version } = rawOf(value);
  return typeof version === "number" ? version : VERSION;
};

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
  try {
    if (versionOf(storage.getItem(DECK_ASSIGNMENTS_KEY)) > VERSION) return false;
  } catch {
    return false;
  }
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
  const from = new Map<string, unknown>(Object.keys(out).map((key) => [key, local]));
  for (const [key, entry] of Object.entries(parseDeckAssignments(remote))) {
    const had = out[key];
    // A tie (the same millisecond) settles the same way on both devices.
    if (!had || entry.at > had.at || (entry.at === had.at && String(entry.to) > String(had.to))) {
      out[key] = entry;
      from.set(key, remote);
    }
  }
  const newest = Math.max(versionOf(local), versionOf(remote));
  if (newest <= VERSION) return textOf(out);
  // A newer build's value: everything it holds is kept, and each chosen entry keeps every field it came with.
  const sides = [local, remote]
    .filter((side) => versionOf(side) === newest)
    .map(rawOf)
    .sort((a, b) => (JSON.stringify(a) < JSON.stringify(b) ? -1 : 1));
  const decks = Object.fromEntries(
    [...from].map(([key, side]) => [key, (rawOf(side)["decks"] as Record<string, unknown>)[key]]),
  );
  return JSON.stringify({
    ...Object.assign({}, ...sides),
    decks: sorted({ ...(Object.assign({}, ...sides.map((side) => side["decks"])) as object), ...decks }),
  });
}

/**
 * Each assigned key's deck now: the first deck along its chain that `isLive` still knows. A key that is itself live has
 * its own record, so its entry is ignored (a deleted deck a sync brought back keeps its games, and two entries pointing
 * at each other don't swap them), and a chain ends there. A key whose decks are all gone is left out, so its games are
 * loose again (and come back if the deck does).
 */
export function resolveDeckAssignments(stored: DeckAssignments, isLive: (key: string) => boolean): AssignedKeys {
  const out: Record<string, string> = {};
  for (const from of Object.keys(stored)) {
    if (isLive(from)) continue;
    const seen = new Set([from]);
    for (let at = stored[from]?.to; at && !seen.has(at); at = stored[at]?.to) {
      seen.add(at);
      // A precon is always there to count in; as a `from` it is never live, so its own games can still be moved on.
      if (!at.startsWith("starter:") && !isLive(at)) continue;
      out[from] = at;
      break;
    }
  }
  return out;
}

/**
 * The keys whose games would move if `from` were set to `to` (null: undone): `from` itself, and every key already
 * chained to it, whose games come along.
 */
export function keysMovedBy(
  stored: DeckAssignments,
  isLive: (key: string) => boolean,
  from: string,
  to: string | null,
): readonly string[] {
  const before = resolveDeckAssignments(stored, isLive);
  const after = resolveDeckAssignments({ ...stored, [from]: { to, at: 0 } }, isLive);
  return [...new Set([...Object.keys(before), ...Object.keys(after)])].filter((key) => before[key] !== after[key]);
}
