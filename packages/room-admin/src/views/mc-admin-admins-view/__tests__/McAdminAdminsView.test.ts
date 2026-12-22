/** The admins page and its dialogs as the app draws them, from the worker's own view models. */
import type { AdminUser } from "../../../api/admin-api.types.js";
import type { AdminCommand, AdminSnapshot } from "../../../protocol/admin-protocol.js";
import { type AdminWorkerLike, text } from "../../../store/admin.store.js";
import { adminDialog, adminsView } from "../../../worker/views/admins-views.js";
import { formatOf } from "../../../worker/format.js";
import "../../../elements.js";

class FakeWorker implements AdminWorkerLike {
  static last: FakeWorker;
  readonly sent: AdminCommand[] = [];
  onmessage: AdminWorkerLike["onmessage"] = null;
  onerror: AdminWorkerLike["onerror"] = null;
  constructor() {
    FakeWorker.last = this;
  }
  postMessage(message: AdminCommand): void {
    this.sent.push(message);
  }
  terminate(): void {}
}

const format = formatOf("en", text);
const user = (name: string, role: AdminUser["role"] = "moderator"): AdminUser => ({
  name,
  role,
  disabled: false,
  mustChange: false,
  createdAt: 0,
});
const USERS = [user("admin", "owner"), user("mara")];
const view = adminsView(USERS, [], "admin", format, 0);

async function app(owner = true, path = "/admins") {
  vi.stubGlobal("Worker", FakeWorker);
  history.replaceState(null, "", path);
  const element = document.createElement("mc-admin-app");
  document.body.append(element);
  onTestFinished(() => {
    element.remove();
    vi.unstubAllGlobals();
  });
  const worker = FakeWorker.last;
  const say = async (patch: Partial<AdminSnapshot>) => {
    worker.onmessage!({ data: { type: "update", patch } });
    await new Promise((done) => setTimeout(done));
    await element.updateComplete;
  };
  await say({
    gate: "open",
    serverName: "Game night",
    user: { name: "admin", role: owner ? "Owner" : "Moderator", owner, toSetUp: false },
    view,
  });
  const shown = <K extends keyof HTMLElementTagNameMap>(tag: K) => element.renderRoot.querySelector(tag);
  const shell = shown("mc-admin-shell")!;
  await shell.updateComplete;
  const navs = () => [...shell.shadowRoot!.querySelectorAll("mc-admin-nav")];
  return { element, say, worker, shown, navs };
}

const press = (element: Element) =>
  element.dispatchEvent(new CustomEvent("mc-press", { bubbles: true, composed: true }));

describe("the admins page", () => {
  it("keeps Admins off a phone's foot, under More, which leads to it", async () => {
    const { navs, shown, say } = await app();
    const [side, bar] = navs();
    expect(side!.items.map(({ key }) => key)).toContain("admins");
    expect(side!.current).toBe("admins");
    expect(bar!.items.map(({ key }) => key)).not.toContain("admins");
    expect(bar!.current).toBe("more");
    history.pushState(null, "", "/more");
    window.dispatchEvent(new PopStateEvent("popstate"));
    await say({});
    expect(shown("mc-admin-page")!.querySelector('a[href="/admins"]')!.textContent).toBe("Admins");
  });

  it("is not there for a moderator", async () => {
    const { navs, shown } = await app(false);
    expect(navs()[0]!.items.map(({ key }) => key)).not.toContain("admins");
    expect(shown("mc-admin-admins-view")).toBeNull();
    expect(shown("mc-admin-page")!.heading).toBe("Nothing here");
  });

  it("asks the worker for what each button says", async () => {
    const { shown, worker } = await app();
    const page = shown("mc-admin-admins-view")!;
    await page.updateComplete;
    const act = (row: string, action: string) =>
      page
        .shadowRoot!.querySelector("mc-data-table")!
        .dispatchEvent(new CustomEvent("mc-row-action", { detail: { row, action }, bubbles: true, composed: true }));
    press(page.shadowRoot!.querySelector("mc-button.add")!);
    act("admin", "password");
    act("mara", "reset");
    act("mara", "turn-off");
    act("mara", "turn-on");
    act("mara", "make-owner");
    act("mara", "remove");
    expect(worker.sent.slice(1)).toEqual([
      { type: "ask", question: { kind: "add-user" } },
      { type: "ask", question: { kind: "own-password" } },
      { type: "ask", question: { kind: "reset-user", name: "mara" } },
      { type: "ask", question: { kind: "turn-off-user", name: "mara" } },
      { type: "change-user", name: "mara", change: { disabled: false } },
      { type: "change-user", name: "mara", change: { role: "owner" } },
      { type: "ask", question: { kind: "remove-user", name: "mara" } },
    ]);
    const roles = page.shadowRoot!.querySelector("mc-admin-roles")!;
    await roles.updateComplete;
    expect(roles.shadowRoot!.querySelectorAll("tbody tr")).toHaveLength(6);
  });

  it("adds with the dialog's form, then shows the password on a dialog only its button puts away", async () => {
    const { shown, say, worker } = await app();
    await say({ dialog: adminDialog({ kind: "add-user" }, USERS, format) });
    const asking = shown("mc-admin-dialog")!;
    await asking.updateComplete;
    const form = asking.shadowRoot!.querySelector("mc-admin-form")!;
    expect(form.button).toBe("Add admin");
    form.dispatchEvent(
      new CustomEvent("mc-admin-submit", {
        detail: { values: { userName: "jonas", userRole: "moderator" } },
        bubbles: true,
        composed: true,
      }),
    );
    expect(worker.sent.at(-1)).toEqual({
      type: "confirm",
      block: null,
      values: { userName: "jonas", userRole: "moderator" },
    });

    const secret = adminDialog({ kind: "secret", name: "jonas", password: "ONE-TIME-1", added: true }, USERS, format);
    await say({ dialog: secret });
    const telling = shown("mc-admin-dialog")!;
    expect(telling).not.toBe(asking);
    await telling.updateComplete;
    const root = telling.shadowRoot!;
    expect(root.querySelector("mc-admin-copy-text")!.text).toBe("ONE-TIME-1");
    const box = root.querySelector("mc-dialog")!;
    expect(box.locked).toBe(true);
    const sent = worker.sent.length;
    box.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(worker.sent).toHaveLength(sent);
    const buttons = [...root.querySelectorAll("mc-button")];
    expect(buttons.map(({ label }) => label)).toEqual(["Done"]);
    press(buttons[0]!);
    expect(worker.sent.at(-1)).toEqual({ type: "ask", question: null });
  });
});
