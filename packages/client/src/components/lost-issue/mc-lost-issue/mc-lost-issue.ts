import { McLostIssue } from "./McLostIssue.js";

if (!customElements.get("mc-lost-issue")) {
  customElements.define("mc-lost-issue", McLostIssue);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-lost-issue": McLostIssue;
  }
}
