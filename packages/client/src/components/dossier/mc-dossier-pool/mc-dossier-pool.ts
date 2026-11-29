import { McDossierPool } from "./McDossierPool.js";

if (!customElements.get("mc-dossier-pool")) {
  customElements.define("mc-dossier-pool", McDossierPool);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-dossier-pool": McDossierPool;
  }
}
