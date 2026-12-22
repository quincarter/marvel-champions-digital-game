import { McAdminContentPlayers } from "./McAdminContentPlayers.js";

export { McAdminContentPlayers };

if (!customElements.get("mc-admin-content-players")) {
  customElements.define("mc-admin-content-players", McAdminContentPlayers);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-admin-content-players": McAdminContentPlayers;
  }
}
