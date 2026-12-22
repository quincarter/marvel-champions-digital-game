import { describe, expect, it, vi } from "vitest";
import type { AccountMethod } from "@mc/sync-worker/account-protocol";
import { AccountService, type AccountServiceDeps, type AccountSyncLink } from "./account-service.js";
import { ACCOUNT_SESSION_STORAGE_KEY } from "./account-session.js";
import { isClerkCallbackSearch } from "./callback-url.js";
import { CLERK_SIGN_OUT_STORAGE_KEY, CLERK_WAIT_MS } from "./clerk-leftover.js";
import type { ClerkConfirmResult, ClerkExternalResult, ClerkMethodsPort, ClerkPort } from "./clerk-port.js";
import { ADD_METHOD_STORAGE_KEY, ADD_METHOD_WAIT_MS } from "./sign-in-methods.js";

const ACCOUNT_ID = "a".repeat(32);
const TOKEN = `mca.${ACCOUNT_ID}.${"b".repeat(16)}.${"s".repeat(43)}`;
const SESSION = JSON.stringify({
  token: TOKEN,
  accountId: ACCOUNT_ID,
  spaceId: "c".repeat(32),
  dataKey: btoa(String.fromCharCode(...new Uint8Array(32).fill(7))),
});
const PAGE = "https://game.test/account";
const BACK = `${PAGE}?mc-account=add`;

const METHODS: AccountMethod[] = [
  { id: "eac_google1", kind: "google", label: "a@gmail.test", removable: true },
  { id: "idn_mail1", kind: "email", label: "b@example.test", removable: true },
];

function memory(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
    map,
  };
}

const clerkError = (code: string) => Object.assign(new Error(code), { errors: [{ code }] });

/** Clerk's browser: its session is shared by every page (and tab) built on it, as its cookie is. */
function fakeClerk() {
  const browser = { user: null as string | null };
  const state = { confirmAs: "user_a" as string | null, result: { added: true } as ClerkExternalResult };
  const removeEmail = vi.fn(async () => undefined);
  const verifyEmail = vi.fn(async (_code: string) => undefined);
  const methods = {
    get userId() {
      return browser.user;
    },
    emailConfirmStart: vi.fn(async (_address: string) => undefined),
    finishConfirm: vi.fn(async (): Promise<ClerkConfirmResult> => {
      browser.user = state.confirmAs;
      return { status: null, error: null };
    }),
    addExternal: vi.fn(async (_strategy: string, _back: string) => ({ id: "eac_new", url: "https://provider/add" })),
    externalResult: vi.fn(async (_id: string) => state.result),
    addEmail: vi.fn(async (_address: string) => ({ verify: verifyEmail, remove: removeEmail })),
  } satisfies ClerkMethodsPort;
  const port: ClerkPort = {
    get session() {
      return browser.user ? { getToken: async () => `jwt:${browser.user}` } : null;
    },
    startOAuth: vi.fn(async () => "https://provider/sign-in"),
    finishRedirect: vi.fn(async () => undefined),
    emailStart: vi.fn(async () => undefined),
    emailVerify: vi.fn(async (_code: string) => {
      browser.user = state.confirmAs;
    }),
    signOut: vi.fn(async () => {
      browser.user = null;
    }),
    methods,
  };
  return { browser, state, port, methods, removeEmail, verifyEmail };
}

interface World {
  readonly clerk: ReturnType<typeof fakeClerk>;
  readonly storage: ReturnType<typeof memory>;
  readonly tab: ReturnType<typeof memory>;
  readonly requests: string[];
  readonly answers: Map<string, () => Response>;
  readonly state: { now: number; online: boolean; url: string };
}

function world(): World {
  return {
    clerk: fakeClerk(),
    storage: memory({ [ACCOUNT_SESSION_STORAGE_KEY]: SESSION }),
    tab: memory(),
    requests: [],
    answers: new Map(),
    state: { now: 1_000_000, online: true, url: PAGE },
  };
}

const json = (status: number, body?: unknown) =>
  new Response(body === undefined ? null : JSON.stringify(body), { status });

/** One page load over a world: a new service, as a redirect's return makes. */
function page(w: World, extra: Partial<AccountServiceDeps> = {}) {
  const sync = {
    hasRecoveryLink: () => false,
    recoveryCode: () => null,
    accountJoinPreview: vi.fn(),
    replaceWithAccount: vi.fn(),
    linkAccount: vi.fn(),
    unlinkAccount: vi.fn(async () => undefined),
  } as unknown as AccountSyncLink & Record<string, ReturnType<typeof vi.fn>>;
  const fetchFn = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const key = `${init.method ?? "GET"} ${String(input).replace("https://sync.test", "")}`;
    w.requests.push(key);
    const custom = w.answers.get(key);
    if (custom) return custom();
    if (key === "GET /auth/methods") return json(200, { methods: METHODS });
    if (key.startsWith("DELETE /auth/methods/")) return json(200, { methods: METHODS.slice(1) });
    if (key === "POST /auth/methods/check") {
      const { clerkToken } = JSON.parse(init.body as string) as { clerkToken: string };
      return clerkToken === "jwt:user_a" ? json(204) : json(409, { reason: "other-account", error: "no" });
    }
    if (key === "GET /auth/devices") return json(200, { devices: [], currentDeviceId: "b".repeat(16) });
    if (key === "DELETE /auth/session") return json(204);
    return json(404, { reason: "not-found", error: "no" });
  });
  const goTo = vi.fn();
  const loadClerk = vi.fn(async () => w.clerk.port);
  const service = new AccountService({
    storage: w.storage,
    tabStorage: w.tab,
    now: () => w.state.now,
    sync,
    baseUrl: () => "https://sync.test",
    fetch: fetchFn as unknown as typeof fetch,
    publishableKey: "pk_test",
    loadClerk,
    isOnline: () => w.state.online,
    device: () => ({ platform: "web", name: "Test" }),
    currentUrl: () => w.state.url,
    replaceUrl: (url) => {
      w.state.url = url;
    },
    goTo,
    ...extra,
  });
  return { service, sync, goTo, loadClerk };
}

