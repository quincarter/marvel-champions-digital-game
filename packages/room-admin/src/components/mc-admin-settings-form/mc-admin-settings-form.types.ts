import type { AdminSettingsChange } from "../../api/admin-api.types.js";

/** A part of the settings: a step of the setup, or a stretch of the settings page. */
export type AdminSettingsPart = "name" | "network" | "password" | "join";

/** What `mc-admin-save` carries: what is in every field that can be changed. */
export type AdminSaveDetail = AdminSettingsChange;

declare global {
  interface HTMLElementEventMap {
    "mc-admin-save": CustomEvent<AdminSaveDetail>;
  }
}
