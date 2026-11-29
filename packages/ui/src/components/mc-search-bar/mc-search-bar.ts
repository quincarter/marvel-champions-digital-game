import "../mc-search-field/mc-search-field.js";
import { McSearchBar } from "./McSearchBar.js";

if (!customElements.get("mc-search-bar")) {
  customElements.define("mc-search-bar", McSearchBar);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-search-bar": McSearchBar;
  }
}

export { McSearchBar };
