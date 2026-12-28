import { html, nothing, type TemplateResult } from "lit";
import type { TextRange } from "../../view/settings-search-line.js";
import type { SearchLinkRow } from "./mc-search-results/mc-search-results.types.js";

/** `text` with the matched ranges wrapped in `<mark>` (an underline and a tint: the match is never colour alone). */
export function marked(text: string, ranges: readonly TextRange[] | undefined) {
  if (!ranges || ranges.length === 0) return text;
  const parts = [];
  let at = 0;
  for (const { start, end } of ranges) {
    if (start < at || end > text.length || end <= start) continue;
    if (start > at) parts.push(text.slice(at, start));
    parts.push(html`<mark>${text.slice(start, end)}</mark>`);
    at = end;
  }
  if (at < text.length) parts.push(text.slice(at));
  return parts;
}

/**
 * A row that opens something, on the shared `mc-link-row`: a Quick reference row (an ink row, a title over its
 * detail, a chevron), a compact cell that shares the Reference toggle's line (its title alone), or a search result (a
 * flat line: the title with what matched marked, the place it was found, the detail, a chevron). A tap raises the
 * row's action; a row with no target yet is dimmed, takes no chevron and does nothing.  The screen (Pause, Settings) only maps its input here:
 * the press, the focus stop and the look are the shared row's.
 * `page` draws a search result for a paper page (Settings) instead of the ink panel.
 */
export function searchLinkRow(row: SearchLinkRow, page = false): TemplateResult {
  const trail = row.disabled || row.variant === "compact" ? html`<span slot="trail"></span>` : nothing;
  if (row.variant === "result") {
    return html`<mc-link-row
      tone="flat"
      ?page=${page}
      class="result"
      .stop=${row.stop}
      .action=${row.action}
      ?disabled=${row.disabled ?? false}
      >${trail}
      <div class="top">
        <span class="result-title">${marked(row.title, row.titleRanges)}</span>
        ${row.place ? html`<span class="place">${row.place}</span>` : nothing}
      </div>
      <span class="result-detail">${marked(row.detail, row.detailRanges)}</span></mc-link-row
    >`;
  }
  return html`<mc-link-row
    tone="ink"
    ?compact=${row.variant === "compact"}
    .heading=${row.title}
    .detail=${row.variant === "compact" ? "" : row.detail}
    .stop=${row.stop}
    .action=${row.action}
    ?disabled=${row.disabled ?? false}
    >${trail}</mc-link-row
  >`;
}
