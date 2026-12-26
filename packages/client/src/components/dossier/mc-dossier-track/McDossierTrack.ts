import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { markTemplate } from "../../campaign/mc-campaign-mark/mark-template.js";
import { DossierBoxStyles, DossierTextStyles } from "../shared/dossier.styles.js";
import type { DossierTrackModel } from "../dossier.types.js";
import { McDossierTrackStyles } from "./mc-dossier-track.styles.js";

/**
 * # Dossier ladder or track
 * The Bounty Ladder (Galaxy's Most Wanted) and the reputation track (Sinister Motives): an ink header bar with the title and what is
 * marked, then one row per rung or node with its number, its name and detail lines, and a badge that says ACTIVE / NOT YET or MARKED /
 * UNMARKED in words, so no state is a colour alone.
 *
 * @element mc-dossier-track
 * @prop model - `DossierTrackModel`.
 */
export class McDossierTrack extends LitElement {
  static override styles = [DossierTextStyles, DossierBoxStyles, McDossierTrackStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
  };

  declare model: DossierTrackModel | null;

  constructor() {
    super();
    this.model = null;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<mc-section-heading label=${m.heading}></mc-section-heading>
      <div class="bar">
        <span class="display bar-title">${m.title.toLocaleUpperCase()}</span>
        ${markTemplate(m.mark)}
        <span class="label bar-marks">${m.marks}</span>
      </div>
      <div class="box rows mc-enter-rows">
        ${m.rows.map(
          (row) =>
            html`<div class="row" ?data-off=${!row.on}>
              <span class="display mark">${row.mark}</span>
              <div class="text">
                ${row.name ? html`<span class="emph">${row.name}</span>` : nothing}
                ${row.lines.map((line) => html`<span class="note line">${line}</span>`)}
              </div>
              <span class="badge" ?data-on=${row.on}>${row.badge}</span>
            </div>`,
        )}
      </div>
      <p class="note caption">${m.caption}</p>`;
  }
}
