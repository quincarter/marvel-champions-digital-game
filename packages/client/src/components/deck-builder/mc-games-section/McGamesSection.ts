import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { ThemeStyles } from "@mc/ui";
import "../mc-games-row/mc-games-row.js";
import { McGamesSectionStyles } from "./mc-games-section.styles.js";
import type { GamesSectionModel } from "./mc-games-section.types.js";

/**
 * # Games section
 * A titled list of the cards "From your games" suggests: its title over a rule, then a row per card. A section with no card
 * draws nothing. The rows are keyed by card, so a suggestion that moves or goes after Add or Cut takes its own row with
 * it and a press in flight stays on the card it began on.
 *
 * @element mc-games-section
 * @prop model - The section (`GamesSectionModel`).
 * @attr on-dark - On the ink panel: paper words.
 */
export class McGamesSection extends LitElement {
  static override styles = [ThemeStyles, McGamesSectionStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    onDark: { type: Boolean, attribute: "on-dark", reflect: true },
  };

  declare model: GamesSectionModel | null;
  declare onDark: boolean;

  constructor() {
    super();
    this.model = null;
    this.onDark = false;
  }

  override render() {
    const model = this.model;
    if (!model || model.rows.length === 0) return nothing;
    return html`<h3 class="title">${model.title}</h3>
      ${repeat(
        model.rows,
        (row) => row.cardId,
        (row) => html`<mc-games-row ?on-dark=${this.onDark} .model=${row} .section=${model.id}></mc-games-row>`,
      )}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-games-section": McGamesSection;
  }
}
