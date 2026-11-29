import { McPageCrop } from "./McPageCrop.js";

if (!customElements.get("mc-page-crop")) {
  customElements.define("mc-page-crop", McPageCrop);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-page-crop": McPageCrop;
  }
}
