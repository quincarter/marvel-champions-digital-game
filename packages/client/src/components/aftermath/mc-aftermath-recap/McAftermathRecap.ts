import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import "../../campaign/mc-count-up/mc-count-up.js";
import { markTemplate } from "../../campaign/mc-campaign-mark/mark-template.js";
import { AftermathTextStyles } from "../shared/aftermath.styles.js";
import type { AftermathRecapGroupModel, AftermathRecapModel } from "../aftermath.types.js";
import { McAftermathRecapStyles } from "./mc-aftermath-recap.styles.js";

/**
 * # Aftermath recap
 * What the issue wrote in the campaign log (#1681): a box per rulebook instruction, holding each thing it logged with a mark for
 * which way it counts and what it changes later, then why it was recorded and the page that says so. While the page arrives the
 * boxes come in one at a time, their marks stamp on and a number counts up.
 *
 * @element mc-aftermath-recap
 * @prop model - `AftermathRecapModel`.
 */
export class McAftermathRecap extends LitElement {
  static override styles = [AftermathTextStyles, McAftermathRecapStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
  };

  declare model: AftermathRecapModel | null;

  constructor() {
    super();
    this.model = null;
  }

  #group(m: AftermathRecapModel, group: AftermathRecapGroupModel) {
    return html`<li class="group">
      <ul class="rows">
        ${group.rows.map(
          (row) =>
            html`<li class="row" data-tone=${row.mark.tone}>
              <span class="what"
                >${
                  row.count
                    ? html`<mc-count-up class="count" sign=${row.count.sign} value=${row.count.value}></mc-count-up
                        >${row.count.rest}`
                    : row.text
                }</span
              >
              ${markTemplate(row.mark)}
              ${row.next ? html`<p class="next"><strong>${m.next}</strong> ${row.next}</p>` : nothing}
            </li>`,
        )}
      </ul>
      <p class="why"><strong>${m.why}</strong> ${group.why} <span class="cite">${group.citation}</span></p>
    </li>`;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<h2 class="display heading">${m.heading.toLocaleUpperCase()}</h2>
      <ul class="groups mc-enter-rows">
        ${repeat(
          m.groups,
          (group) => group.key,
          (group) => this.#group(m, group),
        )}
      </ul>`;
  }
}
