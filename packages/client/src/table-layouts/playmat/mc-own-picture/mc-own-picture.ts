import { McOwnPicture } from "./McOwnPicture.js";

if (!customElements.get("mc-own-picture")) customElements.define("mc-own-picture", McOwnPicture);

declare global {
  interface HTMLElementTagNameMap {
    "mc-own-picture": McOwnPicture;
  }
}

export { McOwnPicture };
