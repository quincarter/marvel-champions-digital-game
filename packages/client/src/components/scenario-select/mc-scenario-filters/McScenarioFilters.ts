import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { ThemeStyles, type McSearchBar, type McSearchDetail, type McSearchField } from "@mc/ui";
import { pressOf, raiseScenarioSelect } from "../scenario-select.types.js";
import "../mc-scenario-chips/mc-scenario-chips.js";
import "../mc-scenario-inspect-hint/mc-scenario-inspect-hint.js";
import { McScenarioFiltersStyles } from "./mc-scenario-filters.styles.js";
import type { ScenarioFiltersModel } from "./mc-scenario-filters.types.js";

/**
 * # Scenario filters
 * The top of Choose a scenario's list, drawn with one `mc-search-bar` (`@mc/ui`, the bar Seats and the deck pickers
 * use): the search field, the magnifier toggle that shows it on a narrow screen, the Filters button (with the pad's
 * Inspect hint beside it on a wide one) and the product chips. The bar owns the field (its event, debounce, clear and
 * focus); this wrapper keeps the Inspect hint, the events and the arrangement. A wide screen draws the field always,
 * with the chips wrapped under it; a narrow one draws the toggle and the chips as one sideways rail, the field only
 * while the toggle is on.
 *
 * Focus stops, in order: `scenario-search-toggle`, `scenario-search`, `filters-toggle`, `scenario-active-chip` (folded, the
 * chosen box: a press clears it), `scenario-chip:<id>` (only while the chips are open).
 *
 * @element mc-scenario-filters
 * @prop model - `ScenarioFiltersModel`.
 * @attr wide - A wide screen's arrangement (set by the page).
 * @fires mc-scenario-select - A `press` of a control or a chip, and a `search` with the typed text.
 */
export class McScenarioFilters extends LitElement {
  static override styles = [ThemeStyles, McScenarioFiltersStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    wide: { type: Boolean, reflect: true },
  };

  declare model: ScenarioFiltersModel | null;
  declare wide: boolean;

  constructor() {
    super();
    this.model = null;
    this.wide = false;
  }

  /** The search field, for its caret (the scene's Escape and focus rules): the one the shared search bar draws. */
  get searchField(): McSearchField | null {
    return this.renderRoot.querySelector<McSearchBar>("mc-search-bar")?.field ?? null;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    const inlineChips = m.filtersButton === null;
    // The bar wraps; each control takes its `order` and basis from the styles.
    return html`<mc-search-bar
      wrap
      ?hide-search=${!m.searchShown}
      value=${m.searchValue}
      placeholder=${m.placeholder}
      clear-label=${m.clearLabel}
      search-stop="scenario-search"
      .debounce=${140}
      .maxLength=${80}
      escape-clears
      @mc-search=${(event: CustomEvent<McSearchDetail>) => {
        event.stopPropagation();
        raiseScenarioSelect(this, { type: "search", value: event.detail.value });
      }}
    >
      ${
        m.searchToggle
          ? html`<mc-search-toggle
              slot="start"
              class="toggle"
              data-stop="scenario-search-toggle"
              .label=${m.searchToggle.label}
              ?selected=${m.searchToggle.active}
              @mc-press=${pressOf(this, "scenario-search-toggle")}
            ></mc-search-toggle>`
          : nothing
      }
      ${
        m.inspectHint
          ? html`<mc-scenario-inspect-hint
              class="hint"
              .text=${m.inspectHint.text}
              .glyph=${m.inspectHint.glyph}
            ></mc-scenario-inspect-hint>`
          : nothing
      }
      ${
        m.filtersButton
          ? html`<mc-hint-button
              class="filters"
              data-stop="filters-toggle"
              plain
              .label=${m.filtersButton.label}
              .glyph=${m.filtersButton.glyph}
              @mc-press=${pressOf(this, "filters-toggle")}
            ></mc-hint-button>`
          : nothing
      }
      ${
        m.activeChip
          ? html`<mc-filter-chip
              class="active"
              data-stop="scenario-active-chip"
              .label=${m.activeChip.label}
              .value=${m.activeChip.id}
              hug
              selected
              @mc-activate=${pressOf(this, `scenario-chip:${m.activeChip.id}`)}
            ></mc-filter-chip>`
          : nothing
      }
      ${
        m.chipsShown
          ? html`<mc-scenario-chips
              class=${inlineChips ? "chips inline" : "chips"}
              ?rail=${!this.wide}
              .chips=${m.chips}
            ></mc-scenario-chips>`
          : nothing
      }
    </mc-search-bar>`;
  }
}
