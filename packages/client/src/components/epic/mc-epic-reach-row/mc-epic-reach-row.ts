import { McEpicReachRow } from "./McEpicReachRow.js";

if (!customElements.get("mc-epic-reach-row")) {
  customElements.define("mc-epic-reach-row", McEpicReachRow);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-epic-reach-row": McEpicReachRow;
  }
}
