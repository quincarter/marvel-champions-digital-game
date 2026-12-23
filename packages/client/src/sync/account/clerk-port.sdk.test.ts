// @vitest-environment happy-dom
/**
 * `signOut` against the real `@clerk/clerk-js`, with Clerk's server stubbed at `fetch`: the SDK's own `signOut()`
 * resolves in all three of these with the session still alive on the server.
 */
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { AccountService, type AccountServiceDeps } from "./account-service.js";
import { loadClerk } from "./clerk-port.js";

const server = { signedIn: false, down: null as string | null };
const calls: string[] = [];

const user = {
  object: "user",
  id: "user_a",
  email_addresses: [],
  external_accounts: [],
  phone_numbers: [],
  web3_wallets: [],
};
const session = () => ({
  object: "session",
  id: "sess_1",
  status: "active",
  expire_at: Date.now() + 1e7,
  abandon_at: Date.now() + 1e7,
  last_active_at: Date.now(),
  user,
  public_user_data: {},
  last_active_token: null,
});
const client = () => ({
  object: "client",
  id: "client_1",
  sessions: server.signedIn ? [session()] : [],
  sign_in: null,
  sign_up: null,
  last_active_session_id: server.signedIn ? "sess_1" : null,
});

beforeAll(() => {
  // The SDK polls for tokens for as long as a session is loaded, and nothing here can stop it: its timers would go on
  // past the end of this file, where `window` is gone. It asks for this lock before each poll, and never gets it.
  vi.stubGlobal("isSecureContext", true);
  Object.defineProperty(navigator, "locks", { configurable: true, value: { request: () => new Promise(() => {}) } });
  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const method = url.searchParams.get("_method") ?? init.method ?? "GET";
    const call = `${method} ${url.pathname}`;
    calls.push(call);
    if (server.down !== null && call.startsWith(server.down)) throw new TypeError("Failed to fetch");
    if (url.pathname.endsWith("/environment")) {
      return Response.json({
        object: "environment",
        auth_config: {},
        display_config: { instance_environment_type: "production" },
        user_settings: { attributes: {}, social: {}, sign_up: {}, sign_in: {} },
        organization_settings: {},
        maintenance_mode: false,
      });
    }
    if (method === "DELETE") server.signedIn = false;
    if (url.pathname.endsWith("/sign_ins")) {
      // Single-session mode: the server refuses a sign-in while it holds a session.
      if (server.signedIn) {
        const errors = [{ code: "session_exists", message: "You're already signed in.", long_message: "" }];
        return Response.json({ errors }, { status: 400 });
      }
      const verification = { status: "unverified", external_verification_redirect_url: "https://provider.test/go" };
      const signIn = {
        object: "sign_in",
        id: "sia_1",
        status: "needs_first_factor",
        first_factor_verification: verification,
      };
      return Response.json({ response: signIn, client: null });
    }
    if (url.pathname.includes("/tokens")) return Response.json({ object: "token", jwt: "a.b.c" });
    return Response.json({ response: client(), client: null });
  });
});

beforeEach(() => {
  server.down = null;
  calls.length = 0;
});

const load = () => loadClerk(`pk_live_${btoa("clerk.example.test$")}`);
const DELETE = "DELETE /v1/client/sessions";

describe("signOut against the real SDK", { timeout: 30_000 }, () => {
  it("throws when the sign-out request fails on the network", async () => {
    server.signedIn = true;
    const clerk = await load();
    server.down = "DELETE";
    await expect(clerk.signOut()).rejects.toThrow();
    server.down = null;
    await clerk.signOut();
    expect(server.signedIn).toBe(false);
  });

  it("ends a session this tab's copy never saw, another tab having confirmed", async () => {
    server.signedIn = false;
    const clerk = await load();
    server.signedIn = true;
    calls.length = 0;
    await clerk.signOut();
    expect(calls).toContain(DELETE);
    expect(server.signedIn).toBe(false);
  });

  it("can start a provider sign-in again at once, on the same copy", async () => {
    server.signedIn = true;
    const clerk = await load();
    await clerk.signOut();
    await expect(clerk.startOAuth("oauth_discord", "https://game.test/account")).resolves.toBe(
      "https://provider.test/go",
    );
  });

  it.each(["google", "email"] as const)(
    "ends a session this tab's copy never saw when the %s press meets it",
    async (how) => {
      server.signedIn = false;
      const clerk = await load();
      // Signed in on the server since: an email code reached Clerk and its answer was lost.
      server.signedIn = true;
      expect(clerk.session).toBeFalsy();
      const goTo = vi.fn();
      const values = new Map<string, string>();
      const service = new AccountService({
        storage: {
          getItem: (k) => values.get(k) ?? null,
          setItem: (k, v) => void values.set(k, v),
          removeItem: (k) => void values.delete(k),
        },
        sync: {} as AccountServiceDeps["sync"],
        baseUrl: () => "https://sync.test",
        publishableKey: "pk_test",
        loadClerk: async () => clerk,
        fetch: vi.fn(),
        isOnline: () => true,
        device: () => ({ platform: "web", name: "Test" }),
        currentUrl: () => "https://game.test/account",
        replaceUrl: () => undefined,
        goTo,
        clearLocalData: async () => undefined,
      });
      await (how === "google" ? service.signInWith("google") : service.emailStart("me@example.com"));
      expect(calls).toContain(DELETE);
      if (how === "google") expect(goTo).toHaveBeenCalledWith("https://provider.test/go");
      else expect(calls.filter((call) => call === "POST /v1/client/sign_ins")).toHaveLength(2);
      expect(service.status().kind).toBe("signing-in");
    },
  );

  it("does not resolve with a session left when the client request failed during load", async () => {
    server.signedIn = true;
    server.down = "GET /v1/client";
    const clerk = await load().catch(() => null);
    // Either there is no port (the mark is kept), or its sign-out fails while the server can't be read.
    if (clerk) await expect(clerk.signOut()).rejects.toThrow();
    server.down = null;
    if (clerk) await clerk.signOut();
    expect(server.signedIn).toBe(clerk === null);
  });
});
