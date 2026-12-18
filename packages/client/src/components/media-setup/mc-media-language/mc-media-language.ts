import { McMediaLanguage } from "./McMediaLanguage.js";

if (!customElements.get("mc-media-language")) customElements.define("mc-media-language", McMediaLanguage);

declare global {
  interface HTMLElementTagNameMap {
    "mc-media-language": McMediaLanguage;
  }
}

export { McMediaLanguage };
