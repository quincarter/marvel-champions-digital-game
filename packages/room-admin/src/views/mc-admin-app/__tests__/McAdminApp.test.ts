import type { AdminSettings } from "../../../api/admin-api.types.js";
import { type AdminCommand, type AdminSnapshot, NO_FORM, type PageView } from "../../../protocol/admin-protocol.js";
import { type AdminWorkerLike, text } from "../../../store/admin.store.js";
import { formatOf } from "../../../worker/format.js";
import { networkView } from "../../../worker/views/network-views.js";
import "../../../elements.js";

/** In place of the worker: keeps what the page sent, and answers when told to. */
class FakeWorker implements AdminWorkerLike {
  static last: FakeWorker;
  readonly sent: AdminCommand[] = [];
  onmessage: AdminWorkerLike["onmessage"] = null;
  onerror: AdminWorkerLike["onerror"] = null;
  ended = false;
  constructor() {
    FakeWorker.last = this;
  }
  postMessage(message: AdminCommand): void {
    this.sent.push(message);
  }
  terminate(): void {
    this.ended = true;
  }
}

const OPEN: Partial<AdminSnapshot> = {
  gate: "open",
  serverName: "Game night",
  user: { name: "admin", role: "Owner", owner: true, toSetUp: false },
  offline: false,
  view: null,
};
const SETTINGS: AdminSettings = {
  name: "Room server",
  reach: null,
  address: "",
  password: "AAAAA-BBBBB",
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
const rooms = {
  page: "rooms",
  title: "Rooms",
  subtitle: "1 open now.",
  rooms: { caption: "Rooms", empty: "", columns: [], rows: [] },
  rules: null,
} as const;

async function app(path = "/rooms") {
  vi.stubGlobal("Worker", FakeWorker);
  history.replaceState(null, "", path);
  const element = document.createElement("mc-admin-app");
  document.body.append(element);
  onTestFinished(() => {
    element.remove();
    vi.unstubAllGlobals();
  });
  const worker = FakeWorker.last;
  // A signal's change reaches the element in a later task.
  const drawn = async () => {
    await new Promise((done) => setTimeout(done));
    await element.updateComplete;
  };
  const say = async (patch: Partial<AdminSnapshot>) => {
    worker.onmessage!({ data: { type: "update", patch } });
    await drawn();
  };
  await drawn();
  return { element, say, drawn, worker, shown: (tag: string) => element.renderRoot.querySelector<HTMLElement>(tag) };
}

describe("mc-admin-app", () => {
  it("starts the worker on the address's page, and ends it when removed", async () => {
    const { element, worker } = await app("/rooms/r1");
    expect(worker.sent).toEqual([
      { type: "start", language: "en", route: { page: "room", id: "r1" }, visible: !document.hidden },
    ]);
    element.remove();
    expect(worker.ended).toBe(true);
  });

  it("shows the gate the worker names, and titles the document after the page and the server", async () => {
    const { say, shown } = await app();
    await say({ gate: "sign-in", serverName: "Game night", view: null, user: null });
    expect(shown("mc-admin-sign-in-view")).not.toBeNull();
    expect(document.title).toBe("Game night");
    await say({ gate: "choose-password" });
    expect(shown("mc-admin-choose-password-view")).not.toBeNull();
    await say({ ...OPEN, view: rooms });
    expect(shown("mc-admin-rooms-view")).not.toBeNull();
    expect(document.title).toBe("Rooms · Game night");
  });

  it("takes an owner through the setup a step at a time, their own password first", async () => {
    const { say, shown, worker } = await app("/");
    const inside = (view: string, tag: string) => shown(view)!.shadowRoot!.querySelector<HTMLElement>(tag);
    await say({ gate: "choose-password", user: { ...OPEN.user!, toSetUp: true } });
    expect(inside("mc-admin-choose-password-view", "mc-admin-steps")).toMatchObject({ current: 0 });
    const setup = { step: "name", settings: SETTINGS, invitation: { message: "Join me", note: "" } } as const;
    await say({ gate: "setup", setup });
    expect(inside("mc-admin-setup-view", "mc-admin-steps")).toMatchObject({ current: 1 });
    const change = { name: "Basement" };
    inside("mc-admin-setup-view", "mc-admin-settings-form")!.dispatchEvent(
      new CustomEvent("mc-admin-save", { detail: change, bubbles: true, composed: true }),
    );
    expect(worker.sent.at(-1)).toEqual({ type: "save-settings", change });
    await say({ setup: { ...setup, step: "invite" } });
    expect(inside("mc-admin-setup-view", "mc-admin-invitation")).toMatchObject({ invitation: setup.invitation });
    inside("mc-admin-setup-view", "mc-admin-form")!.dispatchEvent(new CustomEvent("mc-admin-submit", { detail: {} }));
    expect(worker.sent.at(-1)).toEqual({ type: "finish-setup" });
  });

  it("starts each step of the setup at its heading, and stays in the form when a step is refused", async () => {
    const { say, shown } = await app("/");
    const settings = { ...SETTINGS, locked: { name: "SERVER_NAME" } };
    const setup = { step: "name", settings, invitation: { message: "Join me", note: "" } } as const;
    const heading = () =>
      shown("mc-admin-setup-view")!.shadowRoot!.querySelector("mc-admin-gate")!.shadowRoot!.activeElement;
    await say({ gate: "setup", setup });
    await vi.waitFor(() => expect(heading()?.tagName).toBe("H1"));
    (heading() as HTMLElement).blur();
    // Enter in a field leaves it, then the form is sent and refused for no field in particular.
    await say({ form: { ...NO_FORM, busy: true } });
    await say({ form: { ...NO_FORM, attempt: 1, error: text.error.offline } });
    expect(heading()).toBeNull();
    await say({ form: NO_FORM, setup: { ...setup, step: "invite" } });
    await vi.waitFor(() => expect(heading()?.tagName).toBe("H1"));
  });

  it("has the settings for an owner only", async () => {
    const { say, shown } = await app("/settings");
    const pages = () =>
      (shown("mc-admin-shell") as HTMLElementTagNameMap["mc-admin-shell"]).items.map(({ key }) => key);
    await say(OPEN);
    expect(pages()).toContain("settings");
    expect(shown("mc-admin-page")).toMatchObject({ heading: "Settings" });
    await say({ user: { ...OPEN.user!, owner: false } });
    expect(pages()).not.toContain("settings");
    expect(shown("mc-admin-page")).toMatchObject({ heading: text.missing.title });
  });

  it("has the network page for an owner only, after Rooms in the navigation", async () => {
    const { say, shown } = await app("/network");
    const pages = () =>
      (shown("mc-admin-shell") as HTMLElementTagNameMap["mc-admin-shell"]).items.map(({ key }) => key);
    await say(OPEN);
    expect(pages()).toEqual(["overview", "people", "rooms", "network", "content", "admins", "settings", "more"]);
    expect(shown("mc-admin-page")).toMatchObject({ heading: "Network" });
    const network = networkView(SETTINGS, null, formatOf("en", text), 0);
    await say({ view: network });
    expect(shown("mc-admin-network-view")).toMatchObject({ view: network });
    expect(document.title).toBe("Network \u00b7 Game night");
    await say({ user: { ...OPEN.user!, owner: false } });
    expect(pages()).toEqual(["overview", "people", "rooms", "more"]);
    expect(shown("mc-admin-network-view")).toBeNull();
    expect(shown("mc-admin-page")).toMatchObject({ heading: text.missing.title });
  });

  it("keeps the address with the network and links to it from the settings", async () => {
    const { say, shown } = await app("/settings");
    const settings = {
      page: "settings",
      title: "Settings",
      subtitle: "",
      settings: SETTINGS,
      updates: { heading: "Updates", facts: [], check: null, note: "" },
      invitation: { message: "Join me", note: "" },
    } as unknown as PageView;
    await say({ ...OPEN, view: settings });
    const inside = shown("mc-admin-settings-view")!.shadowRoot!;
    expect(inside.querySelector("mc-admin-settings-form")).toMatchObject({ parts: ["name", "password", "join"] });
    expect(inside.querySelector("a")!.getAttribute("href")).toBe("/network");
  });

  it("follows its own links without a page load, and never shows the last page under the new heading", async () => {
    const { say, shown, drawn, worker } = await app();
    await say({ ...OPEN, view: rooms });
    const link = document.createElement("a");
    link.href = "/people";
    shown("mc-admin-shell")!.append(link);
    const press = new MouseEvent("click", { bubbles: true, composed: true, cancelable: true });
    link.dispatchEvent(press);
    await drawn();
    expect(press.defaultPrevented).toBe(true);
    expect(location.pathname).toBe("/people");
    expect(worker.sent.at(-1)).toEqual({ type: "route", route: { page: "people" } });
    expect(shown("mc-admin-rooms-view")).toBeNull();
    expect(shown("mc-admin-page")).toMatchObject({ heading: "People" });
  });

  it("puts the reader at the start of the page once they are let in, but not on a first load", async () => {
    const { say, shown } = await app();
    const inMain = () => shown("mc-admin-shell")!.shadowRoot!.activeElement?.tagName === "MAIN";
    await say(OPEN);
    expect(inMain()).toBe(false);
    await say({ gate: "sign-in", user: null });
    await say(OPEN);
    expect(inMain()).toBe(true);
  });

  it("asks before removing someone, and what to keep them out of", async () => {
    const { say, shown, worker } = await app("/rooms/r1");
    const table = {
      caption: "People",
      empty: "",
      columns: [{ key: "name", label: "Name", narrow: "title" }],
      rows: [{ key: "r1:p2", cells: [{ text: "Sam" }] }],
    } as const;
    const line = { from: "p2", at: 5, text: "hi" };
    const chat = [{ key: "a", name: "Sam", text: "hi", time: "now", remove: "Remove", line }];
    const view = {
      page: "room",
      id: "r1",
      title: "ABC234",
      subtitle: "",
      people: table,
      peopleNote: "",
      facts: [],
      chat,
      access: null,
    };
    await say({ ...OPEN, view: view as PageView });
    const room = shown("mc-admin-room-view")!.shadowRoot!;
    const detail = { row: "r1:p2", action: "remove" };
    room.querySelector("mc-data-table")!.dispatchEvent(new CustomEvent("mc-row-action", { detail, bubbles: true }));
    const question = { kind: "remove", room: "r1", person: "p2", block: "room" };
    expect(worker.sent.at(-1)).toEqual({ type: "ask", question });
    room.querySelector("mc-admin-chat")!.shadowRoot!.querySelector("mc-icon-button")!.click();
    expect(worker.sent.at(-1)).toEqual({ type: "remove-line", room: "r1", line });

    const choice = (label: string, others: string) => ({ label, others });
    const blocks = {
      via: "",
      first: "room",
      room: choice("This room", ""),
      server: choice("The server", "1 other"),
    } as const;
    const dialog = { title: "Remove Sam?", body: "", button: "Remove Sam", blocks };
    await say({ dialog, form: { ...NO_FORM, error: "No." } });
    expect(room.querySelector(".error")!.textContent, "said in the dialog alone").toBe("");
    const element = shown("mc-admin-dialog") as HTMLElementTagNameMap["mc-admin-dialog"];
    const inside = element.shadowRoot!;
    const row = (key: string) => inside.querySelector<HTMLElement>(`[data-block="${key}"]`)!;
    const press = async (target: HTMLElement) => {
      target.click();
      await element.updateComplete;
      return [row("room").getAttribute("aria-checked"), row("server").getAttribute("aria-checked")];
    };
    const yes = inside.querySelector<HTMLElement>('mc-button[kind="primary"]')!;
    expect(inside.querySelector(".error")!.textContent).toBe("No.");
    expect(await press(yes)).toEqual(["true", "false"]);
    expect(worker.sent.at(-1)).toEqual({ type: "confirm", block: "room" });
    expect(await press(row("server"))).toEqual(["true", "true"]);
    expect(inside.querySelector(".others")!.textContent).toBe("1 other");
    expect(await press(row("room")), "included in the server").toEqual(["true", "true"]);
    await press(yes);
    expect(worker.sent.at(-1)).toEqual({ type: "confirm", block: "server" });
    await press(row("server"));
    expect(await press(row("room"))).toEqual(["false", "false"]);
    await press(yes);
    expect(worker.sent.at(-1)).toEqual({ type: "confirm", block: null });
    await press(row("server"));
    await say({ dialog: { ...dialog, title: "Remove Samwise?" }, form: NO_FORM });
    expect(shown("mc-admin-dialog"), "a newer view of the same question keeps its dialog").toBe(element);
    expect([row("room").getAttribute("aria-checked"), row("server").getAttribute("aria-checked")]).toEqual([
      "true",
      "true",
    ]);
    inside
      .querySelector("mc-dialog")!
      .dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, composed: true }));
    expect(worker.sent.at(-1)).toEqual({ type: "ask", question: null });
    await say({ dialog: null, form: NO_FORM });
    expect(shown("mc-admin-dialog")).toBeNull();
  });

  it("passes on a sign-out", async () => {
    const { say, shown, worker } = await app("/more");
    await say(OPEN);
    shown("mc-admin-account")!.dispatchEvent(new CustomEvent("mc-admin-sign-out", { bubbles: true, composed: true }));
    expect(worker.sent.at(-1)).toEqual({ type: "sign-out" });
  });

  it("lets any admin change their own password from More", async () => {
    const { say, shown, worker } = await app("/more");
    await say(OPEN);
    const account = shown("mc-admin-account[password]") as HTMLElementTagNameMap["mc-admin-account"];
    await account.updateComplete;
    const buttons = [...account.shadowRoot!.querySelectorAll("mc-button")];
    expect(buttons.map((button) => button.label)).toEqual([text.admins.changePassword, text.signOut]);
    buttons[0]!.dispatchEvent(new CustomEvent("mc-press", { bubbles: true, composed: true }));
    expect(worker.sent.at(-1)).toEqual({ type: "ask", question: { kind: "own-password" } });
  });

  it("says so when the worker never starts", async () => {
    const { shown, drawn, worker } = await app();
    worker.onerror!(new Event("error"));
    await drawn();
    expect(shown("mc-admin-gate")).toMatchObject({ intro: text.noWorker });
  });
});
