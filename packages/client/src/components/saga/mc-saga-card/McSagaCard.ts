import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { ThemeStyles } from "@mc/ui";
import "../mc-saga-actions/mc-saga-actions.js";
import "../mc-saga-art/mc-saga-art.js";
import "../mc-saga-cta/mc-saga-cta.js";
import "../mc-saga-head/mc-saga-head.js";
import type { SagaFeaturedModel } from "../saga.types.js";
import { McSagaCardStyles } from "./mc-saga-card.styles.js";

/**
 * # Saga featured card
 * Art on top, an ink footer under it: the head (status line, name, pips), the volume's sentence, the one big button, the two
 * smaller buttons and a footnote that only shows where the card is tall enough for it (a short screen gives it up rather than
 * letting it run through the frame). The card is a size container for that rule.
 *
 * @element mc-saga-card
 * @prop model - `SagaFeaturedModel`.
 * @fires mc-saga - From the buttons (`cta`, `alt`).
 */
export class McSagaCard extends LitElement {
  static override styles = [ThemeStyles, McSagaCardStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
  };

  declare model: SagaFeaturedModel | null;

  constructor() {
    super();
    this.model = null;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<mc-saga-art .model=${m.art}></mc-saga-art>
      <div class="foot">
        <mc-saga-head .model=${m.head}></mc-saga-head>
        ${m.sub ? html`<p class="sub">${m.sub}</p>` : nothing}
        <mc-saga-cta .model=${m.cta} .size=${21}></mc-saga-cta>
        <mc-saga-actions .alts=${m.alts}></mc-saga-actions>
        ${m.alts.length > 0 && m.foot ? html`<p class="note">${m.foot.toLocaleUpperCase()}</p>` : nothing}
      </div>`;
  }
}