type Page = ReturnType<typeof page>;
const add = (p: Page) => p.service.signInMethods().add;
const list = (p: Page) => p.service.signInMethods().list;
const wish = (w: World) => w.tab.map.get(ADD_METHOD_STORAGE_KEY);

/** Nothing about this device's session, sync or saves moved. */
function untouched(w: World, ...pages: Page[]): void {
  expect([...w.storage.map]).toEqual([[ACCOUNT_SESSION_STORAGE_KEY, SESSION]]);
  expect(w.requests.filter((r) => r.includes("/auth/session") || r.includes("/sync/"))).toEqual([]);
  for (const p of pages) {
    for (const call of [p.sync.linkAccount, p.sync.unlinkAccount, p.sync.replaceWithAccount, p.sync.accountJoinPreview])
      expect(call).not.toHaveBeenCalled();
    expect(p.service.status().kind).toBe("signed-in");
  }
}

/** Presses add and confirms by provider: the first page load ends at the provider. */
async function confirmByProvider(w: World, kind: "google" | "discord" | "email") {
  const first = page(w);
  await first.service.addMethod(kind);
  await first.service.confirmWith("google");
  expect(first.goTo).toHaveBeenCalledWith("https://provider/sign-in");
  w.state.url = `${BACK}&__clerk_status=complete`;
  const second = page(w);
  await second.service.open();
  return { first, second };
}

describe("the list", () => {
  it("is asked only when signed in and online", async () => {
    const w = world();
    const p = page(w);
    expect(list(p)).toEqual({ kind: "idle" });
    w.state.online = false;
    await p.service.loadMethods();
    expect(list(p)).toEqual({ kind: "failed", reason: "offline" });
    w.state.online = true;
    await p.service.loadMethods();
    expect(list(p)).toEqual({ kind: "ready", methods: METHODS });
    expect(p.loadClerk).not.toHaveBeenCalled();

    const out = world();
    out.storage.map.clear();
    const signedOut = page(out);
    await signedOut.service.loadMethods();
    await signedOut.service.removeMethod("eac_google1");
    await signedOut.service.addMethod("google");
    expect(list(signedOut)).toEqual({ kind: "idle" });
    expect(add(signedOut)).toEqual({ kind: "none" });
    expect(out.requests).toEqual([]);
  });

  it.each([
    [404, { reason: "not-found" }, { kind: "unavailable" }],
    [503, { reason: "methods-unavailable" }, { kind: "unavailable" }],
    [502, { reason: "upstream" }, { kind: "failed", reason: "unreachable" }],
    [429, { reason: "rate-limited" }, { kind: "failed", reason: "rate-limited" }],
    [200, { methods: [{ id: 1 }] }, { kind: "failed", reason: "unreachable" }],
  ])("reads %i %j", async (status, body, expected) => {
    const w = world();
    w.answers.set("GET /auth/methods", () => json(status, body));
    const p = page(w);
    await p.service.loadMethods();
    expect(list(p)).toEqual(expected);
    expect(p.service.status().kind).toBe("signed-in");
  });

  it("removes a method and shows the new list", async () => {
    const w = world();
    const p = page(w);
    await p.service.loadMethods();
    const removing = p.service.removeMethod("eac_google1");
    expect(list(p)).toMatchObject({ kind: "ready", removing: "eac_google1" });
    await p.service.removeMethod("idn_mail1");
    await removing;
    expect(list(p)).toEqual({ kind: "ready", methods: METHODS.slice(1) });
    expect(w.requests.filter((r) => r.startsWith("DELETE"))).toEqual(["DELETE /auth/methods/eac_google1"]);
  });

  it.each([
    [409, "last-method", "last-method"],
    [409, "method-refused", "method-refused"],
    [409, "linked-email", "linked-email"],
    [502, "upstream", "unreachable"],
    [429, "rate-limited", "rate-limited"],
  ])("keeps the list and says why on %i %s", async (status, reason, problem) => {
    const w = world();
    w.answers.set("DELETE /auth/methods/eac_google1", () => json(status, { reason }));
    const p = page(w);
    await p.service.loadMethods();
    await p.service.removeMethod("eac_google1");
    expect(list(p)).toEqual({ kind: "ready", methods: METHODS, problem });
  });

  it("reads the list again when the method is already gone", async () => {
    const w = world();
    const p = page(w);
    await p.service.loadMethods();
    w.answers.set("DELETE /auth/methods/eac_google1", () => json(404, { reason: "not-found" }));
    w.answers.set("GET /auth/methods", () => json(200, { methods: METHODS.slice(1) }));
    await p.service.removeMethod("eac_google1");
    expect(list(p)).toEqual({ kind: "ready", methods: METHODS.slice(1) });
  });

  it("says offline without asking, and signs out on a 401 as the device list does", async () => {
    const w = world();
    const p = page(w);
    await p.service.loadMethods();
    w.state.online = false;
    await p.service.removeMethod("eac_google1");
    expect(list(p)).toEqual({ kind: "ready", methods: METHODS, problem: "offline" });
    w.state.online = true;
    w.answers.set("DELETE /auth/methods/eac_google1", () => json(401, { reason: "unauthorized" }));
    await p.service.removeMethod("eac_google1");
    expect(p.service.status()).toEqual({ kind: "signed-out" });
    expect(list(p)).toEqual({ kind: "idle" });
    expect(p.sync.unlinkAccount).toHaveBeenCalledWith(TOKEN);
  });
});

