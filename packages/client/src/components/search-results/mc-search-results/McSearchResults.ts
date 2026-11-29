import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { settingsSwitchRow } from "../../settings-shell/settings-row.js";
import { pauseLinkRow } from "../../pause/shared/pause-link-row.js";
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
 * Presses are not raised here: each row carries the `action` its owner gave it, so the screen that composes this list (Pause,
 * Settings) reads them through its own relay and the list knows neither screen's events.
 */
export class McSearchResults extends LitElement {
  static override styles = McSearchResultsStyles;

  static override properties: PropertyDeclarations = {
    input: { attribute: false },
  };

  declare input: SearchResultsInput | null;

  constructor() {
    super();
    this.input = null;
  }

  #row(result: SearchResultRow) {
    switch (result.kind) {
      case "switch": {
        const r = result.row;
        return settingsSwitchRow({
          stop: r.stop,
          title: r.title,
          detail: r.detail,
          state: r.state,
          on: r.on,
          unavailable: r.unavailable,
          action: r.action,
        });
      }
      case "choice":
        return html`<div class="choice">
          <div class="choice-title">${result.row.title}</div>
          ${result.row.detail ? html`<div class="choice-detail">${result.row.detail}</div>` : nothing}
          <mc-segments .options=${result.row.options} look=${result.row.look}></mc-segments>
        </div>`;
      case "link":
        return pauseLinkRow(result.row);
    }
  }

  override render() {
    const input = this.input;
    if (!input) return nothing;
    return html`${input.note ? html`<p class="note">${input.note}</p>` : nothing}
    ${input.groups.map(
      (group) =>
        html`<section class="group">
          <h3 class="heading">${group.title}</h3>
          ${group.rows.map((row) => this.#row(row))}
        </section>`,
    )}`;
  }
}
