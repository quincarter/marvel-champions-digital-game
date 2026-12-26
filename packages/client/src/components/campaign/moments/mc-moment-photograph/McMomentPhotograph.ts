import { html, nothing, svg } from "lit";
import { styleMap } from "lit/directives/style-map.js";
import { EntranceStyles } from "../../shared/entrance.styles.js";
import type { PhotographMomentModel } from "../../../../view/campaign-moment/briefing-moment.types.js";
import { McMomentElement } from "../moment-element.js";
import { MomentStyles } from "../moment.styles.js";
import { McMomentPhotographStyles } from "./mc-moment-photograph.styles.js";

/** Where each scratch runs across the picture (a 100 by 100 square). Hope has 3 hit points, so a won game records 2 at most. */
const SCRATCHES = ["M14 18L46 52", "M58 12L84 58"];

/** One upright mark for each Morlock saved. */
const tallies = (count: number) => Array.from({ length: count }, (_, index) => index);

/**
 * # Campaign moment: Hope's photograph
 * NeXt Evolution (#1682): a worn photograph with one scratch for each damage the log records for her, and the Morlocks
 * saved written under it. Scratches new since the last mission draw themselves in. The heading, the sentence and the
 * picture's label say it all without the picture. A press, a key or less motion shows the end at once.
 *
 * @element mc-moment-photograph
 * @prop model - `PhotographMomentModel`.
 * @attr entering - While the scratches draw, set by the entrance.
 */
export class McMomentPhotograph extends McMomentElement<PhotographMomentModel> {
  static override styles = [EntranceStyles, MomentStyles, McMomentPhotographStyles];

  #photo(m: PhotographMomentModel) {
    const { total, old } = m.scratches;
    return html`<div class="photo" role="img" aria-label=${m.pictureLabel}>
      <div class="print">
        <mc-picture-tile class="card" card-id=${m.cardId} .picture=${m.picture} .frame=${0}></mc-picture-tile>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <path class="crease" d="M0 30L38 36L100 22"></path>
          <path class="crease" d="M68 0L60 100"></path>
          ${SCRATCHES.slice(0, total).map((path, index) => {
            const fresh = index >= old;
            return svg`<path
              class="scratch"
              ?data-fresh=${fresh}
              d=${path}
              pathLength="1"
              style=${styleMap({ "--i": String(fresh ? index - old : 0) })}
            ></path>`;
          })}
        </svg>
      </div>
      <p class="caption">${m.morlocks.text}</p>
      ${
        m.morlocks.count > 0
          ? html`<div class="tallies">${tallies(m.morlocks.count).map(() => html`<span class="tally"></span>`)}</div>`
          : nothing
      }
    </div>`;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<section class="frame" aria-labelledby="heading">
      ${this.#photo(m)}
      <div class="words">
        <h2 id="heading">${m.heading.toLocaleUpperCase()}</h2>
        <p class="summary">${m.summary}</p>
        ${m.notes.map((note) => html`<p class="note">${note}</p>`)}
      </div>
    </section>`;
  }
}
