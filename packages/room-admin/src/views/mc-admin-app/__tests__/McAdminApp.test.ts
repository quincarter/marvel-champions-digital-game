import type { AdminCommand, AdminSnapshot } from "../../../protocol/admin-protocol.js";
import { type AdminWorkerLike, text } from "../../../store/admin.store.js";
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
  user: { name: "admin", role: "Owner" },
  offline: false,
  view: null,
};
const rooms = {
  page: "rooms",
  title: "Rooms",
  subtitle: "1 open now.",
  rooms: { caption: "Rooms", empty: "", columns: [], rows: [] },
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

  it("passes on a sign-out", async () => {
    const { say, shown, worker } = await app("/more");
    await say(OPEN);
    shown("mc-admin-account")!.dispatchEvent(new CustomEvent("mc-admin-sign-out", { bubbles: true, composed: true }));
    expect(worker.sent.at(-1)).toEqual({ type: "sign-out" });
  });

  it("says so when the worker never starts", async () => {
    const { shown, drawn, worker } = await app();
    worker.onerror!(new Event("error"));
    await drawn();
    expect(shown("mc-admin-gate")).toMatchObject({ intro: text.noWorker });
  });
});
