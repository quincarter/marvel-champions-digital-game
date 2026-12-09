import { McContextMenu } from "./McContextMenu.js";

if (!customElements.get("mc-context-menu")) customElements.define("mc-context-menu", McContextMenu);

declare global {
  interface HTMLElementTagNameMap {
    "mc-context-menu": McContextMenu;
  }
}

export { McContextMenu };
