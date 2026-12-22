import type { AdminSettings } from "../../../api/admin-api.types.js";
import { NO_FORM } from "../../../protocol/admin-protocol.js";
import { formatOf } from "../../../worker/format.js";
import { networkView } from "../../../worker/views/network-views.js";
import { textOf } from "../../../i18n/index.js";
import type { AdminWorkerLike } from "../../../store/admin.store.js";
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

beforeEach(() => {
  sent.length = 0;
  const worker: AdminWorkerLike = {
    postMessage: (message) => void sent.push(message),
    onmessage: null,
    onerror: null,
    terminate: () => {},
  };
  // The store sends through the worker it started; one is started here, so the page has somewhere to send.
  vi.stubGlobal("Worker", function () {
    return worker;
  });
});
afterEach(() => void vi.unstubAllGlobals());

async function page(over: Partial<AdminSettings> = {}) {
  const { startAdmin } = await import("../../../store/admin.store.js");
  const stop = startAdmin(() => ({
    postMessage: (message) => void sent.push(message),
    onmessage: null,
    onerror: null,
    terminate: () => {},
  }));
  sent.length = 0;
  const element = document.createElement("mc-admin-network-view");
  element.view = networkView({ ...SETTINGS, ...over }, null, formatOf("en", textOf("en")), 0);
  element.state = NO_FORM;
  document.body.append(element);
  await element.updateComplete;
  onTestFinished(() => {
    element.remove();
    stop();
  });
  const inside = (selector: string) => element.renderRoot.querySelector(selector)!;
  return { element, inside };
}

describe("mc-admin-network-view", () => {
  it("has the four sections, in order, under the page's heading", async () => {
    const { inside, element } = await page();
    expect(inside("mc-admin-page")).toMatchObject({
      heading: "Network",
      subtitle: expect.stringContaining("at home and from outside"),
    });
    expect([...element.renderRoot.querySelectorAll("mc-admin-panel")].map((panel) => panel.heading)).toEqual([
      "Public address",
      "Set up outside access",
      "Who can find it",
      "Connections",
    ]);
  });

  it("puts the address question here, with the test under it", async () => {
    const { inside } = await page();
    expect(inside("mc-admin-settings-form")).toMatchObject({ parts: ["network"] });
    expect(inside("mc-admin-address-test")).toMatchObject({ test: { canTest: true } });
  });

  it("sends a test, and a save of the address", async () => {
    const { inside } = await page();
    inside("mc-admin-address-test").dispatchEvent(new CustomEvent("mc-admin-test", { bubbles: true, composed: true }));
    expect(sent.at(-1)).toEqual({ type: "test-address" });
    inside("mc-admin-settings-form").dispatchEvent(
      new CustomEvent("mc-admin-save", { detail: { address: "https://b.example" }, bubbles: true, composed: true }),
    );
    expect(sent.at(-1)).toEqual({ type: "save-settings", change: { address: "https://b.example" } });
  });

  it("saves a switch on its own, with only that setting", async () => {
    const { element } = await page();
    const [live, findable, proxy] = [...element.renderRoot.querySelectorAll("mc-admin-switch")];
    live!.dispatchEvent(
      new CustomEvent("mc-admin-toggle", { detail: { key: "liveList", value: false }, bubbles: true, composed: true }),
    );
    expect(sent.at(-1)).toEqual({ type: "save-settings", change: { liveList: false } });
    findable!.dispatchEvent(
      new CustomEvent("mc-admin-toggle", { detail: { key: "findable", value: true }, bubbles: true, composed: true }),
    );
    expect(sent.at(-1)).toEqual({ type: "save-settings", change: { findable: true } });
    proxy!.dispatchEvent(
      new CustomEvent("mc-admin-toggle", { detail: { key: "proxy", value: true }, bubbles: true, composed: true }),
    );
    expect(sent.at(-1)).toEqual({ type: "save-settings", change: { proxy: true } });
  });

  it("shows a proxy that the server's environment holds as locked, with the plain warning", async () => {
    const { element } = await page({ proxy: true, locked: { proxy: "TRUST_PROXY" } });
    const proxy = element.renderRoot.querySelectorAll("mc-admin-switch")[2]!;
    expect(proxy.view).toMatchObject({ on: true, locked: expect.stringContaining("TRUST_PROXY") });
    expect(proxy.view.detail).toContain("only way in");
  });

  it("lists what can't be changed here", async () => {
    const { element } = await page();
    expect([...element.renderRoot.querySelectorAll("dt")].map((term) => term.textContent)).toEqual([
      "Websites allowed to connect",
      "Admin panel port",
    ]);
  });
});
