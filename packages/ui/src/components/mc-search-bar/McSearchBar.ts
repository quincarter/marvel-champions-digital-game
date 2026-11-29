import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { BaseStyles } from "../../shared/styles/index.js";
import type { McSearchField } from "../mc-search-field/McSearchField.js";
import { McSearchBarStyles } from "./mc-search-bar.styles.js";
import type { McSearchBarProps } from "./mc-search-bar.types.js";

/**
 * # Search bar
 * The row above a list: a search field with controls before and after it, and room under it for what narrows the list
 * (filter chips, a second row). It is the one bar of the room deck picker (the Grid / List toggle, then a second bar for
 * the import link), the Decks list (the Filters button) and Take your seats (the magnifier toggle, the Filters button,
 * the Random / art buttons). The controls are the screen own: slot them, and they keep their own events and stops. The
 * field raises `mc-search`, `mc-submit` and `mc-search-focus` itself (composed), and shows the text the screen has
 * taken, never a live draft.
 *
 * @element mc-search-bar
 * @attr value - The text the screen has taken.
 * @attr placeholder - What the field says while empty, already translated.
 * @attr focus-placeholder - What it says while empty and focused (a Steam pad); optional.
 * @attr clear-label - The clear button accessible name, already translated.
 * @attr max-length - The longest text in characters (80).
 * @attr debounce - The typing pause in ms (140).
 * @attr escape-clears - Escape empties a filled field before it leaves an empty one.
 * @attr keep-focus - Enter does not take the caret out (a field that submits).
 * @attr search-stop - The field focus stop key (`data-stop`).
 * @attr clear-stop - The field's clear button focus stop key (`data-stop`); none while empty.
 * @attr wrap - The row wraps.
 * @attr hide-search - The field is out of the row; the other controls stay.
 * @slot start - Controls before the field (a magnifier toggle, a Filters button).
 * @slot - Controls after the field (a Filters button, a view toggle, action buttons).
 * @slot below - What sits under the row (filter chips, a second row), `--search-bar-below-gap` apart.
 * @cssprop --search-bar-height - The field height (44px).
 * @cssprop --search-bar-gap - The space between the row controls (6px); `--search-bar-below-gap` under it (6px).
 * @cssprop --search-bar-align - The row cross-axis alignment (stretch).
 * @cssprop --search-bar-field-basis - The field flex basis when the row wraps (0%).
 * @fires mc-search - `McSearchDetail`, from the field.
 * @csspart search - The search field.
 * @fires mc-submit - `McSubmitDetail`, from the field.
 * @fires mc-search-focus - `McSearchFocusDetail`, from the field.
 */
export class McSearchBar extends LitElement implements McSearchBarProps {
  static override styles = [BaseStyles, McSearchBarStyles];

  static override properties: PropertyDeclarations = {
    value: { type: String },
    placeholder: { type: String },
    focusPlaceholder: { type: String, attribute: "focus-placeholder" },
    clearLabel: { type: String, attribute: "clear-label" },
    maxLength: { type: Number, attribute: "max-length" },
    debounce: { type: Number },
    escapeClears: { type: Boolean, attribute: "escape-clears" },
    keepFocus: { type: Boolean, attribute: "keep-focus" },
    searchStop: { type: String, attribute: "search-stop" },
    clearStop: { type: String, attribute: "clear-stop" },
    wrap: { type: Boolean, reflect: true },
    hideSearch: { type: Boolean, reflect: true, attribute: "hide-search" },
  };

  declare value: string;
  declare placeholder: string;
  declare focusPlaceholder: string;
  declare clearLabel: string;
  declare maxLength: number;
  declare debounce: number;
  declare escapeClears: boolean;
  declare keepFocus: boolean;
  declare searchStop: string;
  declare clearStop: string;
  declare wrap: boolean;
  declare hideSearch: boolean;

  constructor() {
    super();
    this.value = "";
    this.placeholder = "";
    this.focusPlaceholder = "";
    this.clearLabel = "";
    this.maxLength = 80;
    this.debounce = 140;
    this.escapeClears = false;
    this.keepFocus = false;
    this.searchStop = "";
    this.clearStop = "";
    this.wrap = false;
    this.hideSearch = false;
  }

  /** The search field, for the scene caret and text-field escape. */
  get field(): McSearchField | null {
    return this.renderRoot.querySelector<McSearchField>("mc-search-field");
  }

  override render() {
    return html`<div class="bar">
        <slot name="start"></slot>
        ${
          this.hideSearch
            ? nothing
            : html`<mc-search-field
                class="search"
                part="search"
                data-stop=${this.searchStop || nothing}
                .value=${this.value}
                .placeholder=${this.placeholder}
                .clearLabel=${this.clearLabel}
                .clearStop=${this.clearStop}
                .focusPlaceholder=${this.focusPlaceholder}
                .maxLength=${this.maxLength}
                .debounce=${this.debounce}
                ?escape-clears=${this.escapeClears}
                ?keep-focus=${this.keepFocus}
              ></mc-search-field>`
        }
        <slot></slot>
      </div>
      <slot name="below"></slot>`;
  }
}
