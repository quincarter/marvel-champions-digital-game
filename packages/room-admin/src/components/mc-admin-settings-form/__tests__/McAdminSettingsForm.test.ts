import type { AdminSettings } from "../../../api/admin-api.types.js";
import { text } from "../../../store/admin.store.js";
import "../../../elements.js";
import type { AdminSaveDetail, AdminSettingsPart } from "../mc-admin-settings-form.types.js";

const SETTINGS: AdminSettings = {
  name: "Basement",
  reach: "internet",
  address: "https://rooms.example.com",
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
  welcome: "",
  modRule: "any",
  chosenMods: [],
  roomLimits: {
    maxRoomParticipants: { value: 25, default: 25, min: 2, max: 100 },
    roomsPerIpPerDay: { value: 50, default: 50, min: 1, max: 10_000 },
    roomLookupsPerIpPerHour: { value: 60, default: 60, min: 1, max: 100_000 },
  },
  proxy: false,
  origins: null,
  port: 8787,
  checkUpdates: true,
  version: "1.9.0",
  isRelease: true,
};

async function form(settings: AdminSettings, parts: readonly AdminSettingsPart[] = ["join"]) {
  const element = document.createElement("mc-admin-settings-form");
  Object.assign(element, { settings, parts, label: "Who can join", button: "Save" });
  document.body.append(element);
  await element.updateComplete;
  onTestFinished(() => element.remove());
  const choice = () => element.renderRoot.querySelector("mc-admin-form")!.shadowRoot!.querySelector("mc-admin-choice")!;
  const cards = () => [...choice().shadowRoot!.querySelectorAll("mc-press-card")];
  const heard: AdminSaveDetail[] = [];
  element.addEventListener("mc-admin-save", (event) => heard.push(event.detail));
  const save = async () => {
    const inner = element.renderRoot.querySelector("mc-admin-form")!;
    inner.shadowRoot!.querySelector("mc-button")!.dispatchEvent(new CustomEvent("mc-press", { bubbles: true }));
    await element.updateComplete;
  };
  return { element, choice, cards, heard, save };
}

describe("mc-admin-settings-form, who can join", () => {
  it("offers the three ways in, with the one in force chosen, and sends the one picked", async () => {
    const { choice, cards, heard, save } = await form(SETTINGS);
    expect(choice()).toMatchObject({ label: text.settings.join.label, intro: text.settings.join.intro });
    expect(cards().map((card) => [card.selected, card.disabled])).toEqual([
      [true, false],
      [false, false],
      [false, false],
    ]);
    cards()[1]!.dispatchEvent(
      new CustomEvent("mc-pressed", { detail: { action: "code" }, bubbles: true, composed: true }),
    );
    await save();
    expect(heard).toEqual([{ join: "code" }]);
  });

  it("can't choose a code or an account where the server doesn't know the official service, and says so", async () => {
    const { choice, cards } = await form({ ...SETTINGS, canConfirm: false });
    expect(cards().map((card) => card.disabled)).toEqual([false, true, true]);
    expect(choice().help).toContain("OFFICIAL_SERVICE_URL");
    expect(choice().help).toContain(text.settings.join.help);
  });

  it("still shows a join already in force as chosen when it can no longer be confirmed", async () => {
    const { cards } = await form({ ...SETTINGS, join: "account", canConfirm: false });
    expect(cards().map((card) => card.selected)).toEqual([false, false, true]);
  });

  it("shows a join the environment sets as it does the other settings, and sends nothing for it", async () => {
    const { choice, cards, heard, save } = await form({ ...SETTINGS, locked: { join: "WHO_CAN_JOIN" } });
    expect(choice().help).toBe(text.settings.locked("WHO_CAN_JOIN"));
    expect(cards().every((card) => card.disabled)).toBe(true);
    await save();
    expect(heard).toEqual([{}]);
  });
});
