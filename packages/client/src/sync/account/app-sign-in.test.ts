import { describe, expect, it, vi } from "vitest";
import { handleRequest, type HandlerDeps } from "@mc/sync-worker/handler";
import { makeEnv } from "@mc/sync-worker/test-support";
import { gameFragmentOf } from "../../platform/app-links.js";
import type { AccountStatus } from "../../shared/stores/account.store.types.js";
import { SYNC_CODE_STORAGE_KEY } from "../sync-credentials.js";
import { AccountService, type AppSignInDeps } from "./account-service.js";
import { ACCOUNT_SESSION_STORAGE_KEY, loadAccountSession } from "./account-session.js";
import { APP_SIGN_IN_STORAGE_KEY, APP_SIGN_IN_WAIT_MS } from "./app-sign-in.js";
import type { ClerkPort } from "./clerk-port.js";

/**
 * An installed app signing in through the website (issue #1482), both halves over the real Worker routes: the app's
 * service with no Clerk, the website's with a Clerk that answers for `user_a`.
 */
const SITE = "https://game.test/";
const RECOVERY_CODE = "ABCDEFGHJKMNPQRSTUVWXYZ23";

function memoryStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
    map,
  };
}

function world() {
  const clock = { now: 1_000_000 };
  const env = makeEnv({
    ACCOUNTS_ENABLED: "true",
    ACCOUNT_KEY_SECRET: "s".repeat(40),
    CLERK_ISSUER: "https://clerk.example.test",
    CLERK_AUTHORIZED_PARTIES: "https://game.test",
  });
  const deps: HandlerDeps = {
    now: () => clock.now,
    randomBytes: (n) => crypto.getRandomValues(new Uint8Array(n)),
    fetch: async () => new Response(null),
    verifyClerkToken: async () => ({ ok: true, userId: "user_a", sessionId: "sess_1" }),
  };
  const fetchFn = vi.fn((input: RequestInfo | URL, init?: RequestInit) =>
    handleRequest(new Request(String(input), init), env, deps),
  );

  /** One device: its own storage, address and sync link. */
  const device = (options: { app?: Partial<AppSignInDeps>; url?: string; stored?: Record<string, string> }) => {
    const storage = memoryStorage(options.stored);
    const state = { online: true, url: options.url ?? "https://localhost/account" };
    const opened: string[] = [];
    const linkAccount = vi.fn(async () => "linked" as const);
    const clerkSignOut = vi.fn(async () => undefined);
    const clerk: ClerkPort = {
      session: { getToken: async () => "clerk-jwt" },
      startOAuth: vi.fn(async () => "https://provider.test/sign-in"),
      finishRedirect: vi.fn(async () => undefined),
      emailStart: vi.fn(async () => undefined),
      emailVerify: vi.fn(async () => undefined),
      signOut: clerkSignOut,
    };
    const loadClerk = vi.fn(async () => clerk);
    const make = () =>
      new AccountService({
        storage,
        sync: {
          hasRecoveryLink: () => storage.map.has(SYNC_CODE_STORAGE_KEY),
          recoveryCode: () => null,
          accountJoinPreview: async () => ({ ok: true, question: null }),
          replaceWithAccount: async () => ({ ok: true }),
          linkAccount,
          unlinkAccount: async () => undefined,
        },
        baseUrl: () => "https://sync.test",
        fetch: fetchFn as unknown as typeof fetch,
        publishableKey: options.app ? undefined : "pk_test",
        loadClerk,
        isOnline: () => state.online,
        device: () => ({ platform: options.app ? "android" : "web", name: options.app ? "App" : "Browser" }),
        currentUrl: () => state.url,
        replaceUrl: (url) => void (state.url = url),
        goTo: () => undefined,
        ...(options.app
          ? {
              app: {
                site: SITE,
                openBrowser: async (url) => opened.push(url) > 0,
                now: () => clock.now,
                ...options.app,
              },
            }
          : {}),
      });
    return { storage, state, opened, linkAccount, loadClerk, clerkSignOut, make };
  };

  const app = (options: { app?: Partial<AppSignInDeps>; stored?: Record<string, string> } = {}) =>
    device({ ...options, app: options.app ?? {} });

  /** The website's half: opens the address the app opened, signs in by email, and answers where that ends. */
  const signInOnSite = async (url: string, stored?: Record<string, string>) => {
    const browser = device({ url, ...(stored ? { stored } : {}) });
    const service = browser.make();
    await service.open();
    await service.emailStart("me@example.com");
    await service.emailVerify("123456");
    return { ...browser, service, status: service.status() };
  };
  return { clock, env, fetchFn, app, signInOnSite, device };
}

