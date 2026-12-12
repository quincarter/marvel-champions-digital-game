/**
 * The Trophy Room (`scenes/trophy-room.ts`), as plain data: the rank header and one list of rows, every achievement
 * grouped by family (docs/achievements.md). What is earned, and the rank, is `progression/achievements.ts`'s; this
 * module only words and orders it. State is always a word as well as a look (EARNED / LOCKED / SOON), never color alone.
 */
import { artLanguageNow } from "../art/art-source.js";
import type { SearchDocument } from "./deck-search.js";
import { t, type MessageKey } from "../i18n/translate.js";
import { achievementTextIn } from "../progression/achievements-es.js";
import {
  ACHIEVEMENT_FAMILIES,
  rankProgressOf,
  type AchievementFamily,
  type AchievementStatus,
} from "../progression/achievements.js";

export type TrophyState = "earned" | "locked" | "untracked";

export interface TrophyHeader {
  /** "Rank 3 of 9". */
  readonly rankLabel: string;
  readonly title: string;
  /** "1,250 lifetime points". */
  readonly pointsLabel: string;
  /** 0 to 1 toward the next rank; 1 at the top. */
  readonly fraction: number;
  /** "300 to Street-Level Legend" or "Top rank". */
  readonly nextLabel: string;
  /** "12 of 140 achievements". */
  readonly earnedLabel: string;
}

export type AchievementTrophyRow = Extract<TrophyRow, { readonly kind: "achievement" }>;

export type TrophyRow =
  | {
      readonly kind: "section";
      readonly id: AchievementFamily;
      readonly title: string;
      /** "3 of 7 · 43%". */
      readonly count: string;
      /** Its achievements are listed under it; a folded family shows only this heading. */
      readonly expanded: boolean;
    }
  | {
      /**
       * A pack's heading inside the Mods family (docs/custom-content-packs.md section 11.12): the achievements the pack
       * defines follow it. A label only: it does not fold or open.
       */
      readonly kind: "group";
      readonly id: string;
      readonly title: string;
      /** "1 of 3". */
      readonly count: string;
    }
  | {
      readonly kind: "achievement";
      readonly id: string;
      readonly name: string;
      /** What it takes (a locked one says how to earn it), or the "Tracked from a future update" note. */
      readonly detail: string;
      readonly state: TrophyState;
      /** "EARNED", "LOCKED" or "SOON". */
      readonly stateLabel: string;
      /** "+25 points" or "Silly pack"; empty for none. */
      readonly reward: string;
      readonly progress: { readonly current: number; readonly target: number; readonly fraction: number } | null;
      /** "3 / 10". */
      readonly progressLabel: string;
      /** The pack that defines it, for a pack's own achievement; absent on the game's. */
      readonly packName?: string;
    };

/** The words a family heading and a rank go by, in the app's language (`trophies.family.*`, `trophies.rank.*`). */
export const familyLabelOf = (id: AchievementFamily): string => t(`trophies.family.${id}` as MessageKey);
export const rankTitleOf = (rank: number): string => t(`trophies.rank.${rank}` as MessageKey);

/** "Tracked from a future update" (the sentence a soon-to-count achievement's description ends with). */
export const trackedLater = (): string => t("trophies.trackedLater");
export const TRACKED_LATER = "Tracked from a future update";

/** 1250 becomes "1,250": a fixed grouping, so a screenshot reads the same in any locale. */
export const formatTrophyNumber = (n: number): string => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");

export function trophyHeaderOf(lifetimePoints: number, statuses: readonly AchievementStatus[]): TrophyHeader {
  const progress = rankProgressOf(lifetimePoints);
  // The game's own achievements only: the total must not move as packs come and go (the Mods section counts its own).
  const base = statuses.filter((s) => s.def.family !== "mods");
  const earned = base.filter((s) => s.earned).length;
  return {
    rankLabel: t("trophies.rankOf", { rank: progress.rank.rank }),
    title: rankTitleOf(progress.rank.rank),
    pointsLabel: t("trophies.lifetimePoints", { points: formatTrophyNumber(lifetimePoints) }),
    fraction: progress.fraction,
    nextLabel: progress.next
      ? t("trophies.toNext", {
          points: formatTrophyNumber(progress.next.threshold - lifetimePoints),
          title: rankTitleOf(progress.next.rank),
        })
      : t("trophies.topRank"),
    earnedLabel: t("trophies.earnedOf", { earned, total: base.length }),
  };
}

function rewardOf(status: AchievementStatus): string {
  if (status.def.points > 0) return t("trophies.reward.points", { points: status.def.points });
  if (status.def.family === "mods") return t("trophies.reward.none");
  return status.def.rewardPackId ? t("trophies.reward.silly") : "";
}

