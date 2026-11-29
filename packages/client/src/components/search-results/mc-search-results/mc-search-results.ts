import { McSearchResults } from "./McSearchResults.js";

if (!customElements.get("mc-search-results")) {
  customElements.define("mc-search-results", McSearchResults);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-search-results": McSearchResults;
  }
}

export { McSearchResults };
