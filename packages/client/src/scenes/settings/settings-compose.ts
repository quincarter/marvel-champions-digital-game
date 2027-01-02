/**
 * Small pure pieces of Settings' page: the search results in the groups Pause's search shows, and where a search result puts
 * the ring on a row.
 */
import type { SearchResultsInput } from "../../components/search-results/mc-search-results/mc-search-results.types.js";
import { t } from "../../i18n/translate.js";
import { groupPauseResults } from "../../view/pause-search.js";
import type { SettingsSearchResult } from "../../view/settings-search.js";
import type { SettingsItem } from "./settings-items.js";

/** The first control of a row, which a search result puts the ring on. */
export function firstStopOf(item: SettingsItem, id: string): string {
  const row = item.row;
  if (row.kind === "choice") return `row:${id}:${row.options[0]?.value ?? ""}`;
  if (row.kind === "layouts") return `row:${id}:${(row.choices.find((c) => c.selected) ?? row.choices[0])?.id ?? ""}`;
  if (row.kind === "resolution") return "row:resolution:field";
  if (row.kind === "media") {
    const part = row.media.parts.find((p) => p.download?.disabled === false || p.remove?.disabled === false);
    if (part) return `row:media:${part.id}:${part.download?.disabled === false ? "download" : "remove"}`;
    // Only a stop that is drawn: Cancel exists while a download runs, else the first button a part draws.
    if (row.media.progress?.cancelLabel) return "row:media:cancel";
    const drawn = row.media.parts.find((p) => p.download || p.remove);
    // The folder is missing: no parts, only the ways out of it.
    if (!drawn && row.media.folder) return "row:media:folder";
    return drawn ? `row:media:${drawn.id}:${drawn.download ? "download" : "remove"}` : `row:${id}`;
  }
  return `row:${id}`;
}

/** What the search found, in the groups Pause's search shows, each result a row that opens its page. */
export function resultsInputOf(results: readonly SettingsSearchResult[]): SearchResultsInput {
  return {
    note: results.length === 0 ? t("settings.noResults") : "",
    // Pause keeps an empty Rules group for its glossary row; Settings has no such row.
    groups: groupPauseResults(results)
      .filter((group) => group.results.length > 0)
      .map((group) => ({
        id: group.id,
        title: group.title,
        rows: group.results.map((result) => ({
          kind: "link" as const,
          row: {
            stop: `result:${result.entry.id}`,
            title: result.entry.title,
            detail: result.entry.detail,
            place: result.entry.place,
            variant: "result" as const,
            titleRanges: result.titleRanges,
            detailRanges: result.detailRanges,
            action: { type: "result" as const, id: result.entry.id },
          },
        })),
      })),
  };
}