describe("adding a method", () => {
  it("adds Google after a provider confirm, over two page loads", async () => {
    const w = world();
    const { first, second } = await confirmByProvider(w, "google");
    expect(w.clerk.methods.finishConfirm).toHaveBeenCalled();
    expect(w.clerk.port.finishRedirect).not.toHaveBeenCalled();
    expect(w.clerk.methods.addExternal).toHaveBeenCalledWith("oauth_google", BACK);
    expect(second.goTo).toHaveBeenCalledWith("https://provider/add");
    expect(w.state.url).toBe(PAGE);

    w.state.url = BACK;
    const third = page(w);
    await third.service.open();
    expect(w.clerk.methods.externalResult).toHaveBeenCalledWith("eac_new");
    expect(add(third)).toEqual({ kind: "added", adding: "google" });
    expect(list(third).kind).toBe("ready");
    expect(w.clerk.browser.user).toBeNull();
    expect(wish(w)).toBeUndefined();
    expect(w.state.url).toBe(PAGE);
    untouched(w, first, second, third);
    await third.service.cancelAddMethod();
    expect(add(third)).toEqual({ kind: "none" });
  });

  it.each([
    ["oauth_access_denied", "declined"],
    ["external_account_exists", "already-used"],
    [null, "general"],
  ])("says what the provider's return failed with (%s)", async (code, reason) => {
    const w = world();
    await confirmByProvider(w, "discord");
    w.clerk.state.result = { added: false, code };
    w.state.url = BACK;
    const third = page(w);
    await third.service.open();
    expect(add(third)).toEqual({ kind: "failed", adding: "discord", reason });
    expect(w.clerk.browser.user).toBeNull();
    untouched(w, third);
  });

  it("adds an email after an email confirm, with wrong codes allowed", async () => {
    const w = world();
    const p = page(w);
    await p.service.addMethod("email");
    expect(add(p)).toEqual({ kind: "confirm", adding: "email" });
    w.clerk.browser.user = "user_leftover";
    await p.service.confirmEmail(" b@example.test ");
    expect(w.clerk.browser.user).toBeNull();
    expect(w.clerk.methods.emailConfirmStart).toHaveBeenCalledWith("b@example.test");
    expect(w.clerk.port.emailStart).not.toHaveBeenCalled();
    vi.mocked(w.clerk.port.emailVerify).mockRejectedValueOnce(clerkError("form_code_incorrect"));
    await p.service.confirmCode("000000");
    expect(add(p)).toMatchObject({ kind: "confirm-code", wrongCode: true });
    await p.service.confirmCode("123456");
    expect(add(p)).toEqual({ kind: "new-email", adding: "email" });
    await p.service.newEmail("new@example.test");
    expect(add(p)).toEqual({ kind: "new-code", adding: "email", sentTo: "new@example.test" });
    w.clerk.verifyEmail.mockRejectedValueOnce(clerkError("form_code_incorrect"));
    await p.service.newEmailCode("1");
    expect(add(p)).toMatchObject({ kind: "new-code", wrongCode: true });
    await p.service.newEmailCode("2");
    expect(add(p)).toEqual({ kind: "added", adding: "email" });
    expect(w.clerk.removeEmail).not.toHaveBeenCalled();
    expect(w.clerk.browser.user).toBeNull();
    expect(list(p).kind).toBe("ready");
    untouched(w, p);
  });

  it("leaves a new address to verify itself out when cancelled while its code is checked", async () => {
    const w = world();
    const p = page(w);
    await p.service.addMethod("email");
    await p.service.confirmEmail("b@example.test");
    await p.service.confirmCode("1");
    await p.service.newEmail("new@example.test");
    let release = (): void => undefined;
    w.clerk.verifyEmail.mockImplementationOnce(() => new Promise<undefined>((r) => (release = () => r(undefined))));
    const checking = p.service.newEmailCode("2");
    await vi.waitFor(() => expect(w.clerk.verifyEmail).toHaveBeenCalled());
    await p.service.cancelAddMethod();
    release();
    await checking;
    expect(w.clerk.removeEmail).not.toHaveBeenCalled();
    expect(add(p)).toEqual({ kind: "none" });
  });

  it("tells an unknown email apart, with no sign-up", async () => {
    const w = world();
    const p = page(w);
    await p.service.addMethod("google");
    w.clerk.methods.emailConfirmStart.mockRejectedValueOnce(clerkError("form_identifier_not_found"));
    await p.service.confirmEmail("who@example.test");
    expect(add(p)).toEqual({ kind: "failed", adding: "google", reason: "other-account" });
    expect(w.clerk.port.emailStart).not.toHaveBeenCalled();
    untouched(w, p);
  });

  it.each([
    ["another account's sign-in", "user_b"],
    ["a provider account nobody has", null],
  ])("adds nothing after confirming with %s", async (_label, as) => {
    const w = world();
    w.clerk.state.confirmAs = as;
    const { second } = await confirmByProvider(w, "google");
    expect(add(second)).toEqual({ kind: "failed", adding: "google", reason: "other-account" });
    expect(w.clerk.methods.addExternal).not.toHaveBeenCalled();
    expect(w.clerk.browser.user).toBeNull();
    untouched(w, second);
  });

  it.each([
    ["session_reverification_required", "reconfirm"],
    ["external_account_exists", "already-used"],
    ["something_new", "general"],
  ])("maps Clerk's %s", async (code, reason) => {
    const w = world();
    w.clerk.methods.addExternal.mockRejectedValueOnce(clerkError(code));
    const { second } = await confirmByProvider(w, "google");
    expect(add(second)).toEqual({ kind: "failed", adding: "google", reason });
    expect(w.clerk.browser.user).toBeNull();
  });

  it("does not sign the device out on a 401 to the check, whose token may be the trouble", async () => {
    const w = world();
    w.answers.set("POST /auth/methods/check", () => json(401, { reason: "unauthorized" }));
    const { second } = await confirmByProvider(w, "google");
    expect(add(second)).toMatchObject({ kind: "failed", reason: "general" });
    untouched(w, second);
  });

  describe("cancel leaves everything as it was", () => {
    const reach = {
      confirm: async (_p: Page) => undefined,
      "confirm-code": async (p: Page) => p.service.confirmEmail("b@example.test"),
      "new-email": async (p: Page) => {
        await p.service.confirmEmail("b@example.test");
        await p.service.confirmCode("1");
      },
      "new-code": async (p: Page) => {
        await p.service.confirmEmail("b@example.test");
        await p.service.confirmCode("1");
        await p.service.newEmail("new@example.test");
      },
    };
    it.each(Object.keys(reach) as (keyof typeof reach)[])("at %s", async (state) => {
      const w = world();
      const p = page(w);
      await p.service.addMethod("email");
      await reach[state](p);
      expect(add(p).kind).toBe(state);
      await p.service.cancelAddMethod();
      expect(add(p)).toEqual({ kind: "none" });
      expect(wish(w)).toBeUndefined();
      expect(w.clerk.browser.user).toBeNull();
      expect(w.clerk.removeEmail.mock.calls.length).toBe(state === "new-code" ? 1 : 0);
      if (state === "confirm") expect(p.loadClerk).not.toHaveBeenCalled();
      untouched(w, p);
    });

    it("while the confirm code is being checked", async () => {
      const w = world();
      const p = page(w);
      await p.service.addMethod("google");
      await p.service.confirmEmail("b@example.test");
      let release = (): void => undefined;
      vi.mocked(w.clerk.port.emailVerify).mockImplementationOnce(async () => {
        await new Promise<void>((resolve) => (release = resolve));
        w.clerk.browser.user = "user_a";
      });
      const checking = p.service.confirmCode("1");
      await vi.waitFor(() => expect(w.clerk.port.emailVerify).toHaveBeenCalled());
      await p.service.cancelAddMethod();
      release();
      await checking;
      expect(add(p)).toEqual({ kind: "none" });
      expect(w.clerk.browser.user).toBeNull();
      expect(w.requests).not.toContain("POST /auth/methods/check");
      expect(w.clerk.methods.addExternal).not.toHaveBeenCalled();
    });

    it("when the page is left while the provider press loads", async () => {
      const w = world();
      const p = page(w);
      let answer = (_url: string): void => undefined;
      vi.mocked(w.clerk.port.startOAuth).mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)));
      await p.service.addMethod("google");
      const pressed = p.service.confirmWith("google");
      await vi.waitFor(() => expect(w.clerk.port.startOAuth).toHaveBeenCalled());
      p.service.leavePage();
      answer("https://provider/sign-in");
      await pressed;
      expect(p.goTo).not.toHaveBeenCalled();
      expect(add(p)).toEqual({ kind: "none" });
    });
  });

  describe("a return that must not be acted on", () => {
    it.each([
      ["older than ten minutes", (w: World) => void (w.state.now += ADD_METHOD_WAIT_MS), "failed"],
      ["with no wish in this tab", (w: World) => w.tab.map.clear(), "none"],
      [
        "for another account",
        (w: World) => void w.tab.map.set(ADD_METHOD_STORAGE_KEY, wish(w)!.replace(ACCOUNT_ID, "f".repeat(32))),
        "none",
      ],
      ["with a damaged wish", (w: World) => void w.tab.map.set(ADD_METHOD_STORAGE_KEY, "{"), "none"],
    ])("%s", async (_label, spoil, expected) => {
      const w = world();
      const first = page(w);
      await first.service.addMethod("google");
      await first.service.confirmWith("google");
      w.clerk.browser.user = "user_a";
      spoil(w);
      w.state.url = BACK;
      const second = page(w);
      await second.service.open();
      expect(add(second).kind).toBe(expected);
      expect(w.clerk.methods.addExternal).not.toHaveBeenCalled();
      expect(w.clerk.browser.user).toBeNull();
      expect(w.state.url).toBe(PAGE);
      untouched(w, second);
    });

    it("never signs a signed-out device in", async () => {
      const w = world();
      w.storage.map.clear();
      w.clerk.browser.user = "user_a";
      w.state.url = `${BACK}&__clerk_status=complete`;
      const p = page(w);
      await p.service.open();
      expect(p.service.status()).toEqual({ kind: "signed-out" });
      expect(w.requests).toEqual([]);
      expect(w.clerk.port.finishRedirect).not.toHaveBeenCalled();
      expect(w.clerk.browser.user).toBeNull();
    });

    it("drops an add abandoned at the provider on the next plain visit", async () => {
      const w = world();
      await confirmByProvider(w, "google");
      expect(w.clerk.browser.user).toBe("user_a");
      w.state.url = PAGE;
      const back = page(w);
      await back.service.open();
      expect(add(back)).toEqual({ kind: "none" });
      expect(wish(w)).toBeUndefined();
      expect(w.clerk.browser.user).toBeNull();
      expect(w.clerk.methods.externalResult).not.toHaveBeenCalled();
    });

    it("leaves a normal sign-in's return to the sign-in, dropping only the wish", async () => {
      const w = world();
      const first = page(w);
      await first.service.addMethod("google");
      w.storage.map.clear();
      w.clerk.browser.user = "user_a";
      w.state.url = `${PAGE}?mc-account=return`;
      const second = page(w);
      w.answers.set("POST /auth/session", () => json(500, {}));
      await second.service.open();
      expect(wish(w)).toBeUndefined();
      expect(w.clerk.port.finishRedirect).toHaveBeenCalled();
      expect(w.requests).toContain("POST /auth/session");
      expect(w.clerk.methods.finishConfirm).not.toHaveBeenCalled();
    });

    it("leaves an installed app's page to the app's sign-in", async () => {
      const w = world();
      const first = page(w);
      await first.service.addMethod("google");
      w.clerk.browser.user = "user_a";
      w.state.url = `${PAGE}?app=${"x".repeat(43)}`;
      const second = page(w);
      await second.service.open();
      expect(wish(w)).toBeUndefined();
      expect(w.clerk.port.signOut).not.toHaveBeenCalled();
      await second.service.addMethod("google");
      expect(add(second)).toEqual({ kind: "none" });
    });

    it("waits for a connection, then finishes on Try again", async () => {
      const w = world();
      await confirmByProvider(w, "google");
      w.state.url = BACK;
      w.state.online = false;
      const third = page(w);
      await third.service.open();
      expect(add(third)).toEqual({ kind: "failed", adding: "google", reason: "offline" });
      expect(w.state.url).toBe(BACK);
      w.state.online = true;
      await third.service.open();
      expect(add(third)).toEqual({ kind: "added", adding: "google" });
    });
  });

  it("adds nothing when another tab signed Clerk in as someone else meanwhile", async () => {
    const w = world();
    const p = page(w);
    await p.service.addMethod("email");
    await p.service.confirmEmail("b@example.test");
    await p.service.confirmCode("1");
    w.clerk.browser.user = "user_b";
    await p.service.newEmail("new@example.test");
    expect(add(p)).toEqual({ kind: "failed", adding: "email", reason: "general" });
    expect(w.clerk.methods.addEmail).not.toHaveBeenCalled();
  });

  it("keeps two tabs' wishes apart: the second tab's return does nothing to the first's", async () => {
    const w = world();
    const other: World = { ...w, tab: memory(), state: { ...w.state } };
    const first = page(w);
    await first.service.addMethod("email");
    await first.service.confirmEmail("b@example.test");
    await first.service.confirmCode("1");
    other.state.url = BACK;
    const second = page(other);
    await second.service.open();
    expect(add(second)).toEqual({ kind: "none" });
    expect(wish(w)).toBeDefined();
    // The shared Clerk session went with the stray return, so the first tab fails rather than adds.
    await first.service.newEmail("new@example.test");
    expect(add(first)).toMatchObject({ kind: "failed", reason: "general" });
    expect(w.clerk.methods.addEmail).not.toHaveBeenCalled();
  });

  it("ends when the device signs out", async () => {
    const w = world();
    const p = page(w);
    await p.service.addMethod("google");
    await p.service.signOut(true);
    expect(add(p)).toEqual({ kind: "none" });
    expect(list(p)).toEqual({ kind: "idle" });
    expect(wish(w)).toBeUndefined();
  });

  it("sends an installed app to the website, loading no Clerk", async () => {
    const w = world();
    const openBrowser = vi.fn(async () => true);
    const p = page(w, {
      publishableKey: undefined,
      app: { site: "https://game.test", openBrowser, now: () => w.state.now },
    });
    await p.service.loadMethods();
    expect(list(p).kind).toBe("ready");
    await p.service.addMethod("discord");
    expect(add(p)).toEqual({ kind: "in-app", adding: "discord", url: PAGE });
    await p.service.openAccountSite();
    expect(openBrowser).toHaveBeenCalledWith(PAGE);
    expect(p.loadClerk).not.toHaveBeenCalled();
  });

  it("routes an add return to the Account page", () => {
    expect(isClerkCallbackSearch("?mc-account=add")).toBe(true);
    expect(isClerkCallbackSearch("?mc-account=other")).toBe(false);
  });
});

