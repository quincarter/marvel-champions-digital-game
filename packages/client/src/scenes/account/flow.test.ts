import { afterEach, describe, expect, it, vi } from "vitest";

const returned = vi.hoisted(() => vi.fn());
const backup = vi.hoisted(() => ({ exportSaveData: vi.fn(), deliverSaveFile: vi.fn() }));
vi.mock("../../save-data/save-data.js", () => ({ exportSaveData: backup.exportSaveData }));
vi.mock("../../save-data/file-transfer.js", () => ({ deliverSaveFile: backup.deliverSaveFile }));
vi.mock("../../platform/app-links.js", () => ({ returnToApp: returned }));
import type { ControlGlyphs } from "../../dom/control-glyphs.js";
import type { ScreenHost } from "../../services/screen-host.js";
import { AccountStore, setAccountController } from "../../shared/stores/account.store.js";
import { state } from "../../shared/stores/signals.js";
import type { AccountController, AccountStatus } from "../../shared/stores/account.store.types.js";
import { SCENES } from "../keys.js";
import { AccountFlow } from "./flow.js";

const glyphs = { glyph: () => undefined } as unknown as ControlGlyphs;
const size = { width: 1024, height: 768 };
const DEVICES = [
  { id: "a", name: "Desk", platform: "windows", createdAt: 1, lastSeen: 2, current: true },
  { id: "b", name: "Phone", platform: "android", createdAt: 1, lastSeen: 3, current: false },
] as const;

function fake(initial: AccountStatus, inApp = false) {
  const status = state<AccountStatus>(initial);
  const calls: string[] = [];
  // The service's own busy flag: it outlives a page, so a test sets it from outside any flow.
  const busy = state(false);
  const forApp = state(false);
  const log =
    (name: string) =>
    async (...args: unknown[]) => {
      calls.push([name, ...args].join(":"));
    };
  const controller: AccountController = {
    status: () => status.get(),
    busy: () => busy.get(),
    open: log("open"),
    signInWith: log("signInWith"),
    emailStart: log("emailStart"),
    emailVerify: log("emailVerify"),
    resolveRecoveryLink: log("resolveRecoveryLink"),
    resolveExistingSaves: log("resolveExistingSaves"),
    cancelSignIn: () => void calls.push("cancelSignIn"),
    inApp: () => inApp,
    signInInBrowser: log("signInInBrowser"),
    redeemAppCode: log("redeemAppCode"),
    forApp: () => forApp.get(),
    leavePage: () => void calls.push("leavePage"),
    recoveryCode: () => "ABCDEFGHJKMNPQRSTUVWXYZ23",
    signOut: log("signOut"),
    renameDevice: log("renameDevice"),
    signOutDevice: log("signOutDevice"),
    signOutOthers: log("signOutOthers"),
    refreshDevices: log("refreshDevices"),
    deleteAccount: log("deleteAccount"),
  };
  return { controller, calls, status, busy, forApp };
}

function setup(initial: AccountStatus, from?: string, inApp = false) {
  const f = fake(initial, inApp);
  setAccountController(f.controller);
  const leave = vi.fn();
  const host = { leave } as unknown as ScreenHost;
  const store = new AccountStore();
  const flow = new AccountFlow({ host, store, ...(from ? { from } : {}) });
  return { ...f, flow, store, leave };
}

afterEach(() => setAccountController(null));

