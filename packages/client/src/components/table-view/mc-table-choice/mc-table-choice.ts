import { McTableChoice } from "./McTableChoice.js";

if (!customElements.get("mc-table-choice")) customElements.define("mc-table-choice", McTableChoice);

declare global {
  interface HTMLElementTagNameMap {
    "mc-table-choice": McTableChoice;
  }
}
