import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { freshOf, markTemplate } from "../../campaign/mc-campaign-mark/mark-template.js";
import { DossierBoxStyles, DossierTextStyles } from "../shared/dossier.styles.js";
import type { DossierLogModel } from "../dossier.types.js";
import { McDossierLogStyles } from "./mc-dossier-log.styles.js";

/**
 * # Dossier log
 * The Log tab: every finished issue's section (an ink bar with the headline and WON or LOST, then one row per thing the game wrote,
 * each with a mark, its headline, its detail and the rulebook page it cites), the dashed preview of the next issue, and the "In force
 * now" column. A phone drops the citation under its row's detail and the column under the sections.
 *
 * @element mc-dossier-log
 * @prop model - `DossierLogModel`.
 * @attr phone - One column, the citation under its row.
 */
export class McDossierLog extends LitElement {
  static override styles = [DossierTextStyles, DossierBoxStyles, McDossierLogStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    phone: { type: Boolean, reflect: true },
  };

  declare model: DossierLogModel | null;
  declare phone: boolean;

  constructor() {
    super();
    this.model = null;
    this.phone = false;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<div class="left">
        ${repeat(
          m.sections,
          (section) => section.nodeId,
          (section) =>
            html`<section class="section">
              <div class="bar">
                <span class="display bar-title">${section.headline.toLocaleUpperCase()}</span>
                <span class="label outcome ${section.won ? "heal" : "red"}">${section.outcome}</span>
              </div>
              <div class="box entries mc-enter-rows">
                ${repeat(
                  section.entries,
                  (entry) => entry.key,
                  (entry) =>
                    html`<div class="entry" data-fresh=${freshOf(entry.mark)}>
                      ${markTemplate(entry.mark)}
                      <span class="dot" aria-hidden="true"></span>
                      <span class="emph headline">${entry.headline}</span>
                      <span class="body detail">${entry.detail}</span>
                      ${entry.citation ? html`<span class="label cite">${entry.citation}</span>` : nothing}
                    </div>`,
                )}
              </div>
            </section>`,
        )}
        ${
          m.next
            ? html`<div class="next">
                <span class="display next-head">${m.next.headline.toLocaleUpperCase()}</span>
                <span class="body">${m.next.promise}</span>
              </div>`
            : nothing
        }
      </div>
      <div class="right">
        <mc-section-heading label=${m.inForce.heading}></mc-section-heading>
        <div class="box force mc-enter-rows">
          ${m.inForce.rows.map(
            (row) =>
              html`<div class="force-row">
                <span class="emph">${row.label}</span>
                <span class="display value">${row.value}</span>
                <span class="note force-note">${row.note}</span>
              </div>`,
          )}
        </div>
        <p class="note footer">${m.inForce.footer}</p>
      </div>`;
  }
}
