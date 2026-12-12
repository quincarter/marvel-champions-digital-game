import { html, LitElement, nothing, type PropertyDeclarations, type PropertyValues } from "lit";
import { ThemeStyles } from "../../shared/theme.styles.js";
import type { McFieldFocusDetail, McInputDetail, McTextSubmitDetail } from "./mc-text-field.types.js";
import { McTextFieldStyles } from "./mc-text-field.styles.js";

/** Anything else (a number, a date) brings a control of its own, so it is drawn as text. */
const INPUT_TYPES: readonly McTextField["type"][] = ["text", "email", "password"];

/**
 * # Text field
 * A real `<input>` (one line) or `<textarea>` (`multiline`) in the panel, for a pasted decklist, a link or a name. Unlike
 * `mc-search-field` it has no clear button and raises `mc-input` on every change (the screen keeps the text itself), and
 * it is IME-safe: nothing fires mid-composition.
 *
 * - **Escape** leaves the field (keeps the text) and stops there, so it does not also back out of the screen. **Enter**
 *   leaves a one-line field; in a multiline field it is a new line.
 * - **Focus** belongs to the route: a stop calls `focusInput()` / `blurInput()`; `mc-field-focus` says when the caret moves.
 * - The `value` property is adopted only when it differs from what the field holds, so a redraw never resets the caret.
 *
 * @element mc-text-field
 * @attr value - The text.
 * @attr placeholder - What it says while empty, already translated.
 * @attr multiline - A textarea.
 * @attr size - The typed text px size (16: a phone browser zooms in on anything smaller).
 * @attr maxlength - The longest text in characters (0: no limit).
 * @attr disabled - Inert: the native input is disabled (no typing, pasting or caret), the route cannot focus it and nothing it
 *   raises reaches the screen. The text stays shown.
 * @attr type - The input type of a one-line field: `text` (default), `email` or `password`.
 * @attr label - The field's accessible name where it differs from the placeholder (a visible label beside it).
 * @attr description - What a screen reader adds after the name: the help or the error shown under the field.
 * @attr invalid - The text was refused: says so to assistive technology (the words beside it say why).
 * @attr autocomplete - The browser's autofill hint of a one-line field (`off` by default; `email`, `one-time-code`).
 * @attr inputmode - The virtual keyboard a one-line field asks for (`numeric`, `email`...); unset by default.
 * @attr submits - Enter in a one-line field also raises `mc-submit` (a name or a code the screen acts on).
 * @cssprop --mc-field-line - The outline (ink).
 * @cssprop --mc-field-focus - The outline while focused (Hero Red).
 * @fires mc-input - `McInputDetail`.
 * @fires mc-submit - `McTextSubmitDetail`: Enter in a `submits` field.
 * @fires mc-field-focus - `McFieldFocusDetail`.
 */
export class McTextField extends LitElement {
  static override styles = [ThemeStyles, McTextFieldStyles];

  static override properties: PropertyDeclarations = {
    value: { type: String },
    placeholder: { type: String },
    multiline: { type: Boolean, reflect: true },
    size: { type: Number },
    submits: { type: Boolean },
    disabled: { type: Boolean, reflect: true },
    maxLength: { type: Number, attribute: "maxlength" },
    type: { type: String },
    autocomplete: { type: String },
    inputMode: { type: String, attribute: "inputmode" },
    label: { type: String },
    description: { type: String },
    invalid: { type: Boolean, reflect: true },
    focused: { state: true },
  };

  declare value: string;
  declare placeholder: string;
  declare multiline: boolean;
  declare size: number;
  declare submits: boolean;
  declare disabled: boolean;
  declare maxLength: number;
  declare type: "text" | "email" | "password";
  declare autocomplete: string;
  declare inputMode: string;
  declare label: string;
  declare description: string;
  declare invalid: boolean;
  declare focused: boolean;
  #text = "";
  #composing = false;

  constructor() {
    super();
    this.value = "";
    this.placeholder = "";
    this.multiline = false;
    this.size = 16;
    this.submits = false;
    this.disabled = false;
    this.maxLength = 0;
    this.type = "text";
    this.autocomplete = "off";
    this.inputMode = "";
    this.label = "";
    this.description = "";
    this.invalid = false;
    this.focused = false;
  }

