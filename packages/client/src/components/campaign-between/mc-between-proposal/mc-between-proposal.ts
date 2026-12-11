import { McBetweenProposal } from "./McBetweenProposal.js";

if (!customElements.get("mc-between-proposal")) customElements.define("mc-between-proposal", McBetweenProposal);

declare global {
  interface HTMLElementTagNameMap {
    "mc-between-proposal": McBetweenProposal;
  }
}
