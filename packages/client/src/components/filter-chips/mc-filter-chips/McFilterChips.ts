import { html, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { ThemeStyles } from "@mc/ui";
import { LitElement } from "lit";
import { McFilterChipsStyles } from "./mc-filter-chips.styles.js";
import type { FilterChip, FilterPickDetail } from "./mc-filter-chips.types.js";

/**
 * # Filter chips
 * A wrapping group of chips, with a heading or without, of which one is chosen (the card type filter of Deck Check and of
 * the deck builder) or any number are on (a chip's own `selected`: the builder's cost and icon chips).
 * Feature-neutral: it knows nothing of the screen that holds it. Each chip is keyed by its stable id (so an armed press
 * and the focus stop survive the list changing), its stop is `<stopPrefix><id>`, and a press raises one `mc-filter-pick`
 * with that id; the screen's own element translates it to its event.
 *
 * @element mc-filter-chips
 * @prop heading - The small heading over the chips; none draws none.
 * @prop chips - The chips (`FilterChip`), in order.
 * @prop selected - The chosen chip's id.
 * @attr stop-prefix - What each chip's focus stop starts with (`filter:`).
 * @fires mc-filter-pick - `{ id }` on a press of a chip.
 */
export class McFilterChips extends LitElement {
  static override styles = [ThemeStyles, McFilterChipsStyles];

  static override properties: PropertyDeclarations = {
    heading: { type: String },
    chips: { attribute: false },
    selected: { type: String },
    stopPrefix: { type: String, attribute: "stop-prefix" },
  };

  declare heading: string;
  declare chips: readonly FilterChip[];
  declare selected: string;
  declare stopPrefix: string;

  constructor() {
    super();
    this.heading = "";
    this.chips = [];
    this.selected = "";
    this.stopPrefix = "filter:";
  }

  #pick(id: string, event: Event): void {
    event.stopPropagation();
    this.dispatchEvent(
      new CustomEvent<FilterPickDetail>("mc-filter-pick", { detail: { id }, bubbles: true, composed: true }),
    );
  }

  override render() {
    return html`${this.heading === "" ? nothing : html`<div class="heading">${this.heading}</div>`}
      <div class="chips">
        ${repeat(
          this.chips,
          (chip) => chip.id,
          (chip) =>
            html`<mc-button
              part="chip"
              kind="secondary"
              data-stop=${`${this.stopPrefix}${chip.id}`}
              data-key=${`${this.stopPrefix}${chip.id}`}
              .label=${chip.label}
              ?selected=${chip.selected ?? chip.id === this.selected}
              @mc-press=${(event: Event) => this.#pick(chip.id, event)}
            ></mc-button>`,
        )}
      </div>`;
  }
}
