/**
 * Records that merge instead of one side winning. `mc-unlocks` is the player's unlock picks and the points they spent,
 * and two devices that each opened things must not lose either set. The shape is `UnlockPrefs`
 * (`progression/unlocks.ts`) plus `version`; this module reads it as plain JSON so sync doesn't import the content
 * pool.
 */
import { DECK_ASSIGNMENTS_KEY, mergeDeckAssignments } from "../platform/deck-assignments.js";
import { UNLOCK_SPLASH_SEEN_KEY, mergeUnlockSplashSeen } from "../platform/unlock-splash-seen.js";
import { CAMPAIGN_SEATS_KEY, mergeCampaignSeats } from "../live/campaign-seat-memory.js";
import { mergeSeatBeacons, SEAT_BEACON_KEY } from "../live/seat-beacon.js";
import { RETAINED_PROGRESS_PREFIX } from "../progression/retained-progress.js";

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
 *  - `freePicksSwitches`: kept only with Free picks on, from the side whose Free picks choice won. Where both hold the same
 *    choice, switch by switch, the one pressed last (on, in a tie), so a switch turned off on one device holds. What is
 *    off after that leaves the lists above.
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
  delete merged.freePicksSwitches;
  delete merged.freePicksAt;
  if (freePicks) merged.freePicks = true;
  if (freePicks) {
    const sides = leftAt === rightAt ? [left, right] : [leftAt > rightAt ? left : right];
    const switches = mergeSwitches(sides.map((side) => side.freePicksSwitches).filter(isJson));
    if (switches) merged.freePicksSwitches = switches;
  }
  // The lists are a union, so a switch turned off on one device takes its pick out of them: it must not come back.
  for (const [list, kind] of PICK_LISTS) {
    merged[list] = (merged[list] as string[]).filter((id) => !isOff(merged.freePicksSwitches, `${kind}:${id}`));
  }
  if (leftAt > 0 || rightAt > 0) merged.freePicksAt = Math.max(leftAt, rightAt);
  return JSON.stringify(merged);
}

/** The hand-opened lists, with the kind their ids carry in a switch's key. */
const PICK_LISTS = [
  ["heroIds", "hero"],
  ["campaignIds", "campaign"],
  ["scenarioIds", "scenario"],
] as const;

const isOff = (switches: unknown, key: string): boolean =>
  isJson(switches) && isJson(switches[key]) && switches[key].on === false;

const isJson = (value: unknown): value is Json => typeof value === "object" && value !== null && !Array.isArray(value);

/** Free picks' switches from each side that has them, the one pressed last per key; undefined when no side has any. */
function mergeSwitches(sides: readonly Json[]): Json | undefined {
  if (sides.length === 0) return undefined;
  const out: Record<string, { on: boolean; at: number }> = {};
  for (const [key, one] of sides.flatMap((side) => Object.entries(side))) {
    if (!isJson(one) || typeof one.on !== "boolean") continue;
    const next = { on: one.on, at: stampOf(one.at) };
    const had = out[key];
    if (!had || next.at > had.at || (next.at === had.at && next.on)) out[key] = next;
  }
  return Object.fromEntries(Object.entries(out).sort(([x], [y]) => (x < y ? -1 : 1)));
}

/** A stored `freePicksAt`, or 0 when it is missing or not a number. */
const stampOf = (value: unknown): number => (typeof value === "number" && Number.isFinite(value) ? value : 0);

/**
 * The cap `readModInstalls` keeps (`progression/mod-installs.ts`); a longer merged record would lose entries on read.
 */
const MOD_INSTALLS_MAX_ENTRIES = 500;

