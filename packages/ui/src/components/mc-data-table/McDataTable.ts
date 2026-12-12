import { html, LitElement, nothing, type PropertyDeclarations, type TemplateResult } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { BaseStyles, InkTextStyles } from "../../shared/styles/index.js";
import "../layout/mc-stamp/mc-stamp.js";
import "../mc-empty-state/mc-empty-state.js";
import { McDataTableStyles } from "./mc-data-table.styles.js";
import type { DataCell, DataColumn, DataRow } from "./mc-data-table.types.js";

/**
 * # Data table
 * Rows of facts under column headings: a real table, read-only, whose first column names each row. Where it is narrow
 * (its own width, not the window's) each row becomes a card, and each column says where it goes (`narrow`). A linked
 * title is a plain link, so it opens in a new tab like any other; the owner routes the click if it wants to.
 *
 * @element mc-data-table
 * @attr caption - What the table lists, for a screen reader; already translated.
 * @attr empty - What it says with no rows.
 */
export class McDataTable extends LitElement {
  static override styles = [BaseStyles, InkTextStyles, McDataTableStyles];

  static override properties: PropertyDeclarations = {
    columns: { attribute: false },
    rows: { attribute: false },
    caption: { type: String },
    empty: { type: String },
  };

  declare columns: readonly DataColumn[];
  declare rows: readonly DataRow[];
  declare caption: string;
  declare empty: string;

  constructor() {
    super();
    this.columns = [];
    this.rows = [];
    this.caption = "";
    this.empty = "";
  }

  #cell(cell: DataCell): TemplateResult {
    const kind = [cell.mono ? "mono" : "", cell.alert ? "alert" : ""].join(" ").trim();
    const words = cell.stamp
      ? html`<mc-stamp .label=${cell.text} .tone=${cell.stamp}></mc-stamp>`
      : html`<span class=${kind || nothing}>${cell.text}</span>`;
    return html`${cell.href ? html`<a href=${cell.href}>${words}</a>` : words}${
      cell.detail ? html`<span class="detail">${cell.detail}</span>` : nothing
    }`;
  }

  #row(row: DataRow): TemplateResult {
    const ended = this.columns.some((column) => column.narrow === "end");
    // The roles are written out because a table laid out as blocks is no longer a table to every screen reader.
    return html`<tr role="row" class=${ended ? "ended" : nothing} data-key=${row.key}>
      ${this.columns.map((column, at) => {
        const cell = row.cells[at];
        const content = cell ? this.#cell(cell) : nothing;
        return at === 0
          ? html`<th role="rowheader" scope="row" class=${column.narrow}>${content}</th>`
          : html`<td role="cell" class=${column.narrow}>${content}</td>`;
      })}
    </tr>`;
  }

  override render() {
    if (this.rows.length === 0) return html`<mc-empty-state .message=${this.empty}></mc-empty-state>`;
    return html`<table role="table" aria-label=${this.caption}>
      <thead role="rowgroup">
        <tr role="row">
          ${this.columns.map((column) => html`<th role="columnheader" scope="col">${column.label}</th>`)}
        </tr>
      </thead>
      <tbody role="rowgroup">
        ${repeat(
          this.rows,
          (row) => row.key,
          (row) => this.#row(row),
        )}
      </tbody>
    </table>`;
  }
}
