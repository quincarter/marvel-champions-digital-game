import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { McInspectChipsStyles } from "./mc-inspect-chips.styles.js";
import type { InspectChipRowInput } from "../shared/inspect.types.js";

/**
 * # Inspect chips
 * A labelled, wrapping row of outlined chips: a card's keywords (a tap opens Rules reference at that term), its traits
 * (plain words in a box) or the cards attached to it (a tap opens that card in place). Each pressable chip is an `mc-chip`
 * that raises `mc-pressed` with its action, a focus stop `chip:<kind>:<id>`.
 *
 * @element mc-inspect-chips
 * @prop row - `InspectChipRowInput`.
 * @fires mc-pressed - A chip's press, `{ type: "keyword" | "card", id }`.
 */
export class McInspectChips extends LitElement {
  static override styles = McInspectChipsStyles;

  static override properties: PropertyDeclarations = { row: { attribute: false } };

  declare row: InspectChipRowInput | null;

  constructor() {
    super();
    this.row = null;
  }

  override render() {
    const row = this.row;
    if (!row || row.chips.length === 0) return nothing;
    return html`${row.heading ? html`<h4 class="heading">${row.heading}</h4>` : nothing}
      <div class="chips">
        ${repeat(
          row.chips,
          (chip) => (chip.action ? `chip:${chip.action.type}:${chip.action.id}` : `plain:${chip.text}`),
          (chip) =>
            chip.action
              ? html`<mc-chip
                  class="chip"
                  data-stop=${`chip:${chip.action.type}:${chip.action.id}`}
                  .label=${chip.text}
                  .action=${chip.action}
                ></mc-chip>`
              : html`<span class="chip plain">${chip.text}</span>`,
        )}
      </div>`;
  }
}
