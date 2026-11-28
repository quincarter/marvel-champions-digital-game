import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { McInspectHistoryStyles } from "./mc-inspect-history.styles.js";
import type { InspectHistoryInput } from "../shared/inspect.types.js";

/**
 * # Inspect history
 * "This card, this game": what has happened to this card so far, oldest first, each line with its round tag ("2.04") in a
 * column and the words hanging beside it. The list is the owner's to scroll (Rules & state and the sheet's body scroll
 * natively), so every line is here and none is cut off. Each line is an `mc-log-line` (history look); needs `@mc/ui` defined.
 *
 * @element mc-inspect-history
 *
 * @prop history - `InspectHistoryInput`.
 */
export class McInspectHistory extends LitElement {
  static override styles = McInspectHistoryStyles;

  static override properties: PropertyDeclarations = { history: { attribute: false } };

  declare history: InspectHistoryInput | null;

  constructor() {
    super();
    this.history = null;
  }

  override render() {
    const history = this.history;
    if (!history || history.rows.length === 0) return nothing;
    return html`<h4 class="heading">${history.heading}</h4>
      <div class="rows" role="list">
        ${history.rows.map((row) => html`<mc-log-line look="history" .tag=${row.tag} .text=${row.text}></mc-log-line>`)}
      </div>`;
  }
}
