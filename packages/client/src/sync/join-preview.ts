/**
 * What joining a sync space would mix (issue #1159): this device's synced saves, counted from its logical records
 * (`sync-types.ts` has the key scheme), beside the size of the space being joined. The join prompt shows it so a
 * player can keep this device's saves (merge), drop them for the space's (replace) or not join (cancel).
 */
import type { SpaceInfo } from "@mc/sync-worker/sync-protocol";
import { CAMPAIGN_SEATS_KEY } from "../live/campaign-seat-memory.js";
import { SEAT_BEACON_KEY } from "../live/seat-beacon.js";
import { RETAINED_PROGRESS_PREFIX } from "../progression/retained-progress.js";
import { isSyncExcludedKey } from "../save-data/device-keys.js";
import { SYNCED_MOD_PREFIX } from "../save-data/synced-mods.js";
import { SETTING_ENTRY_PREFIX } from "../save-data/synced-settings.js";

/** This device's synced saves by kind. A game counts once, by its meta record. */
export interface DeviceSaveCounts {
  readonly games: number;
  /** Won, lost, tied or abandoned. */
  readonly finishedGames: number;
  /** Still being played (`active`, or a game this build can't read). */
  readonly gamesInProgress: number;
  readonly campaigns: number;
  readonly decks: number;
  /**
   * Games removed from history whose progress is kept (`mc-retained-progress:<id>`, `progression/retained-progress.ts`):
   * the wins, points and achievements of games no longer listed. A device may hold nothing else, and joining would
   * still mix that history into the space, so they count as saves worth asking about.
   */
  readonly keptProgress: number;
  /** Every other synced record: other stores' rows and `mc-*` settings (progress, unlocks, preferences). */
  readonly other: number;
}

export interface JoinPreview {
  readonly device: DeviceSaveCounts;
  /** The space's counted bytes (`SpaceInfo.bytes`: encoded data plus per-row overhead, tombstones included). */
  readonly spaceBytes: number;
}

const GAME_META = /^game:.+:meta$/;
const GAME_PART = /^game:.+:(baseline|log:\d+)$/;
const CAMPAIGN_PREFIX = "db:mc-campaigns:campaigns:";
const FINISHED = new Set(["won", "lost", "tie", "abandoned"]);
/** A kept game's record key (`RETAINED_PROGRESS_PREFIX` under sync's `ls:`). */
const KEPT_PREFIX = `ls:${RETAINED_PROGRESS_PREFIX}`;

/** Whether sync carries the record under `key` (a per-device `mc-*` setting it doesn't). */
export function isSyncedKey(key: string): boolean {
  return !(key.startsWith("ls:") && isSyncExcludedKey(key.slice(3)));
}

/** Counts a device's records by kind; keys sync excludes are skipped. */
export function countDeviceSaves(
  records: readonly { readonly key: string; readonly value: unknown }[],
): DeviceSaveCounts {
  let finishedGames = 0;
  let gamesInProgress = 0;
  let campaigns = 0;
  let decks = 0;
  let keptProgress = 0;
  let other = 0;
  for (const { key, value } of records) {
    // Where the player's online seats are (#886, #1481) says nothing about what this device has saved.
    if (!isSyncedKey(key) || key === `ls:${SEAT_BEACON_KEY}` || key === `ls:${CAMPAIGN_SEATS_KEY}`) continue;
    if (GAME_META.test(key)) {
      const status = (value as { status?: unknown } | null)?.status;
      if (typeof status === "string" && FINISHED.has(status)) finishedGames++;
      else gamesInProgress++;
    } else if (GAME_PART.test(key)) {
      // Part of a game counted by its meta.
    } else if (key.startsWith(CAMPAIGN_PREFIX)) campaigns++;
    else if (key.startsWith("db:mc-decks:decks:")) decks++;
    else if (key.startsWith(KEPT_PREFIX)) keptProgress++;
    else other++;
  }
  return {
    games: finishedGames + gamesInProgress,
    finishedGames,
    gamesInProgress,
    campaigns,
    decks,
    keptProgress,
    other,
  };
}

