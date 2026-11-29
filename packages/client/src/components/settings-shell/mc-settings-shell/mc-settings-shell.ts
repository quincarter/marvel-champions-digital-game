import { McSettingsShell } from "./McSettingsShell";
if (!customElements.get("mc-settings-shell")) {
  customElements.define("mc-settings-shell", McSettingsShell);
}
