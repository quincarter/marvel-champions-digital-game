import type { AdminSettings } from "../../api/admin-api.types.js";
import { textOf } from "../../i18n/index.js";
import { formatOf } from "../format.js";
import { settingsView } from "./settings-views.js";

const settings: AdminSettings = {
  name: "Basement",
  reach: "home",
  address: "http://192.168.1.20:8787",
  password: "friday night",
  join: "name",
  canConfirm: true,
  locked: {},
  homeAddresses: [],
  inContainer: false,
};

it.each(["en", "es"] as const)("the invitation names the desktop app only where nothing else connects (%s)", (lang) => {
  const invitation = (address: string) =>
    settingsView({ ...settings, address }, formatOf(lang, textOf(lang))).invitation;
  const desktop = lang === "en" ? "desktop app" : "escritorio";
  expect(invitation(settings.address).message).toContain(desktop);
  expect(invitation("https://basement.lan").message).not.toContain(desktop);
  expect(invitation(""), "the address is asked for first").toMatchObject({ note: expect.stringMatching(/./) });
});