const marked = (w: World) => w.storage.map.has(CLERK_SIGN_OUT_STORAGE_KEY);
/** The device signed out, as after "Sign out of this device". */
const signedOut = (w: World) => void w.storage.map.delete(ACCOUNT_SESSION_STORAGE_KEY);

/** The next person at this browser presses Discord: whoever Clerk still holds must not be traded. */
async function nextPersonSignsIn(w: World) {
  signedOut(w);
  w.state.url = PAGE;
  vi.mocked(w.clerk.port.startOAuth).mockImplementation(async () => {
    if (w.clerk.browser.user) throw clerkError("session_exists");
    return "https://provider/discord";
  });
  const next = page(w);
  await next.service.signInWith("discord");
  return next;
}

describe("a Clerk session left from adding a method", () => {
  it("is never traded when a confirm was abandoned at the provider and no mark is left", async () => {
    const w = world();
    const p = page(w);
    await p.service.addMethod("discord");
    await p.service.confirmWith("google");
    // Clerk made the session at the provider, the tab was closed there, and another tab had cleared the mark.
    w.clerk.browser.user = "user_a";
    w.storage.removeItem(CLERK_SIGN_OUT_STORAGE_KEY);
    const next = await nextPersonSignsIn(w);
    expect(w.requests).not.toContain("POST /auth/session");
    expect(w.clerk.browser.user).toBeNull();
    expect(next.goTo).toHaveBeenCalledWith("https://provider/discord");
  });

  it("is marked before a confirm starts, and unmarked only by a sign-out that worked", async () => {
    const w = world();
    const p = page(w);
    await p.service.addMethod("email");
    vi.mocked(w.clerk.methods.emailConfirmStart).mockImplementationOnce(async () => {
      expect(marked(w)).toBe(true);
      return undefined;
    });
    await p.service.confirmEmail("b@example.test");
    await p.service.confirmCode("1");
    vi.mocked(w.clerk.port.signOut).mockRejectedValueOnce(new Error("offline"));
    await p.service.cancelAddMethod();
    expect(wish(w)).toBeUndefined();
    expect(marked(w)).toBe(true);
    const next = await nextPersonSignsIn(w);
    expect(w.clerk.browser.user).toBeNull();
    expect(marked(w)).toBe(false);
    expect(next.goTo).toHaveBeenCalledWith("https://provider/discord");
    expect(w.requests).not.toContain("POST /auth/session");
  });

  it("is ended by signing out of this device, with no SDK loaded yet", async () => {
    const w = world();
    await confirmByProvider(w, "google");
    w.state.url = PAGE;
    const later = page(w);
    await later.service.signOut(true);
    await vi.waitFor(() => expect(marked(w)).toBe(false));
    expect(w.clerk.browser.user).toBeNull();
  });

  it("is ended when the Account page opens, without holding the page up", async () => {
    const w = world();
    signedOut(w);
    w.clerk.browser.user = "user_a";
    w.storage.map.set(CLERK_SIGN_OUT_STORAGE_KEY, "1");
    const p = page(w);
    await p.service.open();
    await vi.waitFor(() => expect(w.clerk.browser.user).toBeNull());
    expect(w.requests).toEqual([]);
  });

  it("asks nothing of Clerk while offline", async () => {
    const w = world();
    w.storage.map.set(CLERK_SIGN_OUT_STORAGE_KEY, "1");
    w.state.online = false;
    const p = page(w);
    await p.service.open();
    await p.service.signOut(true);
    expect(p.loadClerk).not.toHaveBeenCalled();
    expect(marked(w)).toBe(true);
  });

  it("refuses a sign-in rather than trade it", async () => {
    const w = world();
    signedOut(w);
    w.clerk.browser.user = "user_a";
    w.storage.map.set(CLERK_SIGN_OUT_STORAGE_KEY, "1");
    vi.mocked(w.clerk.port.signOut).mockRejectedValue(new Error("no"));
    const p = page(w);
    await p.service.signInWith("discord");
    expect(w.clerk.port.startOAuth).not.toHaveBeenCalled();
    expect(p.service.status()).toMatchObject({ kind: "error", code: "sign-in-incomplete" });
    await p.service.emailStart("a@b.test");
    expect(w.clerk.port.emailStart).not.toHaveBeenCalled();

    w.state.url = `${PAGE}?mc-account=return`;
    const back = page(w);
    await back.service.open();
    expect(w.requests).not.toContain("POST /auth/session");
  });

  it.each(["cancelled", "left"])("is ended when the return is %s while the SDK loads", async (how) => {
    const w = world();
    await confirmByProvider(w, "google");
    w.state.url = BACK;
    let loaded = (): void => undefined;
    const third = page(w, {
      loadClerk: () => new Promise((resolve) => (loaded = () => resolve(w.clerk.port))),
    });
    const opening = third.service.open();
    if (how === "left") third.service.leavePage();
    else void third.service.cancelAddMethod();
    w.state.url = "https://game.test/play";
    // Whatever the cancel does at once is done before the SDK arrives.
    await new Promise((resolve) => setTimeout(resolve, 0));
    loaded();
    await opening;
    await vi.waitFor(() => expect(w.clerk.browser.user).toBeNull());
    expect(marked(w)).toBe(false);
    expect(w.state.url).toBe("https://game.test/play");
  });

  it("is ended when the confirm finishes after it was cancelled", async () => {
    const w = world();
    const first = page(w);
    await first.service.addMethod("google");
    await first.service.confirmWith("google");
    w.state.url = BACK;
    let release = (): void => undefined;
    w.clerk.methods.finishConfirm.mockImplementationOnce(async () => {
      await new Promise<void>((resolve) => (release = resolve));
      w.clerk.browser.user = "user_a";
      return { status: null, error: null };
    });
    const second = page(w);
    const opening = second.service.open();
    await vi.waitFor(() => expect(w.clerk.methods.finishConfirm).toHaveBeenCalled());
    await second.service.cancelAddMethod();
    w.state.url = "https://game.test/play";
    release();
    await opening;
    expect(w.clerk.browser.user).toBeNull();
    expect(w.state.url).toBe("https://game.test/play");
    expect(w.clerk.methods.addExternal).not.toHaveBeenCalled();
  });

  it("is ended after offline on the return, a cancel, and a sign-out", async () => {
    const w = world();
    await confirmByProvider(w, "google");
    w.state.url = BACK;
    w.state.online = false;
    const third = page(w);
    await third.service.open();
    await third.service.cancelAddMethod();
    expect(marked(w)).toBe(true);
    w.state.online = true;
    await third.service.signOut(true);
    await vi.waitFor(() => expect(w.clerk.browser.user).toBeNull());
  });

  it("does not leave later adds working when a sign-out hangs", async () => {
    vi.useFakeTimers();
    try {
      const w = world();
      const p = page(w);
      await p.service.addMethod("email");
      await p.service.confirmEmail("b@example.test");
      vi.mocked(w.clerk.port.signOut).mockImplementationOnce(() => new Promise(() => undefined));
      void p.service.cancelAddMethod();
      await p.service.addMethod("email");
      const confirming = p.service.confirmEmail("b@example.test");
      await vi.advanceTimersByTimeAsync(CLERK_WAIT_MS * 2);
      await confirming;
      expect(add(p).kind).toBe("confirm-code");
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("review fixes", () => {
  it.each([
    [{ status: "unverified", error: "oauth_access_denied" }, "declined"],
    [{ status: "transferable", error: "external_account_not_found" }, "other-account"],
    [{ status: null, error: null }, "other-account"],
  ])("reads a confirm that left no session: %j", async (outcome, reason) => {
    const w = world();
    w.clerk.methods.finishConfirm.mockResolvedValueOnce(outcome);
    const { second } = await confirmByProvider(w, "google");
    expect(add(second)).toMatchObject({ kind: "failed", reason });
  });

  it.each(["verification_expired", "verification_failed"])("asks for a new code on %s", async (code) => {
    const w = world();
    const p = page(w);
    await p.service.addMethod("email");
    await p.service.confirmEmail("b@example.test");
    vi.mocked(w.clerk.port.emailVerify).mockRejectedValueOnce(clerkError(code));
    await p.service.confirmCode("1");
    expect(add(p)).toEqual({ kind: "confirm-code", adding: "email", sentTo: "b@example.test", codeExpired: true });
    await p.service.confirmCode("1");
    await p.service.newEmail("new@example.test");
    w.clerk.verifyEmail.mockRejectedValueOnce(clerkError(code));
    await p.service.newEmailCode("1");
    expect(add(p)).toEqual({ kind: "new-code", adding: "email", sentTo: "new@example.test", codeExpired: true });
  });

  it("checks the user again after taking back the old address", async () => {
    const w = world();
    const p = page(w);
    await p.service.addMethod("email");
    await p.service.confirmEmail("b@example.test");
    await p.service.confirmCode("1");
    await p.service.newEmail("one@example.test");
    w.clerk.removeEmail.mockImplementationOnce(async () => {
      w.clerk.browser.user = "user_b";
      return undefined;
    });
    await p.service.newEmail("two@example.test");
    expect(w.clerk.methods.addEmail).toHaveBeenCalledTimes(1);
    expect(add(p)).toMatchObject({ kind: "failed", reason: "general" });
  });

  /** A removal held until `answer` is called. */
  async function heldRemoval(w: World) {
    const p = page(w);
    await p.service.loadMethods();
    let answer = (_response: Response): void => undefined;
    w.answers.set("DELETE /auth/methods/eac_google1", () => {
      const held = new Promise<Response>((resolve) => (answer = resolve));
      return held as unknown as Response;
    });
    const removing = p.service.removeMethod("eac_google1");
    await vi.waitFor(() => expect(w.requests).toContain("DELETE /auth/methods/eac_google1"));
    return { p, removing, answer: (response: Response) => answer(response) };
  }

  it("does not let a list read beside a removal replace its answer", async () => {
    const w = world();
    const { p, removing, answer } = await heldRemoval(w);
    await p.service.loadMethods();
    expect(list(p)).toMatchObject({ kind: "ready", removing: "eac_google1" });
    answer(json(200, { methods: METHODS.slice(1) }));
    await removing;
    expect(list(p)).toEqual({ kind: "ready", methods: METHODS.slice(1) });
  });

  it("keeps the refusal and reads the list that was asked for meanwhile", async () => {
    const w = world();
    const { p, removing, answer } = await heldRemoval(w);
    await p.service.loadMethods();
    w.answers.set("GET /auth/methods", () => json(200, { methods: METHODS.slice(1) }));
    answer(json(409, { reason: "method-refused" }));
    await removing;
    expect(list(p)).toEqual({ kind: "ready", methods: METHODS.slice(1), problem: "method-refused" });
  });

  it("reads the list again after an unknown outcome, having waited as long as the Worker can take", async () => {
    const timeout = vi.spyOn(AbortSignal, "timeout");
    const w = world();
    const p = page(w);
    await p.service.loadMethods();
    w.answers.set("DELETE /auth/methods/eac_google1", () => json(502, { reason: "upstream" }));
    w.answers.set("GET /auth/methods", () => json(200, { methods: METHODS.slice(1) }));
    timeout.mockClear();
    await p.service.removeMethod("eac_google1");
    expect(list(p)).toEqual({ kind: "ready", methods: METHODS.slice(1), problem: "unreachable" });
    expect(timeout.mock.calls[0]).toEqual([45_000]);
    timeout.mockRestore();
  });
});

describe("the mark across two tabs", () => {
  it("is there when tab A's confirm makes a session, though tab B cleared it while the code was typed", async () => {
    const w = world();
    const other: World = { ...w, tab: memory() };
    const first = page(w);
    await first.service.addMethod("email");
    await first.service.confirmEmail("b@example.test");
    await page(other).service.open();
    await vi.waitFor(() => expect(marked(w)).toBe(false));
    vi.mocked(w.clerk.port.emailVerify).mockImplementationOnce(async () => {
      expect(marked(w)).toBe(true);
      w.clerk.browser.user = "user_a";
    });
    await first.service.confirmCode("1");
    expect(add(first).kind).toBe("new-email");
    expect(marked(w)).toBe(true);
  });

  it("is set again after the code check, should it be cleared while the code was checked", async () => {
    const w = world();
    const first = page(w);
    await first.service.addMethod("email");
    await first.service.confirmEmail("b@example.test");
    vi.mocked(w.clerk.port.emailVerify).mockImplementationOnce(async () => {
      w.storage.removeItem(CLERK_SIGN_OUT_STORAGE_KEY);
      w.clerk.browser.user = "user_a";
    });
    await first.service.confirmCode("1");
    expect(marked(w)).toBe(true);
  });

  it("is set again after a provider's return, should it be cleared while it finished", async () => {
    const w = world();
    const first = page(w);
    await first.service.addMethod("google");
    await first.service.confirmWith("google");
    w.clerk.methods.finishConfirm.mockImplementationOnce(async () => {
      w.storage.removeItem(CLERK_SIGN_OUT_STORAGE_KEY);
      w.clerk.browser.user = "user_a";
      return { status: null, error: null };
    });
    w.state.url = BACK;
    await page(w).service.open();
    expect(w.clerk.methods.addExternal).toHaveBeenCalled();
    expect(marked(w)).toBe(true);
  });

  it("is kept when tab B's sign-out ends after tab A marked again", async () => {
    const w = world();
    const other: World = { ...w, tab: memory() };
    const first = page(w);
    await first.service.addMethod("email");
    await first.service.confirmEmail("b@example.test");
    let ended = (): void => undefined;
    vi.mocked(w.clerk.port.signOut).mockImplementationOnce(() => new Promise<void>((resolve) => (ended = resolve)));
    await page(other).service.open();
    await vi.waitFor(() => expect(w.clerk.port.signOut).toHaveBeenCalledTimes(2));
    await first.service.confirmCode("1");
    ended();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(w.clerk.browser.user).toBe("user_a");
    expect(marked(w)).toBe(true);
  });

  it("is set before a provider's return is finished", async () => {
    const w = world();
    const first = page(w);
    await first.service.addMethod("google");
    await first.service.confirmWith("google");
    w.storage.map.delete(CLERK_SIGN_OUT_STORAGE_KEY);
    w.clerk.methods.finishConfirm.mockImplementationOnce(async () => {
      expect(marked(w)).toBe(true);
      w.clerk.browser.user = "user_a";
      return { status: null, error: null };
    });
    w.state.url = BACK;
    await page(w).service.open();
    expect(w.clerk.methods.finishConfirm).toHaveBeenCalled();
    expect(w.clerk.methods.addExternal).toHaveBeenCalled();
  });
});

describe("a provider's return kept or given up", () => {
  async function offlineReturn() {
    const w = world();
    await confirmByProvider(w, "google");
    w.state.url = `${BACK}&__clerk_status=complete`;
    w.state.online = false;
    const third = page(w);
    await third.service.open();
    expect(add(third)).toMatchObject({ kind: "failed", reason: "offline" });
    w.state.online = true;
    return { w, third };
  }

  it("is finished by adding the same kind again", async () => {
    const { w, third } = await offlineReturn();
    await third.service.addMethod("google");
    expect(add(third)).toEqual({ kind: "added", adding: "google" });
    expect(w.state.url).toBe(PAGE);
  });

  it.each(["add another kind", "cancel", "leave"])("leaves no marker behind on %s", async (how) => {
    const { w, third } = await offlineReturn();
    if (how === "leave") third.service.leavePage();
    else if (how === "cancel") await third.service.cancelAddMethod();
    else await third.service.addMethod("discord");
    expect(w.state.url).toBe(PAGE);
    expect(w.clerk.methods.externalResult).not.toHaveBeenCalled();
  });

  it("starts nothing when the account changed while the old attempt was cleaned up", async () => {
    const w = world();
    const p = page(w);
    await p.service.addMethod("email");
    await p.service.confirmEmail("b@example.test");
    let ended = (): void => undefined;
    vi.mocked(w.clerk.port.signOut).mockImplementationOnce(() => new Promise<void>((resolve) => (ended = resolve)));
    const again = p.service.addMethod("google");
    await vi.waitFor(() => expect(w.clerk.port.signOut).toHaveBeenCalledTimes(2));
    await p.service.signOut(true);
    ended();
    await again;
    expect(add(p)).toEqual({ kind: "none" });
    expect(wish(w)).toBeUndefined();
  });
});

describe("another tab signed in to another account", () => {
  const OTHER = "d".repeat(32);
  const swap = (w: World) => void w.storage.map.set(ACCOUNT_SESSION_STORAGE_KEY, SESSION.replaceAll(ACCOUNT_ID, OTHER));

  it.each([
    ["loadMethods", (p: Page) => p.service.loadMethods()],
    ["removeMethod", (p: Page) => p.service.removeMethod("eac_google1")],
    ["addMethod", (p: Page) => p.service.addMethod("google")],
  ])("is followed by %s, with its devices read", async (_name, call) => {
    const w = world();
    const p = page(w);
    await p.service.loadMethods();
    swap(w);
    await call(p);
    expect(p.service.status()).toMatchObject({ kind: "signed-in", accountId: OTHER });
    await vi.waitFor(() => expect(w.requests).toContain("GET /auth/devices"));
    expect(add(p)).toEqual({ kind: "none" });
  });
});
