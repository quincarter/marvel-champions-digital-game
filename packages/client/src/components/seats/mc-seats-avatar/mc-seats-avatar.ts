import { McSeatsAvatar } from "./McSeatsAvatar.js";

if (!customElements.get("mc-seats-avatar")) {
  customElements.define("mc-seats-avatar", McSeatsAvatar);
}
