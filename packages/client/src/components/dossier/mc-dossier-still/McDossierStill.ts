import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { DossierBoxStyles, DossierTextStyles } from "../shared/dossier.styles.js";
import type { DossierStillModel } from "../dossier.types.js";
import { McDossierStillStyles } from "./mc-dossier-still.styles.js";

/**
 * # Dossier "still in play for"
 * Every not-yet-resolved pool slot with the citation of the printed bullet that can still fill it, in a bordered list with a "?" mark.
 *
 * @element mc-dossier-still
 * @prop model - `DossierStillModel`.
 */
export class McDossierStill extends LitElement {
  static override styles = [DossierTextStyles, DossierBoxStyles, McDossierStillStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
  };

  declare model: DossierStillModel | null;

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
            html`<div class="row">
              <span class="display mark">?</span>
              <span class="emph name">${row.name}</span>
              <span class="label cite">${row.citation}</span>
              <span class="note detail">${row.note}</span>
            </div>`,
        )}
      </div>
      ${m.legend ? html`<p class="note legend">${m.legend}</p>` : nothing}`;
  }
}
