import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { freshOf, markTemplate } from "../../campaign/mc-campaign-mark/mark-template.js";
import { DossierBoxStyles, DossierTextStyles } from "../shared/dossier.styles.js";
import type { DossierHeroModel } from "../dossier.types.js";
import { McDossierHeroSideStyles } from "./mc-dossier-hero-side.styles.js";

/**
 * # Dossier hero side
 * The Heroes tab's text column for the chosen seat: the hero's campaign cards (each with its type, its name, its text,
 * a mark when the last issue brought it and, when it improves later, an "IMPROVES IN ..." tag) and the stats table as of the current issue, each stat a label, a big value and a note.
 *
 * @element mc-dossier-hero-side
 * @prop model - `DossierHeroModel`.
 */
export class McDossierHeroSide extends LitElement {
  static override styles = [DossierTextStyles, DossierBoxStyles, McDossierHeroSideStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
  };

  declare model: DossierHeroModel | null;

  constructor() {
    super();
    this.model = null;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<mc-section-heading label=${m.cardsHeading}></mc-section-heading>
      <div class="cards mc-enter-rows">
        ${m.cards.map(
          (card) =>
            html`<div class="card box-frame" data-fresh=${freshOf(card.mark)}>
              <span class="label type">${card.typeLabel}</span>
              <span class="display name">${card.name.toLocaleUpperCase()}</span>
              <span class="body text">${card.text}</span>
              ${markTemplate(card.mark)} ${card.improves ? html`<span class="tag">${card.improves}</span>` : nothing}
            </div>`,
        )}
      </div>
      <mc-section-heading class="stats-head" label=${m.statsHeading}></mc-section-heading>
      <div class="box stats mc-enter-rows">
        ${m.stats.map(
          (stat) =>
            html`<div class="stat">
              <span class="emph">${stat.label}</span>
              <span class="display value">${stat.value}</span>
              <span class="note stat-note">${stat.note}</span>
            </div>`,
        )}
      </div>`;
  }
}
