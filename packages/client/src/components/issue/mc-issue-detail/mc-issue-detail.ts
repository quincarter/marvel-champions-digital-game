import { McIssueDetail } from "./McIssueDetail.js";

if (!customElements.get("mc-issue-detail")) {
  customElements.define("mc-issue-detail", McIssueDetail);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-issue-detail": McIssueDetail;
  }
}
