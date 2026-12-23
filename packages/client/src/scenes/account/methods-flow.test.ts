import { afterEach, describe, expect, it, vi } from "vitest";
import type { AccountMethod } from "@mc/sync-worker/account-protocol";
import type { ControlGlyphs } from "../../dom/control-glyphs.js";
import type { ScreenHost } from "../../services/screen-host.js";
import { AccountStore, setAccountController } from "../../shared/stores/account.store.js";
import type {
  AccountController,
  AccountStatus,
  AddMethodFailure,
  AddMethodStatus,
  SignInMethodsList,
  SignInMethodsProblem,
} from "../../shared/stores/account.store.types.js";
import { AccountFlow } from "./flow.js";

const glyphs = { glyph: () => undefined } as unknown as ControlGlyphs;
const size = { width: 1024, height: 768 };

const google: AccountMethod = { id: "eac_google", kind: "google", label: "ann@gmail.test", removable: true };
const linked: AccountMethod = { id: "idn_linked", kind: "email", label: "ann@gmail.test", removable: false };
const own: AccountMethod = { id: "idn_own", kind: "email", label: "ann@example.test", removable: true };

function setup(over: { list?: SignInMethodsList; add?: AddMethodStatus; space?: { used: number; max: number } } = {}) {
  const state = {
    status: { kind: "signed-in", accountId: "x", devices: [] } as AccountStatus,
    list: over.list ?? ({ kind: "ready", methods: [google, linked, own] } as SignInMethodsList),
    add: over.add ?? ({ kind: "none" } as AddMethodStatus),
    busy: false,
  };
  const calls = {
    loadMethods: vi.fn(async () => undefined),
    removeMethod: vi.fn(async () => undefined),
    addMethod: vi.fn(async () => undefined),
    confirmWith: vi.fn(async () => undefined),
    confirmEmail: vi.fn(async () => undefined),
    confirmCode: vi.fn(async () => undefined),
    newEmail: vi.fn(async () => undefined),
    newEmailCode: vi.fn(async () => undefined),
    cancelAddMethod: vi.fn(async () => undefined),
    openAccountSite: vi.fn(async () => undefined),
  };
  setAccountController({
    ...calls,
    signInMethods: () => ({ list: state.list, add: state.add }),
    status: () => state.status,
    busy: () => state.busy,
    inApp: () => false,
    forApp: () => false,
    leavePage: () => undefined,
  } as unknown as AccountController);
  const leave = vi.fn();
  const store = new AccountStore();
  const readSpace = vi.fn(async () => over.space ?? null);
  const flow = new AccountFlow({ host: { leave, isActive: () => false } as unknown as ScreenHost, store, readSpace });
  const model = () => flow.build(size, glyphs);
  return { flow, store, state, calls, leave, readSpace, model };
}

afterEach(() => setAccountController(null));