/** How the list is ordered (#479): the book's own order, how far along, what it is worth, or by name. */
export type TrophySort = "category" | "completion" | "points" | "name";

export const TROPHY_SORT_IDS: readonly TrophySort[] = ["category", "completion", "points", "name"];

/** The four sorts with their words in the app's language, read when the chips draw. */
export const trophySorts = (): readonly { readonly id: TrophySort; readonly label: string }[] =>
  TROPHY_SORT_IDS.map((id) => ({ id, label: t(`trophies.sort.${id}` as MessageKey) }));

/**
 * The player's view of the list: its order, and which families are open. Kept between visits
 * (`platform/trophy-room-view.ts`).
 */
export interface TrophyView {
  readonly sort: TrophySort;
  readonly descending: boolean;
  readonly expanded: ReadonlySet<AchievementFamily>;
  /** Earned achievements are left out of the list (#1424); off by default. */
  readonly hideEarned: boolean;
}

/** Every family starts folded (#479), in the book's order. */
export const DEFAULT_TROPHY_VIEW: TrophyView = {
  sort: "category",
  descending: false,
  expanded: new Set(),
  hideEarned: false,
};

/** The book's order with every family open: the whole list, as `trophyRowsOf` gives it when asked for no view. */
export const ALL_OPEN_TROPHY_VIEW: TrophyView = {
  ...DEFAULT_TROPHY_VIEW,
  expanded: new Set(ACHIEVEMENT_FAMILIES.map((f) => f.id)),
};

/** "Complete % ▼", for the Filters button. */
export function trophySortLabel(view: Pick<TrophyView, "sort" | "descending">): string {
  const label = trophySorts().find((s) => s.id === view.sort)?.label ?? t("trophies.sort.category");
  return `${label} ${view.descending ? "▼" : "▲"}`;
}

/** How far along one achievement is: 1 once earned, else its bar's share, else 0. */
function completionOf(status: AchievementStatus): number {
  if (status.earned) return 1;
  const p = status.progress;
  return p && p.target > 0 ? Math.min(1, p.current / p.target) : 0;
}

/**
 * Orders `items` by `key` (numbers or names), ties in the book's order (`index`) whichever way the sort runs, so a
 * family of equals keeps the order a player learned.
 */
function ordered<T>(items: readonly T[], key: (item: T) => number | string, index: (item: T) => number, desc: boolean) {
  return [...items].sort((a, b) => {
    const ka = key(a);
    const kb = key(b);
    const by = typeof ka === "string" ? ka.localeCompare(kb as string) : ka - (kb as number);
    if (by !== 0) return desc ? -by : by;
    return index(a) - index(b);
  });
}

/** One achievement's row: its words, state, reward and progress. */
function achievementRowOf(status: AchievementStatus): AchievementTrophyRow {
  const state: TrophyState = !status.def.tracked ? "untracked" : status.earned ? "earned" : "locked";
  const progress = status.progress
    ? {
        current: status.progress.current,
        target: status.progress.target,
        fraction: status.progress.target > 0 ? Math.min(1, status.progress.current / status.progress.target) : 0,
      }
    : null;
  const words = achievementTextIn(status.def, artLanguageNow());
  return {
    kind: "achievement",
    id: status.def.id,
    name: words.name,
    detail: state === "untracked" ? `${words.description} ${trackedLater()}.` : words.description,
    state,
    stateLabel: t(
      state === "earned"
        ? "trophies.state.earned"
        : state === "locked"
          ? "trophies.state.locked"
          : "trophies.state.soon",
    ),
    reward: rewardOf(status),
    progress,
    progressLabel: progress ? `${progress.current} / ${progress.target}` : "",
    ...(status.def.pack ? { packName: status.def.pack.name } : {}),
  };
}

/**
 * The list's rows under `view`: a heading per family, sorted, with the family's achievements (sorted the same way)
 * under it when it is open. A family's completion is its earned share and its points the sum of what its achievements
 * are worth.
 */
