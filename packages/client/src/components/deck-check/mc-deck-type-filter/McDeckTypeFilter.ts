import { html, type PropertyDeclarations } from "lit";
import "../../filter-chips/mc-filter-chips/mc-filter-chips.js";
import type { FilterPickDetail } from "../../filter-chips/mc-filter-chips/mc-filter-chips.types.js";
import { DeckCheckElement } from "../shared/DeckCheckElement.js";
import { McDeckTypeFilterStyles } from "./mc-deck-type-filter.styles.js";
import type { McDeckTypeFilterProps, TypeFilterChip } from "./mc-deck-type-filter.types.js";

/**
 * # Deck type filter
 * The rail's chips (All, Allies, Events, ...) that narrow the card list to one type. A display filter only: it never
 * changes the deck. The chips are the shared `mc-filter-chips` group (stop `filter:<id>`); this element translates its
 * neutral pick to Deck Check's event.
 *
 * @element mc-deck-type-filter
 * @fires mc-deck-check - `{ type: "filter", filter }` on a tap on a chip.
 */
export class McDeckTypeFilter extends DeckCheckElement implements McDeckTypeFilterProps {
  static override styles = [McDeckTypeFilterStyles];

  static override properties: PropertyDeclarations = {
    heading: { type: String },
    chips: { attribute: false },
    selected: { type: String },
  };

  declare heading: string;
  declare chips: readonly TypeFilterChip[];
  declare selected: string;

  constructor() {
    super();
    this.heading = "";
    this.chips = [];
    this.selected = "all";
  }

  readonly #picked = (event: CustomEvent<FilterPickDetail>): void => {
    event.stopPropagation();
    this.emit({ type: "filter", filter: event.detail.id });
  };

  override render() {
    return html`<mc-filter-chips
      stop-prefix="filter:"
      .heading=${this.heading}
      .chips=${this.chips}
      .selected=${this.selected}
      @mc-filter-pick=${this.#picked}
    ></mc-filter-chips>`;
  }
}
