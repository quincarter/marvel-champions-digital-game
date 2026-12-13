// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-account-page.js";
import type { McAccountPage } from "../McAccountPage.js";
import type { AccountEventDetail } from "../../../../components/account/shared/account-events.types.js";
import { buildAccountPage } from "../../../../scenes/account/page-model.js";
import { AccountState } from "../../../../shared/stores/account.store.js";
import type { AccountStatus } from "../../../../shared/stores/account.store.types.js";

afterEach(() => document.body.replaceChildren());

async function mount(status: AccountStatus, edit: (state: AccountState) => void = () => undefined, forApp = false) {
  const state = new AccountState();
  edit(state);
  const el = document.createElement("mc-account-page");
  el.model = buildAccountPage({ status, state, size: { width: 1024, height: 768 }, backGlyph: undefined, forApp });
  const seen: AccountEventDetail[] = [];
  el.addEventListener("mc-account", (event) => seen.push(event.detail));
  document.body.append(el);
  await el.updateComplete;
  return { el, seen };
}

const deep = (root: ParentNode, stop: string): HTMLElement | null => {
  const here = root.querySelector<HTMLElement>(`[data-stop="${stop}"]`);
  if (here) return here;
  for (const host of root.querySelectorAll<HTMLElement>("*")) {
    const found = host.shadowRoot ? deep(host.shadowRoot, stop) : null;
    if (found) return found;
  }
  return null;
};

/** Presses an `mc-button` the way its own tap does, through the event the page listens for. */
const press = (el: McAccountPage, stop: string): void => {
  const target = deep(el.shadowRoot!, stop);
  if (!target) throw new Error(`no stop ${stop}`);
  target.dispatchEvent(new CustomEvent("mc-press", { bubbles: true, composed: true }));
};

/** The words on the page, through the sections' shadow roots. */
const wordsOf = (root: ParentNode): string =>
  [...root.querySelectorAll<HTMLElement>("*")]
    .map((node) => (node.shadowRoot ? wordsOf(node.shadowRoot) : ""))
    .join(" ") + (root.textContent ?? "");
const text = (el: McAccountPage): string => wordsOf(el.shadowRoot!);

