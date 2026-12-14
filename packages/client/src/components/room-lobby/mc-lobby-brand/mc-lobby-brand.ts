import { McLobbyBrand } from "./McLobbyBrand.js";

if (!customElements.get("mc-lobby-brand")) customElements.define("mc-lobby-brand", McLobbyBrand);

declare global {
  interface HTMLElementTagNameMap {
    "mc-lobby-brand": McLobbyBrand;
  }
}