/** Whether a device's counts hold anything at all. */
export function hasDeviceSaves(counts: DeviceSaveCounts): boolean {
  // Settings alone (a guide flag, an unlock pick) don't ask: only games, campaigns, decks and the kept progress of
  // removed games (earned history, as a game is) are worth a question.
  return counts.games + counts.campaigns + counts.decks + counts.keptProgress > 0;
}

/** The device's games, campaigns, decks and kept progress as they are now, to tell whether any changed since. */
export function savesFingerprint(records: readonly { readonly key: string; readonly hash: string }[]): string {
  return records
    .filter(({ key }) => !key.startsWith("ls:") || key.startsWith(KEPT_PREFIX))
    .map(({ key, hash }) => `${key} ${hash}`)
    .sort()
    .join("\n");
}

export function joinPreviewOf(
  records: readonly { readonly key: string; readonly value: unknown }[],
  space: Pick<SpaceInfo, "bytes">,
): JoinPreview {
  return { device: countDeviceSaves(records), spaceBytes: space.bytes };
}

/** A string row id as `sync-local.ts` writes it in a `db:` key (`encodePart`): "%", "/" and a leading "#" escaped. */
const keyPart = (id: string): string => id.replace(/%/g, "%25").replace(/\//g, "%2F").replace(/^#/, "%23");

/**
 * The records a join's "replace" deletes from this device (issue #1159): every synced record except the player's
 * settings (the space's win where it has them, and the rest are no history to replace), the mods
 * installed here (`ownMods`: replacing removes none), the game open on it, and what that game's meta names: its campaign and each seat's saved deck
 * (`SessionConfig.players[].deckId`), so the game still finishes into its campaign and its seats keep their decks.
 *
 * `SaveMeta.campaignId` is the campaign box's id ("trors"), not the run's: a run is keyed by its own id
 * (`campaign-<time>-<rand>`) and carries the box id in its value (`CampaignRecord.campaignId`). The meta can't tell
 * which run of that box the game belongs to, so every run of the box is spared.
 */
export function keysToReplace(
  records: readonly { readonly key: string; readonly value: unknown }[],
  openGameId: string | null,
  ownMods: ReadonlySet<string> = new Set(),
): string[] {
  const kept = new Set<string>();
  if (openGameId !== null) {
    const meta = records.find((record) => record.key === `game:${openGameId}:meta`)?.value as
      | { campaignId?: unknown; config?: { players?: unknown } }
      | null
      | undefined;
    const box = meta?.campaignId;
    if (typeof box === "string") {
      for (const { key, value } of records) {
        if (key.startsWith(CAMPAIGN_PREFIX) && (value as { campaignId?: unknown } | null)?.campaignId === box) {
          kept.add(key);
        }
      }
    }
    const players = meta?.config?.players;
    for (const player of Array.isArray(players) ? players : []) {
      const deckId = (player as { deckId?: unknown } | null)?.deckId;
      if (typeof deckId === "string") kept.add(`db:mc-decks:decks:${keyPart(deckId)}`);
    }
  }
  const openPrefix = openGameId === null ? null : `game:${openGameId}:`;
  const modPrefix = `ls:${SYNCED_MOD_PREFIX}`;
  const isOwnMod = (key: string): boolean => key.startsWith(modPrefix) && ownMods.has(key.slice(modPrefix.length));
  return records
    .map((record) => record.key)
    .filter(
      (key) =>
        isSyncedKey(key) &&
        !key.startsWith(`ls:${SETTING_ENTRY_PREFIX}`) &&
        !isOwnMod(key) &&
        !kept.has(key) &&
        (openPrefix === null || !key.startsWith(openPrefix)),
    );
}
