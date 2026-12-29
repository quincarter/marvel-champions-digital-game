import { McTableViewPage } from "./McTableViewPage.js";

if (!customElements.get("mc-table-view-page")) {
  customElements.define("mc-table-view-page", McTableViewPage);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-table-view-page": McTableViewPage;
  }
}

export { McTableViewPage };
