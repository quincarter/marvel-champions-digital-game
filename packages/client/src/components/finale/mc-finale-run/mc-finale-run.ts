import { McFinaleRun } from "./McFinaleRun.js";

if (!customElements.get("mc-finale-run")) {
  customElements.define("mc-finale-run", McFinaleRun);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-finale-run": McFinaleRun;
  }
}
