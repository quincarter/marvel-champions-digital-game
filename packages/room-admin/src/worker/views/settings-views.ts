/** The settings page and the setup, as the page draws them. Pure. */
import type { AdminSettings } from "../../api/admin-api.types.js";
import type { InvitationView, SettingsView, SetupStep, SetupView } from "../../protocol/admin-protocol.js";
import type { Format } from "../format.js";

function invitationOf({ name, address, password, join }: AdminSettings, { text }: Format): InvitationView {
  const t = text.invite;
  // The game's website and phone apps only connect over HTTPS.
  const message = t.message(name, address, password, address.startsWith("http://"), join);
  return { message, note: address === "" ? t.noAddress : "" };
}

export function settingsView(settings: AdminSettings, format: Format): SettingsView {
  const { title, subtitle } = format.text.settings;
  return { page: "settings", title, subtitle, settings, invitation: invitationOf(settings, format) };
}

export const setupView = (step: SetupStep, settings: AdminSettings, format: Format): SetupView => ({
  step,
  settings,
  invitation: invitationOf(settings, format),
});
