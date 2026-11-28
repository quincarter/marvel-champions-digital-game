import { McCompetitiveConcede } from "./McCompetitiveConcede.js";

if (!customElements.get("mc-competitive-concede")) {
  customElements.define("mc-competitive-concede", McCompetitiveConcede);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-competitive-concede": McCompetitiveConcede;
  }
}

export { McCompetitiveConcede };
