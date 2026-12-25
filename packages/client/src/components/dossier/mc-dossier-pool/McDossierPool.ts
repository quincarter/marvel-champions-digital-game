import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { freshOf, markTemplate } from "../../campaign/mc-campaign-mark/mark-template.js";
import { DossierTextStyles } from "../shared/dossier.styles.js";
import type { DossierPoolModel } from "../dossier.types.js";
import { McDossierPoolStyles } from "./mc-dossier-pool.styles.js";

/**
 * # Dossier campaign pool
 * The Campaign Pool (Mad Titan's Shadow): a header card with the counts of cards ON YOUR SIDE and AGAINST YOU (each says its words,
 * so no tone stands alone), then one row per card with its stripe, picture, where it lands, where it came from and the same words
 * as a badge. Before anything is won it is the dashed list of every slot the pool can hold. A card picture takes the hover popover.
 *
 * @element mc-dossier-pool
 * @prop model - `DossierPoolModel`.
 */
export class McDossierPool extends LitElement {
  static override styles = [DossierTextStyles, McDossierPoolStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
  };

  declare model: DossierPoolModel | null;

  constructor() {
    super();
    this.model = null;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<div class="head box-head">
        <span class="display title">${m.heading.toLocaleUpperCase()}</span>
        <span class="body">${m.caption}</span>
        <div class="counts">
          ${m.counts.map((count) => html`<span class="count" data-tone=${count.tone}>${count.text}</span>`)}
        </div>
      </div>
      <div class="list mc-enter-rows">
        ${
          m.rows.length === 0
            ? m.slots.map(
                (slot) =>
                  html`<div class="slot">
                    <span class="display slot-name">${slot.name.toLocaleUpperCase()}</span>
                    <span class="note">${slot.note}</span>
                  </div>`,
              )
            : repeat(
                m.rows,
                (row) => row.fieldId,
                (row) =>
                  html`<div class="row" data-helps=${row.helps ? "yes" : "no"} data-fresh=${freshOf(row.mark)}>
                    <mc-card-art
                      hover-only
                      card-id=${row.cardId}
                      .picture=${row.picture}
                      ground="parchment"
                      .frame=${1}
                    ></mc-card-art>
                    <div class="text">
                      ${markTemplate(row.mark)}
                      <span class="display name">${row.name.toLocaleUpperCase()}</span>
                      <span class="body dest">${row.destination}</span>
                      <span class="note source">${row.source}</span>
                    </div>
                    <span class="badge-tag" data-helps=${row.helps ? "yes" : "no"}>${row.badge}</span>
                  </div>`,
              )
        }
      </div>
      ${m.legend ? html`<p class="note legend">${m.legend}</p>` : nothing}`;
  }
}
