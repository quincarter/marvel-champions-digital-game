import { McTitleArt } from "./McTitleArt.js";

if (!customElements.get("mc-title-art")) customElements.define("mc-title-art", McTitleArt);

declare global {
  interface HTMLElementTagNameMap {
    "mc-title-art": McTitleArt;
  }
}

export { McTitleArt };
