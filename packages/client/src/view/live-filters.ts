/**
 * The filters over Play online's "Live now" rooms (#1598), as plain data. The list is small (at most `LIVE_LIST_MAX` a
 * server), so it is filtered where it is drawn: the search is the shared fuzzy one (`queryScoreOf`, accents and typos
 * forgiven), over the scenario, the room's name and the host's name.
 */
import {
  sameRoomBuild,
  type LiveRoomEntry,
  type RoomBuild,
  type TablePlanDifficulty,
} from "@mc/sync-worker/room-protocol";
import { queryScoreOf } from "./deck-search.js";
import { isLiveHidden, type LiveHidden } from "../platform/live-hidden.js";
import type { LiveListEntry } from "./online-model.js";

/** How a room is played: a Standard room (no campaign), a campaign run, Epic or Competitive. */
export type LiveKind = "standard" | "campaign" | "epic" | "competitive";
export const LIVE_KINDS: readonly LiveKind[] = ["standard", "campaign", "epic", "competitive"];

export interface LiveFilters {
  /** Fuzzy text over the scenario, the room's name and the host. */
  readonly query: string;
  /** null: any. A room whose host has not picked a difficulty yet matches only "any". */
  readonly difficulty: TablePlanDifficulty | null;
  readonly kind: LiveKind | null;
  /** A language code (`LiveRoomEntry.lang`), or null for any. */
  readonly lang: string | null;
  /** Only rooms with a free seat. */
  readonly seatsFree: boolean;
  /** Only rooms whose game has not started. */
  readonly notStarted: boolean;
  /** Only rooms on this device's build (the ones it can sit in). On by default. */
  readonly sameBuild: boolean;
  /** Show the rooms the player hid, to show them again. */
  readonly showHidden: boolean;
}

export const DEFAULT_LIVE_FILTERS: LiveFilters = {
  query: "",
  difficulty: null,
  kind: null,
  lang: null,
  seatsFree: false,
  notStarted: false,
  sameBuild: true,
  showHidden: false,
};

export const liveKindOf = (entry: Pick<LiveRoomEntry, "kind" | "campaign">): LiveKind =>
  entry.kind ?? (entry.campaign ? "campaign" : "standard");

/** How many filters narrow the list beyond the defaults (the search and hidden rooms not counted). */
export const activeLiveFilters = (f: LiveFilters): number =>
  [f.difficulty !== null, f.kind !== null, f.lang !== null, f.seatsFree, f.notStarted, !f.sameBuild].filter(Boolean)
    .length;

/**
 * Whether one listing passes. A listing from an older directory has no build: "same build" can't judge it and keeps
 * it (joining still checks). Hidden rooms pass only with `showHidden`.
 */
export function liveEntryPasses(
  entry: LiveListEntry,
  f: LiveFilters,
  mine: { readonly build: RoomBuild | undefined; readonly hidden: LiveHidden },
): boolean {
  if (!f.showHidden && isLiveHidden(entry, mine.hidden)) return false;
  if (f.difficulty !== null && entry.difficulty !== f.difficulty) return false;
  if (f.kind !== null && liveKindOf(entry) !== f.kind) return false;
  if (f.lang !== null && entry.lang !== f.lang) return false;
  if (f.seatsFree && entry.seatsTaken >= entry.seatsTotal) return false;
  if (f.notStarted && entry.started) return false;
  if (f.sameBuild && entry.build && !sameRoomBuild(mine.build, entry.build)) return false;
  if (f.query.trim() !== "") {
    const score = queryScoreOf(f.query, { primary: [entry.scenario, entry.name], secondary: [entry.host] });
    if (score === null) return false;
  }
  return true;
}

export function filterLive(
  entries: readonly LiveListEntry[],
  f: LiveFilters,
  mine: { readonly build: RoomBuild | undefined; readonly hidden: LiveHidden },
): LiveListEntry[] {
  return entries.filter((entry) => liveEntryPasses(entry, f, mine));
}

/** The languages the listed rooms are in, for the language filter's choices (sorted, each once). */
export const liveLanguagesOf = (entries: readonly LiveRoomEntry[]): string[] =>
  [...new Set(entries.flatMap((e) => (e.lang ? [e.lang] : [])))].sort();