  get isFocused(): boolean {
    return this.focused;
  }

  focusInput(): void {
    if (this.disabled) return;
    this.#field()?.focus();
  }

  blurInput(): void {
    this.#field()?.blur();
  }

  /** Puts the field back to `text` (a host refused the edit, a modal covered the screen): it never shows text the screen did not take. */
  restoreValue(text: string): void {
    this.#composing = false;
    this.#text = text;
    // Written to the field itself too: the template only writes a text that differs from the last one it drew.
    const field = this.#field();
    if (field && field.value !== text) field.value = text;
    this.requestUpdate();
  }

  #field(): HTMLInputElement | HTMLTextAreaElement | null {
    return this.renderRoot.querySelector("input, textarea");
  }

  protected override willUpdate(changed: PropertyValues): void {
    if (changed.has("value") && this.value !== this.#text) this.#text = this.value;
  }

  #emit(): void {
    if (this.disabled) return;
    const detail: McInputDetail = { value: this.#text };
    this.dispatchEvent(new CustomEvent("mc-input", { detail, bubbles: true, composed: true }));
  }

  #onInput = (event: Event): void => {
    if (this.disabled) {
      // A paste or a drop that got through: put the field back to what it showed.
      (event.target as HTMLInputElement).value = this.#text;
      return;
    }
    this.#text = (event.target as HTMLInputElement).value;
    if (!this.#composing) this.#emit();
  };

  #onKey = (event: KeyboardEvent): void => {
    if (event.isComposing || this.disabled) return;
    if (event.key === "Escape" || (event.key === "Enter" && !this.multiline)) {
      // Stops here: the same key must not also press whatever the screen route has focused or back out of the screen.
      event.stopPropagation();
      if (event.key === "Enter" && this.submits) {
        const detail: McTextSubmitDetail = { value: this.#text };
        this.dispatchEvent(new CustomEvent("mc-submit", { detail, bubbles: true, composed: true }));
      }
      this.blurInput();
    }
  };

  #setFocus(focused: boolean): void {
    if (this.focused === focused) return;
    this.focused = focused;
    const detail: McFieldFocusDetail = { focused };
    this.dispatchEvent(new CustomEvent("mc-field-focus", { detail, bubbles: true, composed: true }));
  }

  override render() {
    this.style.setProperty("--mc-field-size", `${this.size}px`);
    return this.multiline
      ? html`<textarea
          aria-label=${this.label || this.placeholder}
          aria-description=${this.description || nothing}
          aria-invalid=${this.invalid ? "true" : nothing}
          placeholder=${this.placeholder}
          spellcheck="false"
          autocapitalize="off"
          ?disabled=${this.disabled}
          .value=${this.#text}
          @input=${this.#onInput}
          @keydown=${this.#onKey}
          @compositionstart=${() => (this.#composing = true)}
          @compositionend=${(event: Event) => {
            this.#composing = false;
            this.#text = (event.target as HTMLTextAreaElement).value;
            this.#emit();
          }}
          @focus=${() => this.#setFocus(true)}
          @blur=${() => this.#setFocus(false)}
        ></textarea>`
      : html`<input
          type=${INPUT_TYPES.includes(this.type) ? this.type : "text"}
          enterkeyhint=${this.submits ? "go" : "done"}
          autocomplete=${this.autocomplete || "off"}
          inputmode=${this.inputMode || nothing}
          autocapitalize="off"
          autocorrect="off"
          spellcheck="false"
          aria-label=${this.label || this.placeholder}
          aria-description=${this.description || nothing}
          aria-invalid=${this.invalid ? "true" : nothing}
          ?disabled=${this.disabled}
          maxlength=${this.maxLength > 0 ? this.maxLength : nothing}
          placeholder=${this.placeholder}
          .value=${this.#text}
          @input=${this.#onInput}
          @keydown=${this.#onKey}
          @compositionstart=${() => (this.#composing = true)}
          @compositionend=${(event: Event) => {
            this.#composing = false;
            this.#text = (event.target as HTMLInputElement).value;
            this.#emit();
          }}
          @focus=${() => this.#setFocus(true)}
          @blur=${() => this.#setFocus(false)}
        />`;
  }
}