export function trophyRowsOf(
  statuses: readonly AchievementStatus[],
  view: TrophyView = ALL_OPEN_TROPHY_VIEW,
): readonly TrophyRow[] {
  const rows: TrophyRow[] = [];
  const order = new Map(statuses.map((s, i) => [s.def.id, i]));
  const families = ACHIEVEMENT_FAMILIES.map((family, index) => {
    const members = statuses.filter((s) => s.def.family === family.id);
    const earned = members.filter((s) => s.earned).length;
    return {
      family,
      index,
      members,
      earned,
      completion: members.length > 0 ? earned / members.length : 0,
      points: members.reduce((sum, s) => sum + s.def.points, 0),
    };
  }).filter((f) => f.members.length > 0);
  const familyKey = (f: (typeof families)[number]): number | string =>
    view.sort === "completion"
      ? f.completion
      : view.sort === "points"
        ? f.points
        : view.sort === "name"
          ? familyLabelOf(f.family.id)
          : f.index;
  const statusKey = (s: AchievementStatus): number | string =>
    view.sort === "completion"
      ? completionOf(s)
      : view.sort === "points"
        ? s.def.points
        : view.sort === "name"
          ? achievementTextIn(s.def, artLanguageNow()).name
          : order.get(s.def.id)!;
  for (const f of ordered(families, familyKey, (x) => x.index, view.descending)) {
    const expanded = view.expanded.has(f.family.id);
    rows.push({
      kind: "section",
      id: f.family.id,
      title: familyLabelOf(f.family.id),
      count: t("trophies.familyCount", {
        earned: f.earned,
        total: f.members.length,
        percent: Math.round(f.completion * 100),
      }),
      expanded,
    });
    if (!expanded) continue;
    const listed = view.hideEarned ? f.members.filter((s) => !s.earned) : f.members;
    const sorted = ordered(listed, statusKey, (s) => order.get(s.def.id)!, view.descending);
    // Inside Mods, the game's own achievements come first and each pack's follow under its own heading.
    const packIds = [...new Set(sorted.flatMap((s) => (s.def.pack ? [s.def.pack.id] : [])))];
    const grouped = [
      ...sorted.filter((s) => !s.def.pack).map((status) => ({ status, heading: null as TrophyRow | null })),
      ...packIds.flatMap((packId) => {
        const members = sorted.filter((s) => s.def.pack?.id === packId);
        // The heading counts the whole pack, as the family's does: what Hide earned leaves out is still earned.
        const pack = f.members.filter((s) => s.def.pack?.id === packId);
        const heading: TrophyRow = {
          kind: "group",
          id: packId,
          title: members[0]!.def.pack!.name,
          count: t("trophies.groupCount", { earned: pack.filter((s) => s.earned).length, total: pack.length }),
        };
        return members.map((status, i) => ({ status, heading: i === 0 ? heading : null }));
      }),
    ];
    for (const { status, heading } of grouped) {
      if (heading) rows.push(heading);
      rows.push(achievementRowOf(status));
    }
  }
  return rows;
}

/**
 * Whether `query` searches at all: it holds a letter or a digit. Spaces and punctuation alone match nothing worth
 * listing (every word of nothing matches everything), so the families stay up.
 */
export const isTrophySearch = (query: string): boolean => /[\p{L}\p{N}]/u.test(query);

/**
 * What the search worker looks in for each achievement (`scenes/trophy-room/trophy-search.ts`): what the card shows,
 * the name first, then the description in the app's language, the pack and the family. Document order is the book's, so
 * ties in the ranking keep it. What is earned is not in them: `hideEarned` is applied to the answer.
 */
export function trophySearchDocumentsOf(statuses: readonly AchievementStatus[]): readonly SearchDocument[] {
  return statuses.map((status) => {
    const row = achievementRowOf(status);
    return {
      id: row.id,
      primary: [row.name],
      secondary: [row.detail, row.packName ?? "", familyLabelOf(status.def.family)],
    };
  });
}

/**
 * The rows for the worker's answer (`ids`, best match first, across every family: the families' headings do not apply, a
 * match is listed by itself with its state and reward on the card). `hideEarned` drops the earned ones; `anyMatch` says
 * whether the search found any at all, earned or not, so the empty note can tell "nothing matches" from "all hidden".
 * An id the list no longer holds (a pack removed since the answer) is skipped.
 */
export function trophyMatchRowsOf(
  statuses: readonly AchievementStatus[],
  ids: readonly string[],
  hideEarned: boolean,
): { readonly rows: readonly AchievementTrophyRow[]; readonly anyMatch: boolean } {
  const byId = new Map(statuses.map((s) => [s.def.id, s]));
  const matched = ids.flatMap((id) => {
    const status = byId.get(id);
    return status ? [status] : [];
  });
  const listed = hideEarned ? matched.filter((s) => !s.earned) : matched;
  return { rows: listed.map(achievementRowOf), anyMatch: matched.length > 0 };
}

/** What a search that lists nothing says: that nothing matches, or that "Hide earned" hides all that does. */
export const trophySearchNoteOf = (anyMatch: boolean, hideEarned: boolean): string =>
  t(hideEarned && anyMatch ? "trophies.onlyEarned" : "trophies.emptySearch");

/** Row heights: a family heading is slim; an achievement takes a line more on a phone, where its text wraps. */
export function trophyRowHeightsOf(phone: boolean): {
  readonly section: number;
  readonly group: number;
  readonly achievement: number;
} {
  return phone ? { section: 44, group: 34, achievement: 108 } : { section: 46, group: 34, achievement: 84 };
}
