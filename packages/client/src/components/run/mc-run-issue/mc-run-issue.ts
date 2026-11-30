import { McRunIssue } from "./McRunIssue.js";

if (!customElements.get("mc-run-issue")) {
  customElements.define("mc-run-issue", McRunIssue);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-run-issue": McRunIssue;
  }
}