describe("AccountFlow", () => {
  it("draws unavailable with no controller", () => {
    setAccountController(null);
    const flow = new AccountFlow({ host: {} as ScreenHost, store: new AccountStore() });
    const model = flow.build(size, glyphs);
    expect(model.notice?.text).toMatch(/aren't offered/);
    expect(model.signIn).toBeNull();
    expect(model.optional).toMatch(/optional/);
  });

  it("calls the controller for each way in", async () => {
    const t = setup({ kind: "signed-out" });
    t.flow.heard({ type: "sign-in", method: "google" });
    await Promise.resolve();
    expect(t.calls).toEqual(["signInWith:google"]);
    t.flow.heard({ type: "email-open" });
    t.flow.heard({ type: "email-input", value: " a@b.co " });
    expect(t.flow.build(size, glyphs).signIn?.step).toBe("email-address");
    await vi.waitFor(() => expect(t.store.st.busy).toBe(false));
    t.flow.heard({ type: "email-send" });
    await vi.waitFor(() => expect(t.calls).toContain("emailStart:a@b.co"));
    await vi.waitFor(() => expect(t.store.st.busy).toBe(false));
    t.status.set({ kind: "signing-in", method: "email", emailSentTo: "a@b.co" });
    expect(t.flow.build(size, glyphs).signIn?.step).toBe("email-code");
    t.flow.heard({ type: "code-input", value: "123456" });
    t.flow.heard({ type: "code-verify" });
    await vi.waitFor(() => expect(t.calls).toContain("emailVerify:123456"));
  });

  it("cancels a sign-in under way", () => {
    const t = setup({ kind: "signing-in", method: "google" });
    expect(t.flow.build(size, glyphs).signIn?.step).toBe("waiting");
    t.flow.heard({ type: "cancel" });
    expect(t.calls).toEqual(["cancelSignIn"]);
  });

  it("renames, signs a device out and signs the others out", async () => {
    const t = setup({ kind: "signed-in", accountId: "x", devices: DEVICES });
    t.flow.heard({ type: "rename-start", id: "b" });
    t.flow.heard({ type: "rename-input", value: "Tablet" });
    const row = t.flow.build(size, glyphs).devices?.rows[1];
    expect(row?.renaming?.value).toBe("Tablet");
    t.flow.heard({ type: "rename-save" });
    await vi.waitFor(() => expect(t.store.st.renaming).toBeNull());
    t.flow.heard({ type: "device-sign-out", id: "b" });
    await vi.waitFor(() => expect(t.store.st.busy).toBe(false));
    t.flow.heard({ type: "sign-out-others" });
    await vi.waitFor(() => expect(t.store.st.busy).toBe(false));
    expect(t.calls).toEqual(["renameDevice:b:Tablet", "signOutDevice:b", "signOutOthers"]);
    const devices = t.flow.build(size, glyphs).devices!;
    expect(devices.rows[0]).toMatchObject({ current: true, signOut: "" });
    expect(devices.rows[0]!.meta).toMatch(/Windows/);
  });

  it("keeps the typed device name when a rename fails, and drops it when it works", async () => {
    const t = setup({ kind: "signed-in", accountId: "x", devices: DEVICES });
    t.controller.renameDevice = async () => {
      t.status.set({ kind: "error", message: "x", code: "request-limit" });
    };
    t.flow.heard({ type: "rename-start", id: "b" });
    t.flow.heard({ type: "rename-input", value: "Tablet" });
    t.flow.heard({ type: "rename-save" });
    await vi.waitFor(() => expect(t.store.st.busy).toBe(false));
    t.flow.build(size, glyphs);
    expect(t.store.st.renaming).toEqual({ id: "b", name: "Tablet" });
    t.status.set({ kind: "signed-in", accountId: "x", devices: DEVICES });
    expect(t.flow.build(size, glyphs).devices?.rows[1]?.renaming?.value).toBe("Tablet");
    t.controller.renameDevice = async () => undefined;
    t.flow.heard({ type: "rename-save" });
    await vi.waitFor(() => expect(t.store.st.renaming).toBeNull());
  });

  it("asks before signing this device out, and always keeps its saves", async () => {
    const t = setup({ kind: "signed-in", accountId: "x", devices: DEVICES });
    t.flow.heard({ type: "sign-out-this" });
    expect(t.calls).toEqual([]);
    expect(t.flow.build(size, glyphs).confirm?.heading).toBe("Sign out of this device?");
    t.flow.heard({ type: "confirm", answer: "cancel" });
    expect(t.calls).toEqual([]);
    t.flow.heard({ type: "sign-out-this" });
    t.flow.heard({ type: "confirm", answer: "ok" });
    await vi.waitFor(() => expect(t.calls).toEqual(["signOut:true"]));
  });

  it("asks before deleting the account, and Cancel deletes nothing", async () => {
    const t = setup({ kind: "signed-in", accountId: "x", devices: DEVICES });
    t.flow.heard({ type: "delete-account" });
    expect(t.flow.confirming).toBe(true);
    const model = t.flow.build(size, glyphs);
    expect(model.confirm?.heading).toBe("Delete your account?");
    expect(model.confirm?.buttons.map((b) => b.key)).toEqual(["cancel", "ok"]);
    t.flow.heard({ type: "confirm", answer: "cancel" });
    expect(t.flow.confirming).toBe(false);
    expect(t.calls).toEqual([]);
    t.flow.heard({ type: "delete-account" });
    t.flow.cancel();
    expect(t.flow.confirming).toBe(false);
    expect(t.leave).not.toHaveBeenCalled();
    t.flow.heard({ type: "delete-account" });
    t.flow.heard({ type: "confirm", answer: "ok" });
    await vi.waitFor(() => expect(t.calls).toEqual(["deleteAccount"]));
  });

  it("Finish deleting asks the controller again without a second question", async () => {
    const t = setup({ kind: "deleting", accountId: "x" });
    expect(t.flow.build(size, glyphs).notice?.finish).toEqual({ label: "Finish deleting", busy: false });
    t.flow.heard({ type: "delete-finish" });
    await vi.waitFor(() => expect(t.calls).toEqual(["deleteAccount"]));
  });

  it("is busy while the account is being deleted", async () => {
    const t = setup({ kind: "signed-in", accountId: "x", devices: DEVICES });
    let finish: () => void = () => undefined;
    t.controller.deleteAccount = () => new Promise<void>((resolve) => (finish = resolve));
    t.flow.heard({ type: "delete-account" });
    t.flow.heard({ type: "confirm", answer: "ok" });
    expect(t.flow.build(size, glyphs).devices?.busy).toBe(true);
    finish();
    await vi.waitFor(() => expect(t.store.st.busy).toBe(false));
  });

  it("stays busy for a page opened again while the service's operation runs, and ignores actions and links", async () => {
    const t = setup({ kind: "signed-in", accountId: "x", devices: DEVICES });
    let finish: () => void = () => undefined;
    t.controller.deleteAccount = () => {
      t.busy.set(true);
      return new Promise<void>((resolve) => (finish = () => (t.busy.set(false), resolve())));
    };
    t.flow.heard({ type: "delete-account" });
    t.flow.heard({ type: "confirm", answer: "ok" });
    // Back, then Account again: a new store and flow over the same controller.
    const calls: string[] = [];
    const host = { isActive: () => false, launch: () => calls.push("launch"), leave: () => calls.push("leave") };
    const again = new AccountFlow({ host: host as unknown as ScreenHost, store: new AccountStore() });
    expect(again.build(size, glyphs).profile?.busy).toBe(true);
    expect(again.build(size, glyphs).devices?.busy).toBe(true);
    again.heard({ type: "profile-link", target: "cloud-sync" });
    again.heard({ type: "profile-link", target: "stats" });
    again.heard({ type: "sign-out-others" });
    expect(calls).toEqual([]);
    expect(t.calls).not.toContain("signOutOthers");
    finish();
    expect(again.build(size, glyphs).profile?.busy).toBe(false);
    again.heard({ type: "profile-link", target: "cloud-sync" });
    expect(calls).toEqual(["launch"]);
    await vi.waitFor(() => expect(t.store.st.busy).toBe(false));
  });

  it("starts nothing that leaves for a provider while a sign-out is in flight, and still cancels", async () => {
    const t = setup({ kind: "signed-in", accountId: "x", devices: DEVICES });
    const confirmWith = vi.fn(async () => undefined);
    const confirmEmail = vi.fn(async () => undefined);
    const cancelAddMethod = vi.fn(async () => undefined);
    let finish = (): void => undefined;
    Object.assign(t.controller, {
      signOut: () => new Promise<void>((resolve) => (finish = resolve)),
      confirmWith,
      confirmEmail,
      cancelAddMethod,
      signInMethods: () => ({ list: { kind: "loading" }, add: { kind: "confirm", adding: "email" } }),
    });
    const press = (): void => {
      t.flow.heard({ type: "method-confirm-with", provider: "google" });
      t.flow.heard({ type: "method-input", value: "a@b.co" });
      t.flow.heard({ type: "method-submit" });
    };
    t.flow.heard({ type: "sign-out-this" });
    t.flow.heard({ type: "confirm", answer: "ok" });
    press();
    t.flow.heard({ type: "method-cancel" });
    expect(confirmWith).not.toHaveBeenCalled();
    expect(confirmEmail).not.toHaveBeenCalled();
    expect(cancelAddMethod).toHaveBeenCalledTimes(1);
    finish();
    await vi.waitFor(() => expect(t.store.st.busy).toBe(false));
    // Another action running (the page still loading) stops nothing.
    t.busy.set(true);
    press();
    expect(confirmWith).toHaveBeenCalledWith("google");
    expect(confirmEmail).toHaveBeenCalledWith("a@b.co");
  });

  it("answers the recovery-code question", async () => {
    const t = setup({ kind: "recovery-link" });
    const notice = t.flow.build(size, glyphs).notice;
    expect(notice?.choices).toEqual({
      use: "Use my account",
      keep: "Keep the recovery code",
      show: "Show the code first",
    });
    expect(notice?.code).toBeNull();
    t.flow.heard({ type: "recovery", replace: true });
    await vi.waitFor(() => expect(t.calls).toEqual(["resolveRecoveryLink:true"]));
  });

  it("shows the recovery code before the player decides, and drops it when the question goes", () => {
    const t = setup({ kind: "recovery-link" });
    t.flow.heard({ type: "recovery-show" });
    const notice = t.flow.build(size, glyphs).notice;
    expect(notice?.code).toBe("Your recovery code: ABCDE-FGHJK-MNPQR-STUVW-XYZ23");
    expect(notice?.choices?.show).toBeNull();
    expect(t.calls).toEqual([]);
    t.status.set({ kind: "signed-out" });
    t.flow.build(size, glyphs);
    expect(t.store.st.recoveryCode).toBeNull();
  });

  it("offers Google and Discord on the web, and one browser button in an installed app", () => {
    expect(setup({ kind: "signed-out" }).flow.build(size, glyphs).signIn?.step).toBe("choose");
    expect(setup({ kind: "signed-out" }, undefined, true).flow.build(size, glyphs).signIn?.step).toBe("app-browser");
  });

  it("opens the browser sign-in, from the button and from Open the page again", async () => {
    const t = setup({ kind: "signed-out" }, undefined, true);
    t.flow.heard({ type: "app-browser" });
    await vi.waitFor(() => expect(t.store.st.busy).toBe(false));
    t.status.set({ kind: "app-waiting" });
    t.flow.heard({ type: "app-browser" });
    await vi.waitFor(() => expect(t.store.st.busy).toBe(false));
    expect(t.calls).toEqual(["signInInBrowser", "signInInBrowser"]);
  });

  it("sends the typed app code trimmed, ignores an empty one, and clears it when the step is left", async () => {
    const t = setup({ kind: "app-waiting" }, undefined, true);
    t.flow.heard({ type: "app-code-submit" });
    t.flow.heard({ type: "app-code-input", value: " ABCD-EFGH " });
    expect(t.flow.build(size, glyphs).signIn?.app.codeValue).toBe(" ABCD-EFGH ");
    t.flow.heard({ type: "app-code-submit" });
    await vi.waitFor(() => expect(t.store.st.busy).toBe(false));
    expect(t.calls).toEqual(["redeemAppCode:ABCD-EFGH"]);
    t.status.set({ kind: "error", message: "x", code: "app-code-refused" });
    t.flow.build(size, glyphs);
    expect(t.store.st.appCode).toBe("");
  });

  it("cancels an app-waiting sign-in from the cancel event and from B, without leaving", () => {
    const t = setup({ kind: "app-waiting" }, undefined, true);
    t.store.st.appCode = "AB";
    t.flow.heard({ type: "cancel" });
    expect(t.calls).toEqual(["cancelSignIn"]);
    expect(t.store.st.appCode).toBe("");
    t.flow.cancel();
    expect(t.calls).toEqual(["cancelSignIn", "cancelSignIn"]);
    expect(t.leave).not.toHaveBeenCalled();
  });

  it("works again as soon as a sign-in is cancelled, whenever the cancelled request ends", async () => {
    const t = setup({ kind: "app-waiting" }, undefined, true);
    const ends: (() => void)[] = [];
    const hang = () => new Promise<void>((resolve) => ends.push(resolve));
    t.controller.redeemAppCode = hang;
    t.controller.signInInBrowser = hang;
    t.flow.heard({ type: "app-code-input", value: "ABCD-EFGH" });
    t.flow.heard({ type: "app-code-submit" });
    expect(t.store.st.busy).toBe(true);
    t.flow.heard({ type: "cancel" });
    expect(t.store.st.busy).toBe(false);
    t.flow.heard({ type: "app-browser" });
    expect(ends).toHaveLength(2);
    // The cancelled one ends late: the new one is still running.
    ends[0]!();
    await new Promise((resolve) => setTimeout(resolve));
    expect(t.store.st.busy).toBe(true);
    ends[1]!();
    await vi.waitFor(() => expect(t.store.st.busy).toBe(false));
  });

  it("returns to the game from the press, with the status's link, even while busy", () => {
    returned.mockClear();
    const t = setup({ kind: "app-code", code: "ABCDEFGH", link: "marvelchampions://account/ABCDEFGH" });
    t.busy.set(true);
    t.flow.heard({ type: "app-return" });
    expect(returned).toHaveBeenCalledExactlyOnceWith("marvelchampions://account/ABCDEFGH");
    returned.mockClear();
    setup({ kind: "signed-out" }).flow.heard({ type: "app-return" });
    expect(returned).not.toHaveBeenCalled();
  });

  it("keeps the app framing through the provider step and drops it after", () => {
    const t = setup({ kind: "signed-out" });
    t.forApp.set(true);
    expect(t.flow.build(size, glyphs).signIn?.forApp).not.toBeNull();
    expect(t.flow.build(size, glyphs).profile).toBeNull();
    t.status.set({ kind: "signing-in", method: "google" });
    expect(t.flow.build(size, glyphs).signIn?.forApp).not.toBeNull();
    t.status.set({ kind: "offline" });
    expect(t.flow.build(size, glyphs).profile).toBeNull();
    t.status.set({ kind: "signed-out" });
    t.forApp.set(false);
    expect(t.flow.build(size, glyphs).signIn?.forApp).toBeNull();
    expect(t.flow.build(size, glyphs).profile).not.toBeNull();
    t.status.set({ kind: "signing-in", method: "google" });
    expect(t.flow.build(size, glyphs).signIn?.forApp).toBeNull();
  });

  it("ends the app sign-in when Back leaves the page", () => {
    const t = setup({ kind: "app-code", code: "ABCDEFGH", link: "l" });
    t.flow.heard({ type: "back" });
    expect(t.calls).toEqual(["leavePage"]);
    expect(t.leave).toHaveBeenCalledOnce();
  });

  it("words the service's own failures in the page's language, with no raw English detail", () => {
    for (const [code, words] of [
      ["unreachable", /can't be reached/],
      ["service-off", /turned off/],
      ["sign-in-incomplete", /did not finish/],
      ["storage-blocked", /storage is blocked/],
      ["key-damaged", /could not use your account's key/],
      ["sync-busy", /busy in another tab/],
      ["no-tab-locks", /can't keep sync safe across tabs; update it/],
      ["sync-changed", /^Sync changed in another tab\. Try again\.$/],
    ] as const) {
      const notice = setup({ kind: "error", message: "raw english", code }).flow.build(size, glyphs).notice;
      expect(notice?.text, code).toMatch(words);
      expect(notice?.detail, code).toBeUndefined();
      expect(notice?.action, code).toBe("Try again");
    }
  });

  it("shows a generic error line with the raw message and retries by opening again", async () => {
    const t = setup({ kind: "error", message: "HTTP 500" });
    const notice = t.flow.build(size, glyphs).notice;
    expect(notice).toMatchObject({ text: "Something went wrong. Try again.", detail: "HTTP 500", action: "Try again" });
    t.flow.heard({ type: "retry" });
    await vi.waitFor(() => expect(t.calls).toEqual(["open"]));
  });

  it("words a rate limit itself: the daily sign-in limit and the hourly request limit, no raw detail", () => {
    const signIn = setup({ kind: "error", message: "x", code: "sign-in-limit" }).flow.build(size, glyphs).notice;
    expect(signIn).toMatchObject({
      tone: "error",
      text: "Too many sign-ins from this network today. Try again tomorrow. Your games and recovery-code sync keep working.",
      action: "Try again",
    });
    expect(signIn?.detail ?? null).toBeNull();
    const requests = setup({ kind: "error", message: "x", code: "request-limit" }).flow.build(size, glyphs).notice;
    expect(requests).toMatchObject({ text: "Too many requests. Try again later.", action: "Try again" });
  });

  it("says offline and unavailable in one line, with Back to where the player came from", () => {
    const t = setup({ kind: "offline" }, "Title");
    expect(t.flow.build(size, glyphs).notice?.text).toMatch(/need a connection/);
    t.flow.heard({ type: "back" });
    expect(t.leave).toHaveBeenCalledWith("Title", {});
  });

  describe("the profile hub's links", () => {
    function hub(from?: string, backData?: object) {
      setAccountController(null);
      const calls: [string, string, object | undefined][] = [];
      const host = {
        isActive: () => false,
        launch: (key: string, data?: object) => calls.push(["launch", key, data]),
        leave: (key: string, data?: object) => calls.push(["leave", key, data]),
      } as unknown as ScreenHost;
      const flow = new AccountFlow({
        host,
        store: new AccountStore(),
        ...(from ? { from } : {}),
        ...(backData ? { backData } : {}),
      });
      return { flow, calls };
    }

    it("lists the five links even with no controller (accounts unavailable)", () => {
      const { flow } = hub();
      const model = flow.build(size, glyphs);
      expect(model.signIn).toBeNull();
      expect(model.profile?.links.map((link) => link.target)).toEqual([
        "cloud-sync",
        "save-data",
        "stats",
        "trophies",
        "past-games",
      ]);
    });

    it("opens Cloud sync and Save data as overlays over the page", () => {
      const { flow, calls } = hub();
      flow.heard({ type: "profile-link", target: "cloud-sync" });
      flow.heard({ type: "profile-link", target: "save-data" });
      expect(calls).toEqual([
        ["launch", SCENES.syncData, {}],
        ["launch", SCENES.saveData, {}],
      ]);
    });

    it("opens stats and Past games with Back returning here, and here returning where Account was opened", () => {
      const { flow, calls } = hub(SCENES.title, { x: 1 });
      flow.heard({ type: "profile-link", target: "stats" });
      flow.heard({ type: "profile-link", target: "past-games" });
      const back = { from: SCENES.account, backData: { from: SCENES.title, backData: { x: 1 } } };
      expect(calls).toEqual([
        ["leave", SCENES.playerStats, back],
        ["leave", SCENES.pastGames, back],
      ]);
    });

    it("ignores the links while an account action runs, and draws them disabled", () => {
      setAccountController(null);
      const calls: string[] = [];
      const host = { isActive: () => false, launch: () => calls.push("launch"), leave: () => calls.push("leave") };
      const store = new AccountStore();
      store.st.busy = true; // this visit's own load, before the controller exists
      const flow = new AccountFlow({ host: host as unknown as ScreenHost, store });
      expect(flow.build(size, glyphs).profile?.busy).toBe(true);
      for (const target of ["cloud-sync", "save-data", "stats", "trophies", "past-games"] as const)
        flow.heard({ type: "profile-link", target });
      expect(calls).toEqual([]);
    });

    it("opens the Trophy Room", () => {
      const { flow, calls } = hub();
      flow.heard({ type: "profile-link", target: "trophies" });
      expect(calls).toEqual([["leave", SCENES.trophyRoom, {}]]);
    });
  });

  it("closes the question, then a rename, then the email step, before it leaves", () => {
    const t = setup({ kind: "signed-in", accountId: "x", devices: DEVICES }, "Title");
    t.store.st.confirmSignOut = true;
    t.flow.cancel();
    expect(t.store.st.confirmSignOut).toBe(false);
    expect(t.leave).not.toHaveBeenCalled();
    t.flow.cancel();
    expect(t.leave).toHaveBeenCalledOnce();
  });
});

describe("AccountFlow: this device already has saves", () => {
  const preview = {
    device: {
      games: 1,
      finishedGames: 0,
      gamesInProgress: 1,
      campaigns: 0,
      decks: 2,
      keptProgress: 0,
      other: 0,
    },
    spaceBytes: 2048,
  };
  const asked: AccountStatus = { kind: "existing-saves", preview };

  it("draws both sides, the choices, and no profile links", () => {
    const t = setup(asked);
    const model = t.flow.build(size, glyphs);
    expect(model.signIn).toBeNull();
    expect(model.profile).toBeNull();
    expect(model.existing).toMatchObject({
      heading: "This device already has saves",
      busy: false,
      device: "This device: 1 game (1 in progress), 2 decks.",
      account: "The account already holds saves (about 2 KB).",
      status: null,
    });
    expect(model.existing!.replace.detail).not.toMatch(/removed games/);
    t.status.set({ kind: "existing-saves", preview: { ...preview, device: { ...preview.device, keptProgress: 3 } } });
    expect(t.flow.build(size, glyphs).existing!.replace.detail).toMatch(/kept from removed games/);
  });

  it.each(["replace", "merge", "cancel"] as const)("answers %s once", async (choice) => {
    const t = setup(asked);
    let done = () => {};
    t.controller.resolveExistingSaves = (answer) => {
      t.calls.push(`resolveExistingSaves:${answer}`);
      return new Promise<void>((resolve) => (done = resolve));
    };
    t.flow.heard({ type: "existing-saves", choice });
    expect(t.flow.build(size, glyphs).existing?.busy).toBe(true);
    // No second answer, no backup and no cancel while the first is out.
    t.flow.heard({ type: "existing-saves", choice: "merge" });
    t.flow.heard({ type: "existing-backup" });
    t.flow.cancel();
    t.flow.back();
    expect(t.calls).toEqual([`resolveExistingSaves:${choice}`]);
    expect(t.leave).not.toHaveBeenCalled();
    done();
    await vi.waitFor(() => expect(t.store.st.busy).toBe(false));
  });

  it.each(["cancel", "back"] as const)("%s answers Cancel and stays on the page", (way) => {
    const t = setup(asked);
    t.flow[way]();
    expect(t.calls).toEqual(["resolveExistingSaves:cancel"]);
    expect(t.leave).not.toHaveBeenCalled();
  });

  it("saves one backup at a time, keeps the question up, and says how it went", async () => {
    const t = setup(asked);
    let done = () => {};
    backup.exportSaveData.mockReset().mockResolvedValue({ packs: [] });
    backup.deliverSaveFile.mockReset().mockReturnValue(new Promise<void>((resolve) => (done = resolve)));
    t.flow.heard({ type: "existing-backup" });
    t.flow.heard({ type: "existing-backup" });
    t.flow.heard({ type: "existing-saves", choice: "replace" });
    t.flow.cancel();
    expect(t.flow.build(size, glyphs).existing).toMatchObject({ busy: true, status: { tone: "info" } });
    await vi.waitFor(() => expect(backup.deliverSaveFile).toHaveBeenCalled());
    done();
    await vi.waitFor(() => expect(t.store.st.backingUp).toBe(false));
    expect(backup.exportSaveData).toHaveBeenCalledTimes(1);
    expect(t.calls).toEqual([]);
    expect(t.flow.build(size, glyphs).existing).toMatchObject({
      busy: false,
      status: { tone: "ok", text: "Exported." },
    });
    // Leaving the question drops what the backup said.
    t.status.set({ kind: "signed-out" });
    t.flow.build(size, glyphs);
    expect(t.store.st.backupStatus).toBeNull();
  });

  it("says when the backup failed", async () => {
    const t = setup(asked);
    backup.exportSaveData.mockReset().mockRejectedValue(new Error("no room"));
    t.flow.heard({ type: "existing-backup" });
    await vi.waitFor(() => expect(t.store.st.backingUp).toBe(false));
    expect(t.flow.build(size, glyphs).existing?.status).toEqual({
      tone: "error",
      text: "Problem: Couldn't export: no room",
    });
  });

  it.each(["existing-not-replaced", "existing-needs-update"] as const)("words %s", (code) => {
    const t = setup({ kind: "error", message: "raw", code });
    const notice = t.flow.build(size, glyphs).notice!;
    expect(notice.text).toMatch(/account's saves/);
    expect(notice.detail).toBeUndefined();
  });
});
