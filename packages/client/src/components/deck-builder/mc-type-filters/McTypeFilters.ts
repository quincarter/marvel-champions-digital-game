import { html, nothing, type PropertyDeclarations } from "lit";
import "../../filter-chips/mc-filter-chips/mc-filter-chips.js";
import type { FilterPickDetail } from "../../filter-chips/mc-filter-chips/mc-filter-chips.types.js";
import { BuilderElement } from "../shared/BuilderElement.js";
import { McTypeFiltersStyles } from "./mc-type-filters.styles.js";
import type { TypeFiltersModel } from "./mc-type-filters.types.js";

/**
 * # Type filters
 * The pool's type chips: "All" plus every card type the pool holds, one chosen (the chosen chip is the ink fill). They wrap
 * as the column narrows and share each row's width. The chips are the shared `mc-filter-chips` group (keyed by id, so an
 * armed press survives the card types changing); this element translates its neutral pick to the builder's event.
 *
 * Focus stops: `type:<id>`.
 *
 * @element mc-type-filters
 * @prop model - The chips (`TypeFiltersModel`).
 * @fires mc-deck-builder - `type-filter` `{ id }`.
 */
export class McTypeFilters extends BuilderElement {
  static override styles = [McTypeFiltersStyles];

  static override properties: PropertyDeclarations = { model: { attribute: false } };

  declare model: TypeFiltersModel | null;

  constructor() {
    super();
    this.model = null;
  }

  readonly #picked = (event: CustomEvent<FilterPickDetail>): void => {
    event.stopPropagation();
    this.emit({ type: "type-filter", id: event.detail.id });
  };

  override render() {
    const model = this.model;
    if (!model) return nothing;
    const selected = model.chips.find((chip) => chip.selected)?.id ?? "";
    return html`<mc-filter-chips
      stop-prefix="type:"
      .heading=${model.label}
      .chips=${model.chips}
      .selected=${selected}
      @mc-filter-pick=${this.#picked}
    ></mc-filter-chips>`;
  }
}
