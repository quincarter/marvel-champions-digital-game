import { McShowcasePreview } from "./McShowcasePreview.js";

if (!customElements.get("mc-showcase-preview")) {
  customElements.define("mc-showcase-preview", McShowcasePreview);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-showcase-preview": McShowcasePreview;
  }
}

export { McShowcasePreview };
