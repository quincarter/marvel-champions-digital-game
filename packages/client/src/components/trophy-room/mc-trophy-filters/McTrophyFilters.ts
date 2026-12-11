import { type McSearchBar, type McSearchDetail } from "@mc/ui";
import { html, nothing, type PropertyDeclarations } from "lit";
import "../../filter-chips/mc-filter-chips/mc-filter-chips.js";
import type { FilterPickDetail } from "../../filter-chips/mc-filter-chips/mc-filter-chips.types.js";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import { hintGlyphOf } from "../../../dom/hint-glyph.js";
import { TrophyRoomElement } from "../shared/TrophyRoomElement.js";
import { type TrophyRoomEventDetail } from "../shared/trophy-room-events.types.js";
import { TROPHY_ROOM_FEATURE } from "../shared/trophy-room-events.feature.js";
import { McTrophyFiltersStyles } from "./mc-trophy-filters.styles.js";
import type { McTrophyFiltersProps, TrophyFiltersModel } from "./mc-trophy-filters.types.js";

/**
 * # Trophy filters
 * The bar under the rank header: the Filters button (the sort in force on it; Y on a pad) beside Expand all / Collapse all
 * (R3), and, while the filters are open, the four sorts (Category, Complete %, Points, A-Z) and the two directions as
 * chips. The chosen chip is filled and its word says so. Stops: `filters-toggle`, `expand-all`, `sort:<id>`,
 * `dir:asc`, `dir:desc`, `hide:earned` (the Hide earned toggle chip). A search field (`search`) sits above the bar: its text is
 * the screen's, kept in the store, and the list shows the matches by relevance while it is set.
 *
 * The chip rows are the shared `mc-filter-chips` group (keyed by id, one `mc-filter-pick` each); what a pick means is decided here.
 *
 * Needs `@mc/ui` defined (`mc-hint-button`).
 *
 * @element mc-trophy-filters
 * @prop model - The bar (`TrophyFiltersModel`).
 * @fires mc-trophy-room - `{ type: "filters-toggle" | "expand-all" | "sort" | "direction" | "hide-earned" | "search" }`.
 * @fires mc-search-focus - Bubbles from the search field: whether the caret is in it.
 */
export class McTrophyFilters extends TrophyRoomElement implements McTrophyFiltersProps {
  static override styles = [McTrophyFiltersStyles];

  static override properties: PropertyDeclarations = { model: { attribute: false } };

  declare model: TrophyFiltersModel | null;

  constructor() {
    super();
    this.model = null;
    new FeatureRelay<TrophyRoomEventDetail>(this, TROPHY_ROOM_FEATURE);
  }

  /** The search field, for the route's caret rules. */
  get field(): HTMLElement | null {
    return this.renderRoot.querySelector<McSearchBar>("mc-search-bar")?.field ?? null;
  }

  #button(
    stop: string,
    className: string,
    label: string,
    glyph: TrophyFiltersModel["toggleGlyph"],
    send: TrophyRoomEventDetail,
  ) {
    return html`<mc-hint-button
      class=${className}
      kind="secondary"
      plain
      data-stop=${stop}
      data-key=${stop}
      .label=${label}
      .glyph=${hintGlyphOf(glyph)}
      @mc-press=${(event: Event) => {
        event.stopPropagation();
        this.emit(send);
      }}
    ></mc-hint-button>`;
  }

  // The shared group says which chip (by id) was pressed; what that means (a sort, a direction) is this view's.
  #sorted = (event: CustomEvent<FilterPickDetail>): void => {
    event.stopPropagation();
    const sort = this.model?.sorts.find((candidate) => candidate.id === event.detail.id);
    if (sort) this.emit({ type: "sort", sort: sort.id });
  };

  #directed = (event: CustomEvent<FilterPickDetail>): void => {
    event.stopPropagation();
    const id = event.detail.id;
    if (id === "asc" || id === "desc") this.emit({ type: "direction", descending: id === "desc" });
  };

  #hidden = (event: CustomEvent<FilterPickDetail>): void => {
    event.stopPropagation();
    this.emit({ type: "hide-earned" });
  };

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<mc-search-bar
        value=${m.search.text}
        placeholder=${m.search.placeholder}
        focus-placeholder=${m.search.focusPlaceholder ?? ""}
        clear-label=${m.search.clearLabel}
        escape-clears
        search-stop="search"
        @mc-search=${(event: CustomEvent<McSearchDetail>) => {
          event.stopPropagation();
          this.emit({ type: "search", text: event.detail.value });
        }}
      ></mc-search-bar>
      <div class="bar">
        ${this.#button("filters-toggle", "toggle", m.toggleLabel, m.toggleGlyph, { type: "filters-toggle" })}
        ${this.#button("expand-all", "expand", m.expandLabel, m.expandGlyph, { type: "expand-all" })}
      </div>
      ${
        m.open
          ? html`<mc-filter-chips
                class="chips"
                .chips=${m.sorts}
                .selected=${m.sort}
                stop-prefix="sort:"
                @mc-filter-pick=${this.#sorted}
              ></mc-filter-chips>
              <mc-filter-chips
                class="chips"
                .chips=${[
                  { id: "asc", label: m.ascendingLabel },
                  { id: "desc", label: m.descendingLabel },
                ]}
                .selected=${m.descending ? "desc" : "asc"}
                stop-prefix="dir:"
                @mc-filter-pick=${this.#directed}
              ></mc-filter-chips>
              <mc-filter-chips
                class="chips"
                .chips=${[{ id: "earned", label: m.hideEarnedLabel, selected: m.hideEarned }]}
                stop-prefix="hide:"
                @mc-filter-pick=${this.#hidden}
              ></mc-filter-chips>`
          : nothing
      }`;
  }
}