const codeOf = (status: AccountStatus): { code: string; link: string } => {
  if (status.kind !== "app-code") throw new Error(`expected a code, got ${JSON.stringify(status)}`);
  return status;
};

describe("signing in from an installed app", () => {
  it("opens the website with the challenge and no secret, then signs in with the typed code", async () => {
    const w = world();
    const app = w.app();
    const service = app.make();
    await service.open();
    expect(service.inApp()).toBe(true);
    expect(service.status()).toEqual({ kind: "signed-out" });

    await service.signInInBrowser();
    expect(service.status()).toEqual({ kind: "app-waiting" });
    const url = new URL(app.opened[0]!);
    expect(url.origin + url.pathname).toBe("https://game.test/account");
    const { verifier } = JSON.parse(app.storage.map.get(APP_SIGN_IN_STORAGE_KEY)!) as { verifier: string };
    expect(url.href).not.toContain(verifier);

    const site = await w.signInOnSite(url.href);
    const { code } = codeOf(site.status);
    await service.redeemAppCode(`${code.slice(0, 4).toLowerCase()}-${code.slice(4)}`);
    expect(service.status().kind).toBe("signed-in");
    expect(app.linkAccount).toHaveBeenCalledTimes(1);
    expect(app.storage.map.has(APP_SIGN_IN_STORAGE_KEY)).toBe(false);
    expect(app.loadClerk).not.toHaveBeenCalled();
  });

  it("comes back by the link, also when the app was closed meanwhile", async () => {
    const w = world();
    const app = w.app();
    await app.make().signInInBrowser();
    const { link } = codeOf((await w.signInOnSite(app.opened[0]!)).status);

    app.state.url = `https://localhost/account${gameFragmentOf(link)}`;
    const restarted = app.make();
    await restarted.open();
    expect(restarted.status().kind).toBe("signed-in");
    expect(app.state.url).toBe("https://localhost/account");
  });

  it("leaves the website's own sign-in, saves and recovery code alone", async () => {
    const w = world();
    const app = w.app();
    await app.make().signInInBrowser();
    const site = await w.signInOnSite(app.opened[0]!, { [SYNC_CODE_STORAGE_KEY]: RECOVERY_CODE });
    codeOf(site.status);
    expect(site.storage.map.has(ACCOUNT_SESSION_STORAGE_KEY)).toBe(false);
    expect(site.storage.map.get(SYNC_CODE_STORAGE_KEY)).toBe(RECOVERY_CODE);
    expect(site.linkAccount).not.toHaveBeenCalled();
    expect(site.clerkSignOut).toHaveBeenCalled();

    site.service.leavePage();
    expect(site.state.url).toBe("https://game.test/account");
    expect(site.service.status()).toEqual({ kind: "signed-out" });
  });

  it("asks before replacing this device's recovery code", async () => {
    const w = world();
    const app = w.app({ stored: { [SYNC_CODE_STORAGE_KEY]: RECOVERY_CODE } });
    const service = app.make();
    await service.signInInBrowser();
    const { code } = codeOf((await w.signInOnSite(app.opened[0]!)).status);
    await service.redeemAppCode(code);
    expect(service.status()).toEqual({ kind: "recovery-link" });
    expect(loadAccountSession(app.storage)).toBeNull();
    await service.resolveRecoveryLink(true);
    expect(service.status().kind).toBe("signed-in");
  });

  it("refuses a wrong code, goes back to waiting, and still takes the right one", async () => {
    const w = world();
    const app = w.app();
    const service = app.make();
    await service.signInInBrowser();
    const { code } = codeOf((await w.signInOnSite(app.opened[0]!)).status);
    await service.redeemAppCode(code === "22222222" ? "33333333" : "22222222");
    expect(service.status()).toMatchObject({ kind: "error", code: "app-code-refused" });
    await service.open();
    expect(service.status()).toEqual({ kind: "app-waiting" });
    await service.redeemAppCode(code);
    expect(service.status().kind).toBe("signed-in");
  });

  it("answers a code that can't be one itself, without a request", async () => {
    const w = world();
    const service = w.app().make();
    await service.signInInBrowser();
    // Too short, and the letters the code leaves out because they read like digits.
    for (const typed of ["123", "ABCD-EFGO", "ABCD-EFG1"]) {
      await service.redeemAppCode(typed);
      expect(service.status(), typed).toMatchObject({ kind: "error", code: "app-code-refused" });
    }
    expect(w.fetchFn).not.toHaveBeenCalled();
  });

  it("refuses a link this app never asked for, without a request", async () => {
    const w = world();
    const app = w.app();
    app.state.url = "https://localhost/account#account=ABCDEFGH";
    const service = app.make();
    await service.open();
    expect(service.status()).toMatchObject({ kind: "error", code: "app-code-refused" });
    expect(app.state.url).toBe("https://localhost/account");
    expect(w.fetchFn).not.toHaveBeenCalled();
    await service.open();
    expect(service.status()).toEqual({ kind: "signed-out" });
  });

  it("keeps the link's code while offline and redeems it once back online", async () => {
    const w = world();
    const app = w.app();
    const service = app.make();
    await service.signInInBrowser();
    const { code } = codeOf((await w.signInOnSite(app.opened[0]!)).status);
    app.state.url = `https://localhost/account#account=${code}`;
    app.state.online = false;
    await service.open();
    expect(service.status()).toEqual({ kind: "offline" });
    // Off the address meanwhile, where a reload of a game would come back to this page for it.
    expect(app.state.url).toBe("https://localhost/account");
    app.state.online = true;
    await service.open();
    expect(service.status().kind).toBe("signed-in");
  });

  it("takes an app's code off the website's address, where nothing can use it", async () => {
    const w = world();
    const browser = w.device({ url: `${SITE}account#account=ABCD2345` });
    const service = browser.make();
    await service.open();
    expect(browser.state.url).toBe(`${SITE}account`);
    expect(service.status()).toEqual({ kind: "signed-out" });
    expect(w.fetchFn).not.toHaveBeenCalled();
  });

  it("redeems the same code again when the request never got an answer, by Try again or the link", async () => {
    const w = world();
    const taken = new Map<string, string>();
    vi.stubGlobal("sessionStorage", {
      getItem: (key: string) => taken.get(key) ?? null,
      setItem: (key: string, value: string) => void taken.set(key, value),
      removeItem: (key: string) => void taken.delete(key),
    });
    try {
      const app = w.app();
      const service = app.make();
      await service.signInInBrowser();
      const { code } = codeOf((await w.signInOnSite(app.opened[0]!)).status);
      app.state.url = `https://localhost/account#account=${code}`;
      let drop = (_reason: Error): void => undefined;
      w.fetchFn.mockImplementationOnce(() => new Promise((_, reject) => (drop = reject)));
      const opening = service.open();
      await vi.waitFor(() => expect(service.busy()).toBe(true));
      // While it is being redeemed, the same link is passed over; once it failed, the link works again.
      await vi.waitFor(() => expect([...taken.values()]).toEqual([code]));
      drop(new TypeError("no network"));
      await opening;
      expect(service.status()).toMatchObject({ kind: "error", code: "unreachable" });
      expect(taken.size).toBe(0);
      expect(app.state.url).toBe("https://localhost/account");
      await service.open();
      expect(service.status().kind).toBe("signed-in");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("says a refused code's limit is the hourly one, not tomorrow's", async () => {
    const w = world();
    const app = w.app();
    const service = app.make();
    await service.signInInBrowser();
    const { code } = codeOf((await w.signInOnSite(app.opened[0]!)).status);
    w.fetchFn.mockResolvedValueOnce(
      new Response(JSON.stringify({ reason: "rate-limited", error: "Too many requests." }), { status: 429 }),
    );
    await service.redeemAppCode(code);
    expect(service.status()).toMatchObject({ kind: "error", code: "request-limit" });
    // The limit comes before the code is looked at: Try again still has it.
    await service.open();
    expect(service.status().kind).toBe("signed-in");
  });

  it("lets Cancel go of a link's code being redeemed, so the next sign-in starts at once", async () => {
    const w = world();
    const app = w.app();
    const service = app.make();
    await service.signInInBrowser();
    app.state.url = "https://localhost/account#account=ABCD2345";
    w.fetchFn.mockImplementationOnce(() => new Promise(() => undefined));
    void service.open();
    await vi.waitFor(() => expect(w.fetchFn).toHaveBeenCalled());
    service.cancelSignIn();
    expect(service.busy()).toBe(false);
    await service.signInInBrowser();
    expect(app.opened).toHaveLength(2);
    expect(service.status()).toEqual({ kind: "app-waiting" });
  });

  it("stops waiting on Cancel: the code no longer signs this app in", async () => {
    const w = world();
    const app = w.app();
    const service = app.make();
    await service.signInInBrowser();
    const { code } = codeOf((await w.signInOnSite(app.opened[0]!)).status);
    service.cancelSignIn();
    expect(service.status()).toEqual({ kind: "signed-out" });
    await service.redeemAppCode(code);
    expect(service.status()).toMatchObject({ kind: "error", code: "app-code-refused" });
  });

  it("forgets a sign-in left for long", async () => {
    const w = world();
    const app = w.app();
    await app.make().signInInBrowser();
    w.clock.now += APP_SIGN_IN_WAIT_MS;
    const later = app.make();
    await later.open();
    expect(later.status()).toEqual({ kind: "signed-out" });
  });

  it("says so when the browser won't open, and reads offline with no network", async () => {
    const w = world();
    const app = w.app({ app: { openBrowser: async () => false } });
    const service = app.make();
    await service.signInInBrowser();
    expect(service.status()).toMatchObject({ kind: "error", code: "browser-blocked" });
    app.state.online = false;
    await service.signInInBrowser();
    expect(service.status()).toEqual({ kind: "offline" });
  });

  it.each(["a provider's return", "a provider press", "an email"])(
    "signs the browser itself in nowhere when the app's page is left while Clerk loads for %s",
    async (how) => {
      const w = world();
      const app = w.app();
      await app.make().signInInBrowser();
      const back = how === "a provider's return";
      const browser = w.device({ url: app.opened[0]! + (back ? "&mc-account=return" : "") });
      let load = (): void => undefined;
      const clerk = await browser.loadClerk();
      browser.loadClerk.mockImplementationOnce(
        () => new Promise((resolve) => (load = () => resolve(clerk))) as ReturnType<typeof browser.loadClerk>,
      );
      const service = browser.make();
      const work = back
        ? service.open()
        : how === "an email"
          ? service.emailStart("me@example.com")
          : service.signInWith("google");
      service.leavePage();
      load();
      await work;
      expect(service.status()).toEqual({ kind: "signed-out" });
      expect(clerk.startOAuth).not.toHaveBeenCalled();
      expect(clerk.emailStart).not.toHaveBeenCalled();
      expect(browser.storage.map.has(ACCOUNT_SESSION_STORAGE_KEY)).toBe(false);
      expect(browser.linkAccount).not.toHaveBeenCalled();
      expect(w.fetchFn).not.toHaveBeenCalled();
    },
  );

  it("is the browser's own page again at once when a signed-in browser leaves the app's sign-in", async () => {
    const w = world();
    const browser = w.device({ url: `${SITE}account` });
    const own = browser.make();
    await own.emailStart("me@example.com");
    await own.emailVerify("123456");
    const app = w.app();
    await app.make().signInInBrowser();
    browser.state.url = `${app.opened[0]!}&mc-account=return`;
    browser.loadClerk.mockImplementationOnce(() => new Promise(() => undefined));
    const forApp = browser.make();
    void forApp.open();
    expect(forApp.busy()).toBe(true);
    forApp.leavePage();
    expect(forApp.busy()).toBe(false);
    await forApp.open();
    const status = forApp.status();
    expect(status.kind === "signed-in" && status.devices).toHaveLength(1);
  });

  it("shows the app's sign-in on the website even where the browser is signed in itself", async () => {
    const w = world();
    const first = w.device({ url: `${SITE}account` });
    const own = first.make();
    await own.emailStart("me@example.com");
    await own.emailVerify("123456");
    expect(own.status().kind).toBe("signed-in");

    const app = w.app();
    await app.make().signInInBrowser();
    first.state.url = app.opened[0]!;
    const forApp = first.make();
    await forApp.open();
    expect(forApp.status()).toEqual({ kind: "signed-out" });
    expect(forApp.forApp()).toBe(true);
    // Its own session ending meanwhile (signed out elsewhere) leaves the app's sign-in on the page.
    await forApp.signInWith("google");
    await forApp.signOut(true, loadAccountSession(first.storage)!.token);
    expect(forApp.status()).toEqual({ kind: "signing-in", method: "google" });
    forApp.leavePage();
    expect(forApp.status()).toEqual({ kind: "signed-out" });
  });
});