describe("Ways to sign in", () => {
  it("asks for the list and the space once per sign-in", () => {
    const t = setup();
    t.flow.follow();
    t.flow.follow();
    expect(t.calls.loadMethods).toHaveBeenCalledTimes(1);
    expect(t.readSpace).toHaveBeenCalledTimes(1);
    t.state.status = { kind: "signed-out" };
    t.flow.follow();
    t.state.status = { kind: "signed-in", accountId: "y", devices: [] };
    t.flow.follow();
    expect(t.calls.loadMethods).toHaveBeenCalledTimes(2);
  });

  it("asks for nothing while signed out", () => {
    const t = setup();
    t.state.status = { kind: "signed-out" };
    t.flow.follow();
    expect(t.calls.loadMethods).not.toHaveBeenCalled();
    expect(t.model().methods).toBeNull();
    expect(t.model().space).toBeNull();
  });

  it("draws nothing idle or unavailable", () => {
    expect(setup({ list: { kind: "idle" } }).model().methods).toBeNull();
    expect(
      setup({ list: { kind: "unavailable" }, add: { kind: "confirm", adding: "google" } }).model().methods,
    ).toBeNull();
  });

  it("says it is loading, and offers Try again on a failure", () => {
    expect(setup({ list: { kind: "loading" } }).model().methods?.loading).toMatch(/ways to sign in/);
    for (const reason of ["offline", "unreachable", "rate-limited"] as const) {
      const t = setup({ list: { kind: "failed", reason } });
      expect(t.model().methods?.failed?.text).toBeTruthy();
      t.flow.heard({ type: "methods-retry" });
      expect(t.calls.loadMethods).toHaveBeenCalled();
    }
  });

  it("says why a method can't be removed, and offers only the missing kinds", () => {
    const methods = setup().model().methods!;
    expect(methods.rows.map((row) => [row.name, row.remove !== null])).toEqual([
      ["Google", true],
      ["Email", false],
      ["Email", true],
    ]);
    expect(methods.rows[1]!.why).toMatch(/comes with Google or Discord/);
    expect(methods.adds.map((add) => add.kind)).toEqual(["discord", "email"]);
    const only = setup({ list: { kind: "ready", methods: [{ ...own, removable: false }] } }).model().methods!;
    expect(only.rows[0]!.why).toMatch(/only way in/);
  });

  it.each(["offline", "unreachable", "rate-limited", "last-method", "linked-email", "method-refused"] as const)(
    "words the problem %s",
    (problem: SignInMethodsProblem) => {
      const methods = setup({ list: { kind: "ready", methods: [google], problem } }).model().methods!;
      expect(methods.problem).toBeTruthy();
      expect(methods.rows).toHaveLength(1);
    },
  );

  it("asks before removing, naming the method, and removes on yes", () => {
    const t = setup();
    t.flow.heard({ type: "method-remove", id: "eac_google" });
    expect(t.calls.removeMethod).not.toHaveBeenCalled();
    expect(t.flow.confirming).toBe(true);
    const confirm = t.model().confirm!;
    expect(confirm.heading).toBe("Remove Google (ann@gmail.test)?");
    expect(confirm.body).toMatch(/stay signed in.*Sign out all other devices/);
    t.flow.heard({ type: "confirm", answer: "ok" });
    expect(t.calls.removeMethod).toHaveBeenCalledWith("eac_google");
    expect(t.model().confirm).toBeNull();
  });

  it("keeps the method on Cancel or B, and never asks about one that can't go", () => {
    const t = setup();
    t.flow.heard({ type: "method-remove", id: "eac_google" });
    t.flow.heard({ type: "confirm", answer: "cancel" });
    t.flow.heard({ type: "method-remove", id: "eac_google" });
    t.flow.cancel();
    expect(t.flow.confirming).toBe(false);
    t.flow.heard({ type: "method-remove", id: "idn_linked" });
    expect(t.flow.confirming).toBe(false);
    expect(t.calls.removeMethod).not.toHaveBeenCalled();
    expect(t.leave).not.toHaveBeenCalled();
  });

  it("marks the one being removed and turns the rest off", () => {
    const t = setup({ list: { kind: "ready", methods: [google, own], removing: "idn_own" } });
    const methods = t.model().methods!;
    expect(methods.rows[1]!.remove).toBe("Removing…");
    expect(methods.inert).toBe(true);
    expect(methods.adds).toEqual([]);
  });
});

