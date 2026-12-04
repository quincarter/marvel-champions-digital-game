import { html, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { ThemeStyles } from "@mc/ui";
import { BuilderElement } from "../shared/BuilderElement.js";
import { McPrintingPickerStyles } from "./mc-printing-picker.styles.js";
import type { PrintingPickerModel } from "./mc-printing-picker.types.js";

/**
 * # Printing picker
 * The deck's choice of identity printing (issue #1186) when its hero has alternate printings: one option per printing
 * (`mc-printing-option`), the main one first. Each press is the option's own `mc-pressed`, relayed here as a `printing` event.
 *
 * Focus stops: `printing:<id>` (`printing:main`).
 *
 * @element mc-printing-picker
 * @prop model - The picker (`PrintingPickerModel`).
 * @fires mc-deck-builder - `printing`.
 */
export class McPrintingPicker extends BuilderElement {
  /** The options are `McPress` parts of this element's own shadow tree: it turns their press into the builder's event. */
  protected override readonly pressRelay = { keepUnknown: true };

  static override styles = [ThemeStyles, McPrintingPickerStyles];

  static override properties: PropertyDeclarations = { model: { attribute: false } };

  declare model: PrintingPickerModel | null;

  constructor() {
    super();
    this.model = null;
  }

  override render() {
    const model = this.model;
    if (!model) return nothing;
    return html`<div class="label" id="label">${model.label}</div>
      <div class="options" role="radiogroup" aria-labelledby="label">
        ${repeat(
          model.options,
          (option) => option.id ?? "main",
          (option) =>
            html`<mc-printing-option .model=${option} ?disabled=${model.disabled !== null}></mc-printing-option>`,
        )}
      </div>
      ${model.disabled ? html`<p class="note" role="status">${model.disabled}</p>` : nothing}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-printing-picker": McPrintingPicker;
  }
}
