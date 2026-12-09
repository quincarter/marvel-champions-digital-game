/**
 * Records that merge instead of one side winning. `mc-unlocks` is the player's unlock picks and the points they spent,
 * and two devices that each opened things must not lose either set. The shape is `UnlockPrefs` (`progression/unlocks.ts`)
 * plus `version`; this module reads it as plain JSON so sync doesn't import the content pool.
 */

type Json = Record<string, unknown>;

/** The version `parseUnlockPrefs` trusts charges from (`UNLOCK_PREFS_VERSION`); other versions' charges are dropped. */
const CHARGES_VERSION = 2;

const parse = (raw: unknown): Json | null => {
  if (typeof raw !== "string") return null;
  try {
    const value: unknown = JSON.parse(raw);
    return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Json) : null;
  } catch {
    return null;
  }
};

const strings = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];

const union = (a: unknown, b: unknown): string[] => [...new Set([...strings(a), ...strings(b)])].sort();

function chargesOf(prefs: Json): { id: string; points: number }[] {
  if (prefs.version !== CHARGES_VERSION || !Array.isArray(prefs.charges)) return [];
  return prefs.charges.filter(
    (c): c is { id: string; points: number } =>
      typeof c === "object" &&
      c !== null &&
      typeof (c as { id?: unknown }).id === "string" &&
      typeof (c as { points?: unknown }).points === "number",
  );
}

/**
 * Merges two stored `mc-unlocks` values (JSON text) so that neither player's picks or spending is lost:
 *  - `heroIds`, `campaignIds`, `scenarioIds`: the union (sorted), since each id is something a player opened.
 *  - `charges`: the union by id, taking the larger `points` for an id on both sides. Charges never shrink and spent
 *    points are earned-minus-charged, so keeping every charge never gives back points the player already used. Only
 *    charges stored at the current version count, as when the app loads them.
 *  - `unlockAll`, `officialPrintAndPlay`: on if either side has them on (the more open choice; both are free to turn
 *    off).
 *  - `freePicks`: the side switched last wins (`freePicksAt`), since turning it off must hold: points apply again.
 *    With no stamp on either side, or equal stamps, it is on if either side has it on. A device whose clock runs ahead
 *    wins a close call, the usual limit of keeping the latest change.
 *  - `version`: the current charges version, whichever sides had it; any other field comes from the first value, then
 *    the second.
 * Text that isn't a JSON object loses to text that is; two bad values give the first.
 */
export function mergeUnlocks(a: unknown, b: unknown): string {
  const left = parse(a);
  const right = parse(b);
  if (!left && !right) return typeof a === "string" ? a : "{}";
  if (!right) return a as string;
  if (!left) return b as string;
  const charges = new Map<string, number>();
  for (const charge of [...chargesOf(left), ...chargesOf(right)]) {
    charges.set(charge.id, Math.max(charges.get(charge.id) ?? 0, charge.points));
  }
  const merged: Json = {
    ...right,
    ...left,
    version: CHARGES_VERSION,
    unlockAll: left.unlockAll === true || right.unlockAll === true,
    heroIds: union(left.heroIds, right.heroIds),
    campaignIds: union(left.campaignIds, right.campaignIds),
    scenarioIds: union(left.scenarioIds, right.scenarioIds),
    charges: [...charges].sort(([x], [y]) => (x < y ? -1 : 1)).map(([id, points]) => ({ id, points })),
  };
  if (left.officialPrintAndPlay === true || right.officialPrintAndPlay === true) merged.officialPrintAndPlay = true;
  const leftAt = stampOf(left.freePicksAt);
  const rightAt = stampOf(right.freePicksAt);
  const freePicks =
    leftAt === rightAt
      ? left.freePicks === true || right.freePicks === true
      : (leftAt > rightAt ? left : right).freePicks === true;
  delete merged.freePicks;
  delete merged.freePicksAt;
  if (freePicks) merged.freePicks = true;
  if (leftAt > 0 || rightAt > 0) merged.freePicksAt = Math.max(leftAt, rightAt);
  return JSON.stringify(merged);
}

/** A stored `freePicksAt`, or 0 when it is missing or not a number. */
const stampOf = (value: unknown): number => (typeof value === "number" && Number.isFinite(value) ? value : 0);

/** The cap `readModInstalls` keeps (`progression/mod-installs.ts`); a longer merged record would lose entries on read. */
const MOD_INSTALLS_MAX_ENTRIES = 500;

/**
 * Merges two stored `mc-mod-installs` values (`{ <pack id>: <pack kind> }`): the install record only grows, so both
 * devices' packs are kept. A pack on both sides keeps the first kind seen (the first value's, as `noteModInstalls`
 * keeps a pack's first kind). Non-string kinds are dropped; the result holds at most 500 entries (the reader's cap),
 * the first value's before the second's. Text that isn't a JSON object loses to text that is; two bad values give the first.
 */
export function mergeModInstalls(a: unknown, b: unknown): string {
  const left = parse(a);
  const right = parse(b);
  if (!left && !right) return typeof a === "string" ? a : "{}";
  if (!right) return a as string;
  if (!left) return b as string;
  const out: Record<string, string> = {};
  for (const record of [left, right]) {
    for (const [id, kind] of Object.entries(record)) {
      if (Object.keys(out).length >= MOD_INSTALLS_MAX_ENTRIES) break;
      if (typeof kind === "string" && !Object.hasOwn(out, id)) out[id] = kind;
    }
  }
  return JSON.stringify(out);
}

/**
 * Merges two stored `mc-retained-progress` values (`{ <game id>: <kept row> }`, `progression/retained-progress.ts`):
 * what removed games earned only grows, so two devices that each removed games keep both sets. A game on both sides
 * keeps the first value's row (a game's row never changes once kept). Entries that are not objects are dropped. Text
 * that isn't a JSON object loses to text that is; two bad values give the first.
 */
export function mergeRetainedProgress(a: unknown, b: unknown): string {
  const left = parse(a);
  const right = parse(b);
  if (!left && !right) return typeof a === "string" ? a : "{}";
  if (!right) return a as string;
  if (!left) return b as string;
  const out: Json = {};
  for (const record of [left, right]) {
    for (const [id, row] of Object.entries(record)) {
      if (typeof row === "object" && row !== null && !Array.isArray(row) && !Object.hasOwn(out, id)) out[id] = row;
    }
  }
  return JSON.stringify(out);
}

/** Merge functions by logical key, for `SyncEngineDeps.mergers`. */
export const DEFAULT_MERGERS: Readonly<Record<string, (local: unknown, remote: unknown) => string>> = {
  "ls:mc-unlocks": mergeUnlocks,
  "ls:mc-mod-installs": mergeModInstalls,
  "ls:mc-retained-progress": mergeRetainedProgress,
};
