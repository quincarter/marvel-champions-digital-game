import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { freshOf, markTemplate } from "../../campaign/mc-campaign-mark/mark-template.js";
import { DossierBoxStyles, DossierTextStyles } from "../shared/dossier.styles.js";
import type { DossierWorldModel } from "../dossier.types.js";
import { McDossierWorldStyles } from "./mc-dossier-world.styles.js";

/**
 * # Dossier world
 * "The world": the campaign's standing facts, each a big number or word, a label and the line that says when it matters. A row with no
 * sentence of its own shows its label alone.
 *
 * @element mc-dossier-world
 * @prop model - `DossierWorldModel`.
 */
export class McDossierWorld extends LitElement {
  static override styles = [DossierTextStyles, DossierBoxStyles, McDossierWorldStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
  };

  declare model: DossierWorldModel | null;

  constructor() {
    super();
    this.model = null;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<mc-section-heading label=${m.heading}></mc-section-heading>
      <div class="box mc-enter-rows">
        ${m.rows.map(
          (row) =>
            html`<div class="row" data-fresh=${freshOf(row.mark)}>
              <span class="display big">${row.big}</span>
              <div class="text">
                ${markTemplate(row.mark)}
                <span class="emph">${row.label}</span>
                ${row.when ? html`<span class="body when">${row.when}</span>` : nothing}
              </div>
            </div>`,
        )}
      </div>
      <p class="note footer">${m.note}</p>`;
  }
}
