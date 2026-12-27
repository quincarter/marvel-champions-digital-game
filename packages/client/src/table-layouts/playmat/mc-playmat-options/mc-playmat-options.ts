import { McPlaymatOptions } from "./McPlaymatOptions.js";

if (!customElements.get("mc-playmat-options")) customElements.define("mc-playmat-options", McPlaymatOptions);

declare global {
  interface HTMLElementTagNameMap {
    "mc-playmat-options": McPlaymatOptions;
  }
}

export { McPlaymatOptions };
