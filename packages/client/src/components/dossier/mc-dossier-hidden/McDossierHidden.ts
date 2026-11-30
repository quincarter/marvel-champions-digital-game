import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { DossierTextStyles } from "../shared/dossier.styles.js";
import type { DossierHiddenModel } from "../dossier.types.js";
import { McDossierHiddenStyles } from "./mc-dossier-hidden.styles.js";

/**
 * # Dossier hidden evidence
 * The envelope a box keeps hidden (A.I.M., MC50 p. 5): a dark stamp with the field's label, a state in words ("SEALED · 3 CARDS" or
 * "REVEALED"), a caption (the card names once revealed) and the printed citation.
 *
 * @element mc-dossier-hidden
 * @prop model - `DossierHiddenModel`.
 */
export class McDossierHidden extends LitElement {
  static override styles = [DossierTextStyles, McDossierHiddenStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
  };

  declare model: DossierHiddenModel | null;

  constructor() {
    super();
    this.model = null;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<div class="stamp display">${m.stamp.toLocaleUpperCase()}</div>
      <div class="text">
        <span class="display state">${m.state}</span>
        <span class="body caption">${m.caption}</span>
        <span class="note citation">${m.citation}</span>
      </div>`;
  }
}
