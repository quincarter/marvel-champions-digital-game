import { ThemeStyles } from "@mc/ui";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { McCompetitiveConcedeStyles } from "./mc-competitive-concede.styles.js";
import type { CompetitiveConcedeModel } from "./mc-competitive-concede.types.js";

/**
 * # Competitive concede
 * Concede in a Civil War Competitive game: each choice ("Concede for the team", and in a 2v2 "Leave alone") is a sentence
 * saying what it does and a button, then Cancel. A dialog with no heading, so the first sentence leads. Each button is a
 * focus stop by its choice id (`team`, `alone`); Cancel is `cancel`.
 *
 * @element mc-competitive-concede
 * @prop model - `CompetitiveConcedeModel`.
 * @fires mc-activate - `{ key }`: a choice id or `cancel` (from `mc-popup-button`).
 * @fires mc-dialog-dismiss - A tap on the scrim.
 */
export class McCompetitiveConcede extends LitElement {
  static override styles = [ThemeStyles, McCompetitiveConcedeStyles];

  static override properties: PropertyDeclarations = { model: { attribute: false } };

  declare model: CompetitiveConcedeModel | null;

  constructor() {
    super();
    this.model = null;
  }

  override render() {
    const model = this.model;
    if (!model) return nothing;
    return html`<mc-dialog .width=${520} .label=${model.label}>
      ${repeat(
        model.choices,
        (choice) => choice.id,
        (choice) =>
          html`<section class="choice">
            <p class="detail">${choice.detail}</p>
            <div class="button">
              <mc-popup-button .button=${{ key: choice.id, label: choice.label, kind: "secondary" }}></mc-popup-button>
            </div>
          </section>`,
      )}
      <div slot="footer" class="button">
        <mc-popup-button .button=${{ key: "cancel", label: model.cancelLabel, kind: "primary" }}></mc-popup-button>
      </div>
    </mc-dialog>`;
  }
}