/**
 * Merges two stored `mc-mod-installs` values (`{ <pack id>: <pack kind> }`): the install record only grows, so both
 * devices' packs are kept. A pack on both sides keeps the first kind seen (the first value's, as `noteModInstalls`
 * keeps a pack's first kind). Non-string kinds are dropped; the result holds at most 500 entries (the reader's cap),
 * the first value's before the second's. Text that isn't a JSON object loses to text that is; two bad values give the
 * first.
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

/** How many values a JSON value holds at its leaves (a backfilled summary holds more than the one it filled in). */
const leafCount = (value: unknown): number =>
  typeof value === "object" && value !== null
    ? Object.values(value).reduce<number>((n, v) => n + leafCount(v), 0)
    : value === undefined
      ? 0
      : 1;

/**
 * Picks between two stored rows of one removed game (`mc-retained-progress:<game id>`,
 * `progression/retained-progress.ts`). A row is rewritten while its game is still saved (a removal whose delete failed,
 * then a summary backfill), so two devices can hold different rows for the same game. The newer reading of the save
 * wins, whichever device syncs first:
 *  1. the higher `updatedAt` (the save's stamp: a backfill raises it, `IdbGameStorage.setSummary`);
 *  2. then the row whose summary holds more values (a backfill only adds counters);
 *  3. then the larger text, so a tie still gives the same row in either order.
 * Text that isn't a row's JSON object loses to text that is; of two bad values a string beats a non-string, then the
 * larger text (a non-string compared by its JSON) wins. Always answers one of the two values as given, never a new one.
 */
export function mergeRetainedRow(a: unknown, b: unknown): string {
  const left = parse(a);
  const right = parse(b);
  const text = (v: unknown): string => (typeof v === "string" ? v : "");
  if (!left || !right) {
    if (left) return a as string;
    if (right) return b as string;
    if ((typeof a === "string") !== (typeof b === "string")) return (typeof a === "string" ? a : b) as string;
    const order = (v: unknown): string => (typeof v === "string" ? v : (JSON.stringify(v) ?? String(v)));
    return (order(a) >= order(b) ? a : b) as string;
  }
  const ranks = [
    (row: Json) => (typeof row.updatedAt === "number" && Number.isFinite(row.updatedAt) ? row.updatedAt : 0),
    (row: Json) => leafCount(row.summary),
  ];
  for (const rank of ranks) {
    const l = rank(left);
    const r = rank(right);
    if (l !== r) return l > r ? (a as string) : (b as string);
  }
  return text(a) >= text(b) ? (a as string) : (b as string);
}

/** A key that ends in `*` in `DEFAULT_MERGERS` (or a `SyncEngineDeps.mergers`) merges every key it starts. */
const PREFIX_MARK = "*";

/** Merge functions by logical key, for `SyncEngineDeps.mergers`; a key ending in `*` is a prefix (`mergerFor`). */
export const DEFAULT_MERGERS: Readonly<Record<string, (local: unknown, remote: unknown) => string>> = {
  "ls:mc-unlocks": mergeUnlocks,
  "ls:mc-mod-installs": mergeModInstalls,
  [`ls:${UNLOCK_SPLASH_SEEN_KEY}`]: mergeUnlockSplashSeen,
  [`ls:${SEAT_BEACON_KEY}`]: mergeSeatBeacons,
  [`ls:${CAMPAIGN_SEATS_KEY}`]: mergeCampaignSeats,
  [`ls:${DECK_ASSIGNMENTS_KEY}`]: mergeDeckAssignments,
  [`ls:${RETAINED_PROGRESS_PREFIX}${PREFIX_MARK}`]: mergeRetainedRow,
};

/** The merger for a logical key: the one named for it exactly, else the one whose `*` prefix it starts with. */
export function mergerFor(
  key: string,
  mergers: Readonly<Record<string, (local: unknown, remote: unknown) => string>> = DEFAULT_MERGERS,
): ((local: unknown, remote: unknown) => string) | undefined {
  if (Object.hasOwn(mergers, key)) return mergers[key];
  for (const [name, merge] of Object.entries(mergers)) {
    if (name.endsWith(PREFIX_MARK) && key.startsWith(name.slice(0, -PREFIX_MARK.length))) return merge;
  }
  return undefined;
}
