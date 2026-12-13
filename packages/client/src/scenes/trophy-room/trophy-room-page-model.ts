/** The Trophy Room's whole page model, from the achievements and the screen's own state: the pure side of the screen. */
import type { TrophyFiltersModel } from "../../components/trophy-room/mc-trophy-filters/mc-trophy-filters.types.js";
import type { TrophySheetModel } from "../../components/trophy-room/mc-trophy-sheet/mc-trophy-sheet.types.js";
import type { ControlGlyphs } from "../../dom/control-glyphs.js";
import { t } from "../../i18n/translate.js";
import { ACHIEVEMENT_FAMILIES, type AchievementStatus } from "../../progression/achievements.js";
import { achievementStatusesNow, lifetimeChampionPoints } from "../../progression/progression.js";
import { campaignFrameOf } from "../../ui/campaign-chrome.js";
import {
  trophyHeaderOf,
  trophyRowsOf,
  trophySortLabel,
  isTrophySearch,
  trophyMatchRowsOf,
  trophySearchNoteOf,
  trophySorts,
  type TrophyRow,
  type TrophyView,
} from "../../view/trophy-room-model.js";
import type { TrophyRoomPageModel } from "../../views/trophy-room/mc-trophy-room-page/mc-trophy-room-page.types.js";

export type AchievementRow = Extract<TrophyRow, { readonly kind: "achievement" }>;

export interface TrophyRoomPageInput {
  /** The page's own box: a phone width draws the short labels. */
  readonly size: { readonly width: number; readonly height: number };
  readonly view: TrophyView;
  /** The search field's text; blank shows the families. */
  readonly query: string;
  /**
   * The ids the search worker ranked, best first (`TrophySearch`); null before any answer. `current` is false while the
   * answer is for an earlier text than the field's: its rows stay up, but its empty note does not.
   */
  readonly ranking: { readonly ids: readonly string[]; readonly current: boolean } | null;
  /** The sort chips are showing. */
  readonly filtersOpen: boolean;
  /** The achievement whose sheet is open (its id), or null. */
  readonly openId: string | null;
  readonly glyphs: ControlGlyphs;
}

export interface TrophyRoomPageBuild {
  readonly model: TrophyRoomPageModel;
  readonly rows: readonly TrophyRow[];
  /** The row whose sheet is open now, if it is still listed. */
  readonly sheetRow: AchievementRow | null;
  /** The achievements this page was drawn from: what the search worker is given. */
  readonly statuses: readonly AchievementStatus[];
}

/** Whether every family is open, so the button folds them all instead. */
export const allExpanded = (view: Pick<TrophyView, "expanded">): boolean =>
  ACHIEVEMENT_FAMILIES.every((f) => view.expanded.has(f.id));

/** The sheet's words: the state line, as it reads. */
function sheetFacts(row: AchievementRow): string {
  const facts = [`${row.state === "earned" ? "✓ " : ""}${row.stateLabel}`];
  if (row.reward) facts.push(row.reward);
  if (row.packName) facts.push(t("trophies.fromPack", { name: row.packName }));
  if (row.progress) facts.push(t("trophies.progress", { progress: row.progressLabel }));
  return facts.join("   ");
}

function sheetOf(row: AchievementRow, glyphs: ControlGlyphs): TrophySheetModel {
  return {
    name: row.name,
    facts: sheetFacts(row),
    detail: row.detail,
    closeLabel: t("trophies.close"),
    closeGlyph: glyphs.glyph("close", ["cancel"], "paper", 48),
  };
}

function filtersOf(input: TrophyRoomPageInput, sheetOpen: boolean): TrophyFiltersModel {
  const { view, filtersOpen, glyphs } = input;
  return {
    open: filtersOpen,
    toggleLabel: `${filtersOpen ? "▾" : "▸"} ${t("trophies.sortBy", { sort: trophySortLabel(view) })}${view.hideEarned ? ` · ${t("trophies.hideEarned")}` : ""}`,
    expandLabel: t(allExpanded(view) ? "trophies.collapseAll" : "trophies.expandAll"),
    // A search lists matches without families, so there is nothing to expand: the button (and its stop) goes.
    expandShown: !isTrophySearch(input.query),
    // Not `drawFiltersControl`: its Y glyph is the pad's alone, and here the keyboard's Inspect key opens it too.
    toggleGlyph: sheetOpen ? undefined : glyphs.glyph("filters", ["inspect"], "paper", 44),
    expandGlyph: sheetOpen ? undefined : glyphs.glyph("expand", ["expand"], "paper", 44),
    sorts: trophySorts(),
    sort: view.sort,
    descending: view.descending,
    ascendingLabel: t("trophies.ascending"),
    descendingLabel: t("trophies.descending"),
    hideEarnedLabel: t("trophies.hideEarned"),
    hideEarned: view.hideEarned,
    search: {
      text: input.query,
      placeholder: t("trophies.search"),
      clearLabel: t("decks.clearSearch"),
    },
  };
}

export function buildTrophyRoomPage(input: TrophyRoomPageInput): TrophyRoomPageBuild {
  const { size, view, glyphs } = input;
  const { phone } = campaignFrameOf(size);
  const statuses = achievementStatusesNow();
  const searching = isTrophySearch(input.query);
  // A search lists the worker's matches by relevance across every family, with no headings; else the families. Before
  // the first answer the list is empty with no note; a later search shows the last answer until its own arrives.
  const found = searching && input.ranking ? trophyMatchRowsOf(statuses, input.ranking.ids, view.hideEarned) : null;
  const rows = searching ? (found?.rows ?? []) : trophyRowsOf(statuses, view);
  const open = rows.find((row): row is AchievementRow => row.kind === "achievement" && row.id === input.openId) ?? null;
  const back = phone ? "◂" : `◂ ${t("trophies.backTitle")}`;
  const title = t("trophies.title");
  const groupLabels: Record<string, string> = {};
  for (const row of rows) if (row.kind === "group") groupLabels[row.id] = t("trophies.fromPack", { name: row.title });
  const model: TrophyRoomPageModel = {
    phone,
    bar: {
      backLabel: back,
      backGlyph: open ? undefined : glyphs.glyph("back", ["cancel"], "ink", 44),
      title,
    },
    // "Your stats" (X on a pad) at the bar's right; the earned count it displaced sits over the rank bar instead.
    stats: {
      label: t(phone ? "trophies.statsShort" : "trophies.stats"),
      glyph: open ? undefined : glyphs.glyph("stats", ["guide"], "ink", 44),
    },
    header: trophyHeaderOf(lifetimeChampionPoints(), statuses),
    filters: filtersOf(input, open !== null),
    list: {
      rows,
      groupLabels,
      searching,
      ...(found && input.ranking?.current && rows.length === 0
        ? { emptyNote: trophySearchNoteOf(found.anyMatch, view.hideEarned) }
        : {}),
    },
    sheet: open ? sheetOf(open, glyphs) : null,
  };
  return { model, rows, sheetRow: open, statuses };
}
