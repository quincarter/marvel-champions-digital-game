import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { markTemplate } from "../../campaign/mc-campaign-mark/mark-template.js";
import { DossierBoxStyles, DossierTextStyles } from "../shared/dossier.styles.js";
import type { DossierTableModel, DossierTableRowModel } from "../dossier.types.js";
import { McDossierTableStyles } from "./mc-dossier-table.styles.js";

/**
 * # Dossier state table
 * The player-side-scheme table (NeXt Evolution) and the mission table (Age of Apocalypse): a heading, then a row per scheme or
 * mission with its name, a state that is a mark and a word (never a colour alone) and a detail line; a removed row is struck through and
 * also says REMOVED. A second list (the Overseers) and the log's other tallies sit under it.
 *
 * @element mc-dossier-table
 * @prop model - `DossierTableModel`.
 */
export class McDossierTable extends LitElement {
  static override styles = [DossierTextStyles, DossierBoxStyles, McDossierTableStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
  };

  declare model: DossierTableModel | null;

  constructor() {
    super();
    this.model = null;
  }

  #rows(rows: readonly DossierTableRowModel[]) {
    return html`<div class="box mc-enter-rows">
      ${rows.map(
        (row) =>
          html`<div class="row" ?data-muted=${row.muted}>
            <span class="display name" ?data-struck=${row.struck}>${row.name.toLocaleUpperCase()}</span>
            <span class="label state" data-tone=${row.tone}>${row.state}</span>
            ${row.detail ? html`<span class="body detail">${row.detail}</span>` : nothing}
          </div>`,
      )}
    </div>`;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<mc-section-heading label=${m.heading}>${markTemplate(m.mark)}</mc-section-heading>
      ${this.#rows(m.rows)}
      ${
        m.second
          ? html`<mc-section-heading class="gap" label=${m.second.heading}></mc-section-heading
              >${this.#rows(m.second.rows)}`
          : nothing
      }
      ${
        m.tallies
          ? html`<mc-section-heading class="gap" label=${m.tallies.heading}></mc-section-heading>
              <div class="tallies">
                ${m.tallies.rows.map(
                  (row) =>
                    html`<div class="tally">
                      <span class="body">${row.label}</span><span class="emph">${row.value}</span>
                    </div>`,
                )}
              </div>`
          : nothing
      }`;
  }
}
