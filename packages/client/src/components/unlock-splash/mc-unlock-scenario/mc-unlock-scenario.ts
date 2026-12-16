import { McUnlockScenario } from "./McUnlockScenario.js";

if (!customElements.get("mc-unlock-scenario")) {
  customElements.define("mc-unlock-scenario", McUnlockScenario);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-unlock-scenario": McUnlockScenario;
  }
}
