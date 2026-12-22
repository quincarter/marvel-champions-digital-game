/** The settings page and the setup, as the page draws them. Pure. */
import type { AdminSettings } from "../../api/admin-api.types.js";
import type { InvitationView, SettingsView, SetupStep, SetupView } from "../../protocol/admin-protocol.js";
import type { Format } from "../format.js";
import { switchView } from "./switch-view.js";

function invitationOf({ name, address, password, join }: AdminSettings, { text }: Format): InvitationView {
  const t = text.invite;
  // The game's website and phone apps only connect over HTTPS.
  const message = t.message(name, address, password, address.startsWith("http://"), join);
  return { message, note: address === "" ? t.noAddress : "" };
}

function updatesOf(settings: AdminSettings, format: Format): SettingsView["updates"] {
  const t = format.text.updates;
  const { checkUpdates: on, version, isRelease, locked } = settings;
  return {
    heading: t.heading,
    facts: [{ label: t.running, value: version }],
    check: isRelease
      ? switchView("checkUpdates", t.check, on, on ? t.on : t.off, on ? t.asks : "", locked.checkUpdates, format)
      : null,
    note: isRelease ? "" : t.notRelease,
  };
}

export function settingsView(settings: AdminSettings, format: Format): SettingsView {
  const { title, subtitle } = format.text.settings;
  return {
    page: "settings",
    title,
    subtitle,
    settings,
    updates: updatesOf(settings, format),
    invitation: invitationOf(settings, format),
  };
}

export const setupView = (step: SetupStep, settings: AdminSettings, format: Format): SetupView => ({
  step,
  settings,
  invitation: invitationOf(settings, format),
});