describe("adding a way to sign in", () => {
  const add = (status: AddMethodStatus) => setup({ add: status }).model().methods!.add!;

  it("confirms only with ways the account has, and says why", () => {
    const step = add({ kind: "confirm", adding: "discord" });
    expect(step.lines[0]).toMatch(/confirm it's you/);
    expect(step.providers.map((p) => p.provider)).toEqual(["google"]);
    expect(step.field?.kind).toBe("email");
  });

  it("draws every other state with a way out", () => {
    expect(add({ kind: "working", adding: "google" }).leave).toBe("Cancel");
    expect(add({ kind: "confirm-code", adding: "google", sentTo: "a@b.test" }).field?.kind).toBe("code");
    expect(add({ kind: "confirm-code", adding: "google", sentTo: "a@b.test", wrongCode: true }).error).toBeTruthy();
    expect(add({ kind: "new-email", adding: "email" }).field?.kind).toBe("email");
    expect(add({ kind: "new-code", adding: "email", sentTo: "c@d.test" }).lines[0]).toMatch("c@d.test");
    expect(add({ kind: "added", adding: "discord" })).toMatchObject({ leave: "Done" });
    expect(add({ kind: "in-app", adding: "discord", url: "https://x.test/account" }).site).toBeTruthy();
  });

  it.each([
    "other-account",
    "already-used",
    "declined",
    "reconfirm",
    "expired",
    "offline",
    "rate-limited",
    "general",
  ] as const)("words the failure %s", (reason: AddMethodFailure) => {
    const step = add({ kind: "failed", adding: "google", reason });
    expect(step.error).toBeTruthy();
    expect(step.again?.kind).toBe("google");
  });

  it("sends what is typed to the step that asked for it", () => {
    const t = setup({ add: { kind: "confirm", adding: "email" } });
    t.flow.follow();
    const submit = (value: string) => {
      t.flow.heard({ type: "method-input", value });
      t.flow.heard({ type: "method-submit" });
    };
    submit(" a@b.test ");
    expect(t.calls.confirmEmail).toHaveBeenCalledWith("a@b.test");
    for (const [status, call] of [
      [{ kind: "confirm-code", adding: "email", sentTo: "a@b.test" }, t.calls.confirmCode],
      [{ kind: "new-email", adding: "email" }, t.calls.newEmail],
      [{ kind: "new-code", adding: "email", sentTo: "c@d.test" }, t.calls.newEmailCode],
    ] as const) {
      t.state.add = status;
      t.flow.follow();
      // The last step's text is gone.
      expect(t.model().methods!.add!.field!.value).toBe("");
      submit("123456");
      expect(call).toHaveBeenCalledWith("123456");
    }
  });

  it("offers a new code in place of an expired one, to the same address", () => {
    const sentTo = "a@b.test";
    for (const kind of ["confirm-code", "new-code"] as const) {
      const t = setup();
      t.flow.follow();
      t.state.add = { kind, adding: "email", sentTo, wrongCode: true, codeExpired: true };
      t.flow.follow();
      expect(t.flow.takeLanding()?.focus[0]).toBe("method-resend");
      const step = t.model().methods!.add!;
      expect(step.error).toMatch(/no longer works/);
      expect([step.field, step.resend]).toEqual([null, "Send a new code"]);
      t.flow.heard({ type: "method-new-code" });
      expect(kind === "new-code" ? t.calls.newEmail : t.calls.confirmEmail).toHaveBeenCalledWith(sentTo);
    }
  });

  it("starts, confirms, opens the site and cancels through the controller", () => {
    const t = setup({ add: { kind: "confirm", adding: "discord" } });
    t.flow.heard({ type: "method-add", kind: "discord" });
    t.flow.heard({ type: "method-confirm-with", provider: "google" });
    t.flow.heard({ type: "method-open-site" });
    t.flow.heard({ type: "method-cancel" });
    t.flow.cancel();
    expect(t.calls.addMethod).toHaveBeenCalledWith("discord");
    expect(t.calls.confirmWith).toHaveBeenCalledWith("google");
    expect(t.calls.openAccountSite).toHaveBeenCalled();
    expect(t.calls.cancelAddMethod).toHaveBeenCalledTimes(2);
    expect(t.leave).not.toHaveBeenCalled();
  });

  it("lands the focus on each new step, and back on the list", () => {
    const t = setup();
    t.flow.follow();
    expect(t.flow.takeLanding()).toBeNull();
    t.state.add = { kind: "confirm", adding: "discord" };
    t.flow.follow();
    expect(t.flow.takeLanding()).toMatchObject({ reveal: "methods", focus: expect.arrayContaining(["method-field"]) });
    t.flow.follow();
    expect(t.flow.takeLanding()).toBeNull();
    t.state.add = { kind: "none" };
    t.flow.follow();
    expect(t.flow.takeLanding()?.focus).toContain("method-add:discord");
    t.state.list = { kind: "ready", methods: [google, own], removing: "idn_own" };
    t.flow.follow();
    t.state.list = { kind: "ready", methods: [google] };
    t.flow.follow();
    expect(t.flow.takeLanding()?.reveal).toBe("methods");
  });
});

describe("while an account action runs", () => {
  it("still takes what is typed, sends it and cancels", () => {
    const t = setup({ add: { kind: "confirm", adding: "email" } });
    t.state.busy = true;
    t.flow.heard({ type: "method-input", value: "a@b.test" });
    t.flow.heard({ type: "method-submit" });
    t.flow.heard({ type: "method-cancel" });
    expect(t.calls.confirmEmail).toHaveBeenCalledWith("a@b.test");
    expect(t.calls.cancelAddMethod).toHaveBeenCalled();
  });
});

describe("another account signed in in place", () => {
  it("drops the old account's space, question and typing, and reads again", async () => {
    const t = setup({ space: { used: 1_000, max: 10_000 } });
    t.flow.follow();
    await vi.waitFor(() => expect(t.model().space).not.toBeNull());
    t.flow.heard({ type: "method-remove", id: "eac_google" });
    t.state.add = { kind: "confirm", adding: "email" };
    t.flow.follow();
    t.flow.heard({ type: "method-input", value: "a@b.test" });
    t.readSpace.mockImplementation(() => new Promise(() => undefined));
    t.state.status = { kind: "signed-in", accountId: "y", devices: [] };
    // Before anything follows the swap, the old account's numbers and question are already gone.
    expect(t.model().space).toBeNull();
    expect(t.model().confirm).toBeNull();
    expect(t.model().methods!.add!.field!.value).toBe("");
    t.flow.follow();
    expect(t.flow.confirming).toBe(false);
    expect(t.calls.loadMethods).toHaveBeenCalledTimes(2);
    expect(t.readSpace).toHaveBeenCalledTimes(2);
  });
});

describe("Cloud space offline", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("is not asked for offline, and is read again on reconnecting", () => {
    const t = setup();
    const net = { onLine: false, language: "en" };
    vi.stubGlobal("navigator", net);
    t.flow.follow();
    expect(t.readSpace).not.toHaveBeenCalled();
    net.onLine = true;
    t.flow.follow();
    t.flow.follow();
    expect(t.readSpace).toHaveBeenCalledTimes(1);
    net.onLine = false;
    t.flow.follow();
    net.onLine = true;
    t.flow.follow();
    expect(t.readSpace).toHaveBeenCalledTimes(2);
  });
});

