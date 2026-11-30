import { C as c, G as i$1, J as b, K as A, V as ThemeStyles, X as i } from "./dom-ring-DIjOu6gq.js";
// src/components/filter-chips/mc-filter-chips/mc-filter-chips.styles.ts
/**
* The chips' size is the caller's: `--chip-height` and `--chip-min` (the flex basis), `--chip-grow` (1), `--chip-size` the
* label's size, `--chips-wrap` (wrap: nowrap puts them on one row). A chip is `::part(chip)` for anything else.
*/
var McFilterChipsStyles = i`
  :host {
    display: block;
  }
  .heading {
    margin-bottom: var(--heading-gap, 7px);
    font-weight: 800;
    font-size: var(--mc-small-9, 9px);
    letter-spacing: 1.2px;
    text-transform: uppercase;
    opacity: 0.6;
    line-height: 1.2;
  }
  .chips {
    display: flex;
    flex-wrap: var(--chips-wrap, wrap);
    gap: 6px;
  }
  mc-button {
    flex: var(--chip-grow, 1) 1 var(--chip-min, 64px);
    height: var(--chip-height, 44px);
    /* A chip is as tall as its row says (a compact rail's 26px included): its floor is its own height, not the 44px of a lone button. */
    --mc-button-min-height: var(--chip-height, 44px);
    min-width: 0;
    --mc-button-size: var(--chip-size, var(--mc-small-9, 9px));
  }
`;
// src/components/filter-chips/mc-filter-chips/McFilterChips.ts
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
var McFilterChips = class extends i$1 {
	static styles = [ThemeStyles, McFilterChipsStyles];
	static properties = {
		heading: { type: String },
		chips: { attribute: false },
		selected: { type: String },
		stopPrefix: {
			type: String,
			attribute: "stop-prefix"
		}
	};
	constructor() {
		super();
		this.heading = "";
		this.chips = [];
		this.selected = "";
		this.stopPrefix = "filter:";
	}
	#pick(id, event) {
		event.stopPropagation();
		this.dispatchEvent(new CustomEvent("mc-filter-pick", {
			detail: { id },
			bubbles: true,
			composed: true
		}));
	}
	render() {
		return b`${this.heading === "" ? A : b`<div class="heading">${this.heading}</div>`}
      <div class="chips">
        ${c(this.chips, (chip) => chip.id, (chip) => b`<mc-button
              part="chip"
              kind="secondary"
              data-stop=${`${this.stopPrefix}${chip.id}`}
              data-key=${`${this.stopPrefix}${chip.id}`}
              .label=${chip.label}
              ?selected=${chip.selected ?? chip.id === this.selected}
              @mc-press=${(event) => this.#pick(chip.id, event)}
            ></mc-button>`)}
      </div>`;
	}
};
// src/components/filter-chips/mc-filter-chips/mc-filter-chips.ts
if (!customElements.get("mc-filter-chips")) customElements.define("mc-filter-chips", McFilterChips);
