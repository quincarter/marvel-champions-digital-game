import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { BaseStyles, InkTextStyles } from "../../shared/styles/index.js";
import "../mc-text-field/mc-text-field.js";
import type { McTextField } from "../mc-text-field/McTextField.js";
import { McFormFieldStyles } from "./mc-form-field.styles.js";
import type { McFormFieldProps } from "./mc-form-field.types.js";

/**
 * # Form field
 * A visible label over an `mc-text-field`, and one line under it: the help, or the error in its place. The field's own
 * events (`mc-input`, `mc-submit`) pass through; the owner keeps the text.
 *
 * @element mc-form-field
 * @attr label - The label, already translated.
 * @attr value - The text.
 * @attr type - text (default) | email | password.
 * @attr autocomplete - The browser's autofill hint (`username`, `current-password`, `new-password`).
 * @attr placeholder - Faint text in the empty field.
 * @attr help - The line under the field.
 * @attr error - Why the text was refused; shown instead of `help`.
 * @attr disabled - Inert while its form is being sent.
 * @attr locked - Shown, but set somewhere else: `help` says where.
 * @fires mc-input - `McInputDetail`, from the field.
 * @fires mc-submit - `McTextSubmitDetail`, from the field: Enter.
 */
export class McFormField extends LitElement implements McFormFieldProps {
  static override styles = [BaseStyles, InkTextStyles, McFormFieldStyles];

  static override properties: PropertyDeclarations = {
    label: { type: String },
    value: { type: String },
    type: { type: String },
    autocomplete: { type: String },
    placeholder: { type: String },
    help: { type: String },
    error: { type: String },
    disabled: { type: Boolean, reflect: true },
    locked: { type: Boolean, reflect: true },
  };

  declare label: string;
  declare value: string;
  declare type: McFormFieldProps["type"];
  declare autocomplete: string;
  declare placeholder: string;
  declare help: string;
  declare error: string;
  declare disabled: boolean;
  declare locked: boolean;

  constructor() {
    super();
    this.label = "";
    this.value = "";
    this.type = "text";
    this.autocomplete = "off";
    this.placeholder = "";
    this.help = "";
    this.error = "";
    this.disabled = false;
    this.locked = false;
  }

  /** Puts the caret in the field. */
  override focus(): void {
    this.renderRoot.querySelector<McTextField>("mc-text-field")?.focusInput();
  }

  override render() {
    const note = this.error || this.help;
    // The field names itself (a label cannot reach an input in another shadow tree), so these words are for the eye.
    return html`<span class="label" aria-hidden="true">${this.label}</span>
      <mc-text-field
        .label=${this.label}
        .value=${this.value}
        .type=${this.type}
        .autocomplete=${this.autocomplete}
        .placeholder=${this.placeholder}
        .description=${note}
        .invalid=${this.error !== ""}
        .disabled=${this.disabled || this.locked}
        .submits=${true}
      ></mc-text-field>
      ${note ? html`<span class=${this.error ? "note error" : "note"} aria-hidden="true">${note}</span>` : nothing}`;
  }
}
