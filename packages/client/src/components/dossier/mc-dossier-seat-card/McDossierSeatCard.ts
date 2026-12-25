import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { AspectStyles } from "../../campaign/shared/aspect.styles.js";
import { freshOf, markTemplate } from "../../campaign/mc-campaign-mark/mark-template.js";
import { DossierTextStyles } from "../shared/dossier.styles.js";
import type { DossierSeatCardModel } from "../dossier.types.js";
import { McDossierSeatCardStyles } from "./mc-dossier-seat-card.styles.js";

/**
 * # Dossier seat card
 * A locked hero on the Overview: the hero's picture over a plate with the name and "SEAT #1 · LOCKED", then the log's rows for that
 * seat, a label over its value. A row with nothing yet is dim and says so in words. The picture is a card picture: the mouse over it
 * opens the card hover popover.
 *
 * @element mc-dossier-seat-card
 * @prop model - `DossierSeatCardModel`.
 */
export class McDossierSeatCard extends LitElement {
  static override styles = [AspectStyles, DossierTextStyles, McDossierSeatCardStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
  };

  declare model: DossierSeatCardModel | null;

  constructor() {
    super();
    this.model = null;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<mc-card-art
        hover-only
        card-id=${m.cardId}
        .face=${m.identityPrinting ? { kind: "hero", printing: m.identityPrinting } : undefined}
        .picture=${m.picture}
        ground="ink"
        .frame=${2}
      ></mc-card-art>
      <div class="plate" data-aspect=${m.aspect ?? nothing}>
        <span class="display name">${m.name.toLocaleUpperCase()}</span>
        <span class="label plate-note">${m.plate}</span>
      </div>
      <div class="box rows mc-enter-rows">
        ${m.rows.map(
          (row) =>
            html`<div class="row" ?data-empty=${row.empty} data-fresh=${freshOf(row.mark)}>
              <span class="emph label-text">${row.label}</span>
              <span class="body">${row.value}</span>
              ${markTemplate(row.mark)}
            </div>`,
        )}
      </div>`;
  }
}
