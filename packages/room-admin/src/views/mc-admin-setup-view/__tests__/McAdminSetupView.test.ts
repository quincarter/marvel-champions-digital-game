import type { AdminSettings } from "../../../api/admin-api.types.js";
import { textOf } from "../../../i18n/index.js";
import { NO_FORM, type PictureResult, type PictureWork } from "../../../protocol/admin-protocol.js";
import type { AdminWorkerLike } from "../../../store/admin.store.js";
import { formatOf } from "../../../worker/format.js";
import { setupView } from "../../../worker/views/settings-views.js";
import "../../../elements.js";

const SETTINGS: AdminSettings = {
  name: "Attic",
  reach: "internet",
  address: "https://rooms.example.com",
  password: "open sesame",
  join: "name",
  canConfirm: true,
  locked: {},
  homeAddresses: [],
  inContainer: true,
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

const sent: unknown[] = [];

afterEach(() => void vi.unstubAllGlobals());

async function brandingStep(work: PictureWork | null, result: PictureResult | null = null) {
  const { startAdmin } = await import("../../../store/admin.store.js");
  const worker: AdminWorkerLike = {
    postMessage: (message) => void sent.push(message),
    onmessage: null,
    onerror: null,
    terminate: () => {},
  };
  const stop = startAdmin(() => worker);
  sent.length = 0;
  const element = document.createElement("mc-admin-setup-view");
  element.view = setupView("branding", SETTINGS, formatOf("en", textOf("en")));
  Object.assign(element, { state: NO_FORM, work, result });
  document.body.append(element);
  await element.updateComplete;
  onTestFinished(() => {
    element.remove();
    stop();
  });
  const form = element.renderRoot.querySelector("mc-admin-form")!;
  await form.updateComplete;
  const named = (label: string) =>
    [...element.renderRoot.querySelectorAll<HTMLElementTagNameMap["mc-button"]>("mc-button")].find(
      (button) => button.label === label,
    )!;
  const press = (button: Element) =>
    button.dispatchEvent(new CustomEvent("mc-press", { bubbles: true, composed: true }));
  return { element, named, press };
}

describe("the branding step of the setup", () => {
  it("holds Back, Skip and Continue while a picture is on its way, so its result is seen here", async () => {
    const { element, named, press } = await brandingStep({ picture: "logo", remove: false });
    const form = element.renderRoot.querySelector("mc-admin-form")!;
    const inForm = [...form.renderRoot.querySelectorAll<HTMLElementTagNameMap["mc-button"]>("mc-button")];
    expect([named("Back").disabled, named("Skip setup").disabled, inForm.at(-1)!.disabled]).toEqual([true, true, true]);
    for (const button of [named("Back"), named("Skip setup"), inForm.at(-1)!]) press(button);
    expect(sent).toEqual([]);
  });

  it("goes on once nothing is on its way, and shows a refusal in its row", async () => {
    const result = { picture: "logo", done: "", error: "That is not a PNG, JPEG or WebP picture." } as const;
    const { element, named, press } = await brandingStep(null, result);
    expect(named("Back").disabled).toBe(false);
    const row = element.renderRoot.querySelector("mc-admin-branding")!.renderRoot.querySelector("mc-admin-picture")!;
    expect(row.renderRoot.querySelector(".error")!.textContent).toBe(result.error);
    press(named("Back"));
    expect(sent).toEqual([{ type: "setup-back" }]);
  });
});
