import { McDossierWallets } from "./McDossierWallets.js";

if (!customElements.get("mc-dossier-wallets")) {
  customElements.define("mc-dossier-wallets", McDossierWallets);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-dossier-wallets": McDossierWallets;
  }
}
