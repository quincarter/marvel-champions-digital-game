import { html, nothing, type PropertyDeclarations } from "lit";
import { AspectStyles } from "../../campaign/shared/aspect.styles.js";
import { repeat } from "lit/directives/repeat.js";
import "../mc-aftermath-decline/mc-aftermath-decline.js";
import "../mc-aftermath-option/mc-aftermath-option.js";
import { AftermathElement } from "../shared/AftermathElement.js";
import { AftermathTextStyles } from "../shared/aftermath.styles.js";
import type { AftermathColumnModel } from "../aftermath.types.js";
import { McAftermathColumnStyles } from "./mc-aftermath-column.styles.js";

/**
 * # Aftermath column
 * One hero's column: the hero's name, where it stands ("Choosing now", "Confirmed", "Waiting"), the cards it may take and, for an
 * optional choice, a dashed "keep none" row. A dealt-per-seat choice shows only a waiting line until the engine reaches this seat's
 * turn (showing another seat's cards would be a guess).
 *
 * @element mc-aftermath-column
 * @prop model - `AftermathColumnModel`.
 * @fires mc-aftermath - `{ type: "pick" | "decline" | "inspect" }`, from its rows.
 */
export class McAftermathColumn extends AftermathElement {
  static override styles = [AspectStyles, AftermathTextStyles, McAftermathColumnStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
  };

  declare model: AftermathColumnModel | null;

  constructor() {
    super();
    this.model = null;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<h3 class="display name" data-aspect=${m.aspect ?? nothing}>${m.name.toLocaleUpperCase()}</h3>
      <span class="label heading">${m.heading}</span>
      <div class="rows">
        ${
          m.waiting
            ? html`<span class="label waiting">${m.waiting}</span>`
            : repeat(
                m.options,
                (option) => option.cardId,
                (option) => html`<mc-aftermath-option .model=${option}></mc-aftermath-option>`,
              )
        }
        ${
          m.decline
            ? html`<mc-aftermath-decline
                .stop=${m.decline.pressable ? m.decline.stop : ""}
                ?disabled=${!m.decline.pressable}
                .label=${m.decline.label}
                .seat=${m.seat}
                ?chosen=${m.decline.chosen}
              ></mc-aftermath-decline>`
            : nothing
        }
      </div>`;
  }
}
