import { McFormField } from "./McFormField.js";

export { McFormField };

if (!customElements.get("mc-form-field")) {
  customElements.define("mc-form-field", McFormField);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-form-field": McFormField;
  }
}
