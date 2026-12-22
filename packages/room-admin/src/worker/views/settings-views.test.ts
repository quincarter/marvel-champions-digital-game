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
  liveList: true,
  findable: false,
  canBeFound: false,
  findPortTaken: false,
  roomsNeedPassword: false,
  roomLimits: {
    maxRoomParticipants: { value: 25, default: 25, min: 2, max: 100 },
    roomsPerIpPerDay: { value: 50, default: 50, min: 1, max: 10_000 },
    roomLookupsPerIpPerHour: { value: 60, default: 60, min: 1, max: 100_000 },
  },
  proxy: false,
  origins: null,
  port: 8787,
};

it.each(["en", "es"] as const)("the invitation names the desktop app only where nothing else connects (%s)", (lang) => {
  const invitation = (address: string) =>
    settingsView({ ...settings, address }, formatOf(lang, textOf(lang))).invitation;
  const desktop = lang === "en" ? "desktop app" : "escritorio";
  expect(invitation(settings.address).message).toContain(desktop);
  expect(invitation("https://basement.lan").message).not.toContain(desktop);
  expect(invitation(""), "the address is asked for first").toMatchObject({ note: expect.stringMatching(/./) });
});

it.each([
  ["en", "code", "account or a recovery code"],
  ["en", "account", "need an account."],
  ["es", "code", "código de recuperación"],
  ["es", "account", "necesitas una cuenta."],
] as const)(
  "the invitation says what a player needs when it asks for more than a name (%s, %s)",
  (lang, join, words) => {
    const message = (join: AdminSettings["join"]) =>
      settingsView({ ...settings, join }, formatOf(lang, textOf(lang))).invitation.message;
    expect(message(join)).toContain(words);
    expect(message(join).split("\n").length).toBe(message("name").split("\n").length + 1);
  },
);
