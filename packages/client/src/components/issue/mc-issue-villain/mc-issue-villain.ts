import { McIssueVillain } from "./McIssueVillain.js";

if (!customElements.get("mc-issue-villain")) {
  customElements.define("mc-issue-villain", McIssueVillain);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-issue-villain": McIssueVillain;
  }
}
