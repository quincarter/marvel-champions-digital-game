import { McAdminChat } from "./McAdminChat.js";

export { McAdminChat };

if (!customElements.get("mc-admin-chat")) {
  customElements.define("mc-admin-chat", McAdminChat);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-admin-chat": McAdminChat;
  }
}
