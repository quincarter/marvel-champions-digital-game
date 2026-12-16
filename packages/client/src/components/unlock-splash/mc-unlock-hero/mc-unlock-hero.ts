import { McUnlockHero } from "./McUnlockHero.js";

if (!customElements.get("mc-unlock-hero")) {
  customElements.define("mc-unlock-hero", McUnlockHero);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-unlock-hero": McUnlockHero;
  }
}
