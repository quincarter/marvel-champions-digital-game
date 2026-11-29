import { html, nothing, type PropertyDeclarations } from "lit";
import { ThemeStyles, type PressEvent } from "@mc/ui";
import "../../filter-chips/mc-filter-chips/mc-filter-chips.js";
import type { FilterChip, FilterPickDetail } from "../../filter-chips/mc-filter-chips/mc-filter-chips.types.js";
import { BuilderElement } from "../shared/BuilderElement.js";
import { McQuickFiltersStyles } from "./mc-quick-filters.styles.js";
import type { QuickChipModel, QuickFiltersModel } from "./mc-quick-filters.types.js";

/**
 * # Quick filters
 * Cost chips 0 to 5+, resource icon chips, and a trait stepper (< name >, wrapping through "All traits") over the traits the
 * pool holds under the other filters (issue #531). Built for a tap on a phone, where typing `o:2` is slow; each chip toggles.
 * The chips are the shared `mc-filter-chips` group (keyed by id). A wide column puts everything on one row; a narrow one stacks cost, icons and the stepper.
 *
 * Focus stops: `quick:cost:<n>`, `quick:icon:<icon>`, `trait:prev`, `trait:name`, `trait:next`.
 *
 * @element mc-quick-filters
 * @prop model - The filters (`QuickFiltersModel`).
 * @fires mc-deck-builder - `quick` `{ id }`, `trait` `{ dir }`.
 */
export class McQuickFilters extends BuilderElement {
  static override styles = [ThemeStyles, McQuickFiltersStyles];

  static override properties: PropertyDeclarations = { model: { attribute: false } };

  declare model: QuickFiltersModel | null;

  constructor() {
    super();
    this.model = null;
  }

  /** The shared keyed chip group, headingless and with each chip's own on / off: a press in flight stays on its chip. */
  #group(className: string, chips: readonly QuickChipModel[]) {
    const list: readonly FilterChip[] = chips.map((chip) => ({ id: chip.id, label: chip.text, selected: chip.on }));
    return html`<mc-filter-chips
      class=${`group ${className}`}
      stop-prefix="quick:"
      .chips=${list}
      @mc-filter-pick=${this.#picked}
    ></mc-filter-chips>`;
  }

  readonly #picked = (event: CustomEvent<FilterPickDetail>): void => {
    event.stopPropagation();
    this.emit({ type: "quick", id: event.detail.id });
  };

  #step = (event: PressEvent): void => {
    event.stopPropagation();
    this.emit({ type: "trait", dir: event.detail.action === "prev" ? -1 : 1 });
  };

  override render() {
    const model = this.model;
    if (!model) return nothing;
    return html`<div class="label">${model.label}</div>
      <div class="rows">
        ${this.#group("costs", model.costs)}${this.#group("icons", model.icons)}
        <mc-stepper
          variant="button"
          prev-stop="trait:prev"
          name-stop="trait:name"
          next-stop="trait:next"
          .label=${model.trait.name}
          ?selected=${model.trait.on}
          @mc-pressed=${this.#step}
        ></mc-stepper>
      </div>`;
  }
}
