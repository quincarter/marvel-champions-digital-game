import { McLayoutOptions } from "./McLayoutOptions.js";

if (!customElements.get("mc-layout-options")) customElements.define("mc-layout-options", McLayoutOptions);

declare global {
  interface HTMLElementTagNameMap {
    "mc-layout-options": McLayoutOptions;
  }
}

export { McLayoutOptions };
