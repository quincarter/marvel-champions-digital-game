import { html, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { ThemeStyles, type McDialog, type McSearchBar, type McSearchDetail, type McSearchField } from "@mc/ui";
import { BuilderElement } from "../shared/BuilderElement.js";
import { McCameoPickerStyles } from "./mc-cameo-picker.styles.js";
import type { CameoPickerModel } from "./mc-cameo-picker.types.js";

/**
 * # Cameo ally picker
 * The allies the deck's Cameo could bring (issue #1655), as a dialog: a search box above a grid of `mc-cameo-option`s.
 * A press on an ally chooses it; Close, B, Escape or a tap on the scrim leaves the choice as it was. The search box sits
 * above the scrolling grid, never over it. Ranking is the owner's: this only says what was typed.
 *
 * Focus stops: `cameo-search`, `cameo-search-clear` (while there is text), `cameo:<id>`, `cameo-close`.
 *
 * @element mc-cameo-picker
 * @prop model - The picker (`CameoPickerModel`).
 * @fires mc-deck-builder - `cameo-search`, `cameo-pick`, `cameo-inspect`, `sheet-close`.
 * @fires mc-dialog-dismiss - A tap on the scrim (bubbles from the dialog).
 * @fires mc-search-focus - The caret entered or left the search box (from the field).
 */
export class McCameoPicker extends BuilderElement {
  /** The options are `McPress` parts of this element's own shadow tree: it turns their press into the builder's event. */
  protected override readonly pressRelay = { keepUnknown: true };

  static override styles = [ThemeStyles, McCameoPickerStyles];

  static override properties: PropertyDeclarations = { model: { attribute: false } };

  declare model: CameoPickerModel | null;

  constructor() {
    super();
    this.model = null;
  }

  /** The grid's scroller, for the pad's stick and paging. */
  get scroller(): HTMLElement | null {
    return this.renderRoot.querySelector<McDialog>("mc-dialog")?.scroller ?? null;
  }

  /** The search field, so a pad can take the caret out of it. */
  get field(): McSearchField | null {
    return this.renderRoot.querySelector<McSearchBar>("mc-search-bar")?.field ?? null;
  }

  override render() {
    const model = this.model;
    if (!model) return nothing;
    return html`<mc-dialog tall .heading=${model.title} .width=${760}>
      <mc-search-bar
        slot="intro"
        .value=${model.search.text}
        .placeholder=${model.search.placeholder}
        .clearLabel=${model.search.clearLabel}
        .maxLength=${0}
        .debounce=${150}
        search-stop="cameo-search"
        clear-stop="cameo-search-clear"
        @mc-search=${(event: CustomEvent<McSearchDetail>) => {
          event.stopPropagation();
          this.emit({ type: "cameo-search", text: event.detail.value });
        }}
      ></mc-search-bar>
      ${
        model.options.length === 0
          ? html`<p class="empty" role="status">${model.emptyText}</p>`
          : html`<div class="grid" role="radiogroup" aria-label=${model.title}>
              ${repeat(
                model.options,
                (option) => option.id,
                (option) => html`<mc-cameo-option .model=${option}></mc-cameo-option>`,
              )}
            </div>`
      }
      <mc-button
        slot="footer"
        class="close"
        kind="secondary"
        data-stop="cameo-close"
        .label=${model.closeLabel}
        @mc-press=${this.send({ type: "sheet-close" })}
      ></mc-button>
    </mc-dialog>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-cameo-picker": McCameoPicker;
  }
}
