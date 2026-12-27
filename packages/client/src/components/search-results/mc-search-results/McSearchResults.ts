import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { switchRow } from "../../../dom/switch-row.js";
import { searchLinkRow } from "../search-link-row.js";
import type { SearchResultRow, SearchResultsInput } from "./mc-search-results.types.js";
import { McSearchResultsStyles } from "./mc-search-results.styles.js";

/**
 * # Search results
 * What the search found, in groups (Settings, Rules, Reference, More): a Settings switch or choice that can be changed in
 * place, and rows that open their page with what matched marked. While the worker has not answered, or when nothing
 * matches, a line says so above the groups. The page scrolls it, on the ink ground the pane turns while searching.
 *
 * Focus stops: `result:<id>`, `result:<id>:<value>` for a choice's cells.
 *
 * @element mc-pause-results
 * @prop input - The answer (`SearchResultsInput`).
 * @attr page - On a paper page (Settings): ink words, the rows as the page's own.
 * Presses are not raised here: each row carries the `action` its owner gave it, so the screen that composes this list (Pause,
 * Settings) reads them through its own relay and the list knows neither screen's events.
 */
export class McSearchResults extends LitElement {
  static override styles = McSearchResultsStyles;

  static override properties: PropertyDeclarations = {
    input: { attribute: false },
    page: { type: Boolean, reflect: true },
  };

  declare input: SearchResultsInput | null;
  declare page: boolean;

  constructor() {
    super();
    this.input = null;
    this.page = false;
  }

  /** A row's identity: a switch's or link's stop (`result:<id>`), a choice's own id; never a translated word. */
  static rowKey(result: SearchResultRow): string {
    return result.kind === "choice" ? `choice:${result.row.id}` : result.row.stop;
  }

  #row(result: SearchResultRow) {
    switch (result.kind) {
      case "switch": {
        const r = result.row;
        return switchRow({
          stop: r.stop,
          title: r.title,
          detail: r.detail,
          state: r.state,
          on: r.on,
          mode: r.unavailable ? "unavailable" : "editable",
          action: r.action,
          page: this.page,
        });
      }
      case "choice":
        if (this.page)
          return html`<mc-segments
            page
            .heading=${result.row.title}
            .detail=${result.row.detail}
            .options=${result.row.options}
            look=${result.row.look}
          ></mc-segments>`;
        return html`<div class="choice">
          <div class="choice-title">${result.row.title}</div>
          ${result.row.detail ? html`<div class="choice-detail">${result.row.detail}</div>` : nothing}
          <mc-segments .options=${result.row.options} look=${result.row.look}></mc-segments>
        </div>`;
      case "link":
        return searchLinkRow(result.row, this.page);
    }
  }

  override render() {
    const input = this.input;
    if (!input) return nothing;
    return html`${input.note ? html`<p class="note">${input.note}</p>` : nothing}
    ${repeat(
      input.groups,
      (group) => group.id,
      (group) =>
        html`<section class="group">
          <h3 class="heading">${group.title}</h3>
          ${repeat(
            group.rows,
            (row) => McSearchResults.rowKey(row),
            (row) => this.#row(row),
          )}
        </section>`,
    )}`;
  }
}