describe("the words of a step", () => {
  it("starts the email field with no Or when there is nothing before it", () => {
    const only = { kind: "ready", methods: [own] } as const;
    const t = setup({ list: only, add: { kind: "confirm", adding: "google" } });
    expect(t.model().methods!.add!.field!.label).toBe("Your account's email address");
    const both = setup({ add: { kind: "confirm", adding: "discord" } });
    expect(both.model().methods!.add!.field!.label).toMatch(/^Or /);
  });

  it("does not claim nothing was added after an offline return, and Try again asks for the same kind", () => {
    const t = setup({ add: { kind: "failed", adding: "discord", reason: "offline" } });
    const step = t.model().methods!.add!;
    expect(step.error).not.toMatch(/nothing was added/);
    expect(step.again?.kind).toBe("discord");
    t.flow.heard({ type: "method-add", kind: step.again!.kind });
    expect(t.calls.addMethod).toHaveBeenCalledWith("discord");
  });
});

describe("Cloud space used", () => {
  const shown = async (used: number) => {
    const t = setup({ space: { used, max: 10_000_000 } });
    t.flow.follow();
    await vi.waitFor(() => expect(t.store.st.data.methods.space).not.toBeNull());
    return t.model().space;
  };
  afterEach(() => vi.unstubAllGlobals());

  it("says used and allowed", async () => {
    expect(await shown(2_200_000)).toMatchObject({ text: "2.1 MB of 9.5 MB used", warning: null });
  });

  it("warns near the limit and at it, pointing at Past games", async () => {
    expect((await shown(8_500_000))?.warning).toMatch(/nearly full.*Past games/);
    expect((await shown(10_000_000))?.warning).toMatch(/is full.*Past games/);
  });

  it("draws nothing offline or when unknown", async () => {
    const offline = setup({ space: { used: 1000, max: 10_000 } });
    offline.flow.follow();
    await vi.waitFor(() => expect(offline.store.st.data.methods.space).not.toBeNull());
    vi.stubGlobal("navigator", { onLine: false, language: "en" });
    expect(offline.model().space).toBeNull();
    vi.unstubAllGlobals();
    const t = setup();
    t.flow.follow();
    await Promise.resolve();
    expect(t.model().space).toBeNull();
  });
});

describe("Cloud space after a move", () => {
  it.each(["deliver", "remove"] as const)("is read again once %s ends", (busy) => {
    const t = setup();
    t.flow.follow();
    t.store.st.data.move.busy = busy;
    t.flow.follow();
    expect(t.readSpace).toHaveBeenCalledTimes(1);
    t.store.st.data.move.busy = null;
    t.flow.follow();
    expect(t.readSpace).toHaveBeenCalledTimes(2);
  });
});