describe("mc-account-page", () => {
  it("draws nothing without a model", async () => {
    const el = document.createElement("mc-account-page");
    document.body.append(el);
    await el.updateComplete;
    expect(el.shadowRoot!.childElementCount).toBe(0);
  });

  it("says accounts are optional in every state", async () => {
    for (const kind of ["unavailable", "offline", "signed-out"] as const) {
      const { el } = await mount({ kind });
      expect(text(el)).toMatch(/optional/);
      expect(text(el)).toMatch(/recovery code keeps working/);
      document.body.replaceChildren();
    }
  });

  it("explains unavailable and offline with no sign-in buttons", async () => {
    const off = await mount({ kind: "unavailable" });
    expect(text(off.el)).toMatch(/aren't offered/);
    expect(deep(off.el.shadowRoot!, "google")).toBeNull();
    document.body.replaceChildren();
    const net = await mount({ kind: "offline" });
    expect(text(net.el)).toMatch(/need a connection/);
    expect(deep(net.el.shadowRoot!, "google")).toBeNull();
  });

  it("offers the three ways in when signed out, each saying what it is", async () => {
    const { el, seen } = await mount({ kind: "signed-out" });
    await new Promise((r) => setTimeout(r));
    expect(text(el)).not.toBe("");
    press(el, "google");
    press(el, "discord");
    press(el, "email");
    expect(seen).toEqual([
      { type: "sign-in", method: "google" },
      { type: "sign-in", method: "discord" },
      { type: "email-open" },
    ]);
  });

  it("shows the email field, then the code field", async () => {
    const address = await mount({ kind: "signed-out" }, (s) => (s.emailOpen = true));
    expect(deep(address.el.shadowRoot!, "email-field")).not.toBeNull();
    document.body.replaceChildren();
    const code = await mount({ kind: "signing-in", method: "email", emailSentTo: "a@b.co" });
    expect(deep(code.el.shadowRoot!, "code-field")).not.toBeNull();
    expect(text(code.el)).toMatch(/a@b\.co/);
  });

  it("shows a sign-in under way with Cancel", async () => {
    const { el, seen } = await mount({ kind: "signing-in", method: "discord" });
    expect(text(el)).toMatch(/Finish signing in with Discord/);
    press(el, "cancel");
    expect(seen).toEqual([{ type: "cancel" }]);
  });

  it("lists the devices with This device, rename and sign out", async () => {
    const { el, seen } = await mount({
      kind: "signed-in",
      accountId: "x",
      devices: [
        { id: "a", name: "Desk", platform: "windows", createdAt: 1, lastSeen: 2, current: true },
        { id: "b", name: "Phone", platform: "android", createdAt: 1, lastSeen: 3, current: false },
      ],
    });
    const t = text(el);
    expect(t).toMatch(/Desk/);
    expect(t).toMatch(/This device/);
    expect(t).toMatch(/Phone/);
    expect(deep(el.shadowRoot!, "device:a:sign-out")).toBeNull();
    press(el, "device:b:rename");
    press(el, "device:b:sign-out");
    press(el, "sign-out-others");
    press(el, "sign-out-this");
    expect(seen).toEqual([
      { type: "rename-start", id: "b" },
      { type: "device-sign-out", id: "b" },
      { type: "sign-out-others" },
      { type: "sign-out-this" },
    ]);
  });

  it("puts Delete my account at the bottom, asks what goes, and answers the question", async () => {
    const devices = [{ id: "a", name: "Desk", platform: "windows", createdAt: 1, lastSeen: 2, current: true }] as const;
    const first = await mount({ kind: "signed-in", accountId: "x", devices });
    press(first.el, "delete-account");
    expect(first.seen).toEqual([{ type: "delete-account" }]);
    expect(deep(first.el.shadowRoot!, "cancel")).toBeNull();
    document.body.replaceChildren();
    const { el, seen } = await mount({ kind: "signed-in", accountId: "x", devices }, (st) => (st.confirmDelete = true));
    expect(text(el)).toMatch(/Delete your account\?/);
    expect(text(el)).toMatch(/cannot be undone/);
    const prompt = el.shadowRoot!.querySelector("mc-confirm-prompt")!;
    prompt.dispatchEvent(new CustomEvent("mc-activate", { detail: { key: "ok" }, bubbles: true, composed: true }));
    prompt.dispatchEvent(new CustomEvent("mc-activate", { detail: { key: "cancel" }, bubbles: true, composed: true }));
    expect(seen).toEqual([
      { type: "confirm", answer: "ok" },
      { type: "confirm", answer: "cancel" },
    ]);
  });

  it("disables Delete my account while an action is out", async () => {
    const devices = [{ id: "a", name: "Desk", platform: "windows", createdAt: 1, lastSeen: 2, current: true }] as const;
    const { el, seen } = await mount({ kind: "signed-in", accountId: "x", devices }, (st) => (st.busy = true));
    press(el, "delete-account");
    expect(seen).toEqual([]);
  });

  it("offers Finish deleting for a deletion that did not finish, and disables it while busy", async () => {
    const { el, seen } = await mount({ kind: "deleting", accountId: "x" });
    expect(text(el)).toMatch(/started but did not finish/);
    expect(deep(el.shadowRoot!, "delete-account")).toBeNull();
    press(el, "delete-finish");
    expect(seen).toEqual([{ type: "delete-finish" }]);
    document.body.replaceChildren();
    const busy = await mount({ kind: "deleting", accountId: "x" }, (st) => (st.busy = true));
    expect(deep(busy.el.shadowRoot!, "delete-finish")).toHaveProperty("disabled", true);
  });

  it("draws the delete question in the destructive ink tone", async () => {
    const devices = [{ id: "a", name: "Desk", platform: "windows", createdAt: 1, lastSeen: 2, current: true }] as const;
    const { el } = await mount({ kind: "signed-in", accountId: "x", devices }, (st) => (st.confirmDelete = true));
    expect(el.shadowRoot!.querySelector("mc-confirm-prompt")!.getAttribute("tone")).toBe("ink");
  });

  it("tells a deleted account once, over the ways in", async () => {
    const { el } = await mount({ kind: "signed-out", deleted: true });
    expect(text(el)).toMatch(/Your account was deleted/);
    expect(deep(el.shadowRoot!, "google") ?? deep(el.shadowRoot!, "email")).not.toBeNull();
    document.body.replaceChildren();
    const plain = await mount({ kind: "signed-out" });
    expect(text(plain.el)).not.toMatch(/was deleted/);
  });

  it("goes Back from the bar", async () => {
    const { el, seen } = await mount({ kind: "unavailable" });
    el.shadowRoot!.querySelector("mc-top-bar")!.dispatchEvent(new CustomEvent("mc-press"));
    expect(seen).toEqual([{ type: "back" }]);
  });

  it("shows the recovery code after Show the code first", async () => {
    const { el, seen } = await mount({ kind: "recovery-link" });
    press(el, "recovery-show");
    expect(seen).toEqual([{ type: "recovery-show" }]);
    const shown = await mount({ kind: "recovery-link" }, (state) => (state.recoveryCode = "ABCDEFGHJKMNPQRSTUVWXYZ23"));
    expect(text(shown.el)).toMatch(/ABCDE-FGHJK-MNPQR-STUVW-XYZ23/);
    expect(deep(shown.el.shadowRoot!, "recovery-show")).toBeNull();
  });

  it("leaves Google and Discord out in an installed app, with the one browser button", async () => {
    const state = new AccountState();
    const el = document.createElement("mc-account-page");
    el.model = buildAccountPage({
      status: { kind: "signed-out" },
      state,
      size: { width: 1024, height: 768 },
      backGlyph: undefined,
      inApp: true,
    });
    document.body.append(el);
    await el.updateComplete;
    expect(deep(el.shadowRoot!, "google")).toBeNull();
    expect(deep(el.shadowRoot!, "discord")).toBeNull();
    expect(deep(el.shadowRoot!, "email")).toBeNull();
    expect(deep(el.shadowRoot!, "app-browser")).not.toBeNull();
    expect(deep(el.shadowRoot!, "profile:stats")).not.toBeNull();
    press(el, "app-browser");
    expect(text(el)).toMatch(/Sign in on the game's website with Google, Discord or email/);
  });

  it("frames the website opened for an app, and hides the profile links there and with the code", async () => {
    const opened = await mount({ kind: "signed-out" }, undefined, true);
    expect(text(opened.el)).toMatch(/Sign in to your game app/);
    expect(text(opened.el)).toMatch(/Continue only if you just pressed Sign in inside your own game\./);
    expect(deep(opened.el.shadowRoot!, "google")).not.toBeNull();
    expect(deep(opened.el.shadowRoot!, "profile:stats")).toBeNull();
    const midway = await mount({ kind: "signing-in", method: "google" }, undefined, true);
    expect(text(midway.el)).toMatch(/Continue only if/);
    expect(deep(midway.el.shadowRoot!, "profile:stats")).toBeNull();
    // The SDK could not load: Try again is the way on, still for the app.
    const offline = await mount({ kind: "offline" }, undefined, true);
    expect(deep(offline.el.shadowRoot!, "profile:stats")).toBeNull();
    press(offline.el, "retry");
    expect(offline.seen).toEqual([{ type: "retry" }]);
    const done = await mount(
      { kind: "app-code", code: "abcdefgh", link: "marvelchampions://account/abcdefgh" },
      undefined,
      true,
    );
    expect(text(done.el)).toMatch(/You're signed in/);
    expect(text(done.el)).toMatch(/ABCD-EFGH/);
    expect(text(done.el)).toMatch(/works once, for 10 minutes/);
    expect(deep(done.el.shadowRoot!, "profile:stats")).toBeNull();
    press(done.el, "app-return");
    expect(done.seen).toEqual([{ type: "app-return" }]);
    const plain = await mount({ kind: "signed-out" });
    expect(text(plain.el)).not.toMatch(/Continue only if/);
    expect(deep(plain.el.shadowRoot!, "profile:stats")).not.toBeNull();
  });

  it("words the app code and browser failures", async () => {
    const refused = await mount({ kind: "error", message: "x", code: "app-code-refused" });
    expect(text(refused.el)).toMatch(/That code didn't work or is too old/);
    const blocked = await mount({ kind: "error", message: "x", code: "browser-blocked" });
    expect(text(blocked.el)).toMatch(/browser couldn't be opened/);
  });

  it("draws the waiting-for-code step with its field and buttons", async () => {
    const { el, seen } = await mount({ kind: "app-waiting" }, (state) => (state.appCode = "ABCD"));
    expect(text(el)).toMatch(/Finish the sign-in in your browser/);
    press(el, "app-code-submit");
    press(el, "app-again");
    press(el, "cancel");
    expect(seen).toEqual([{ type: "app-code-submit" }, { type: "app-browser" }, { type: "cancel" }]);
  });

  it("answers the recovery-code question with two buttons", async () => {
    const { el, seen } = await mount({ kind: "recovery-link" });
    press(el, "recovery-use");
    press(el, "recovery-keep");
    expect(seen).toEqual([
      { type: "recovery", replace: true },
      { type: "recovery", replace: false },
    ]);
  });

  it("retries from the error notice", async () => {
    const { el, seen } = await mount({ kind: "error", message: "boom" });
    expect(text(el)).toMatch(/Something went wrong/);
    press(el, "retry");
    expect(seen).toEqual([{ type: "retry" }]);
  });

  it("asks Sign out of this device? and relays the answer", async () => {
    const { el, seen } = await mount(
      { kind: "signed-in", accountId: "x", devices: [] },
      (s) => (s.confirmSignOut = true),
    );
    const prompt = el.shadowRoot!.querySelector("mc-confirm-prompt")!;
    expect(prompt.heading).toBe("Sign out of this device?");
    prompt.dispatchEvent(new CustomEvent("mc-activate", { detail: { key: "ok" }, bubbles: true, composed: true }));
    prompt.dispatchEvent(new CustomEvent("mc-dialog-dismiss", { bubbles: true, composed: true }));
    expect(seen).toEqual([
      { type: "confirm", answer: "ok" },
      { type: "confirm", answer: "cancel" },
    ]);
  });

  it("shows Your profile with its five links in every state, accounts offered or not", async () => {
    for (const kind of ["unavailable", "offline", "signed-out"] as const) {
      const { el } = await mount({ kind });
      expect(text(el)).toMatch(/Your profile/);
      for (const target of ["cloud-sync", "save-data", "stats", "trophies", "past-games"])
        expect(deep(el.shadowRoot!, `profile:${target}`), `${kind} ${target}`).not.toBeNull();
    }
    const { el } = await mount({ kind: "unavailable" });
    expect(deep(el.shadowRoot!, "sign-in-google")).toBeNull();
    expect(text(el)).toMatch(/aren't offered/);
  });

  it("relays a profile link press as profile-link with its target", async () => {
    const { el, seen } = await mount({ kind: "signed-out" });
    press(el, "profile:stats");
    press(el, "profile:past-games");
    expect(seen).toEqual([
      { type: "profile-link", target: "stats" },
      { type: "profile-link", target: "past-games" },
    ]);
  });

  it("puts Your profile above Delete my account when signed in", async () => {
    const { el } = await mount({ kind: "signed-in", accountId: "x", devices: [] });
    const devices = el.shadowRoot!.querySelector("mc-account-devices")!;
    expect(devices.querySelector("mc-account-profile-links")).not.toBeNull();
    const slot = devices.shadowRoot!.querySelector("slot")!;
    const danger = devices.shadowRoot!.querySelector(".danger-zone")!;
    expect(slot.compareDocumentPosition(danger) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});
