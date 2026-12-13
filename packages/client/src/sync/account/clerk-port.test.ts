import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * A stand-in for Clerk 6.50's redirect return, as far as this bug goes: `handleRedirectCallback` ends in `setActive`,
 * which navigates to the after-sign-in URL through `routerPush` when one was given at `load()`, and otherwise through
 * the window, in which case it sees the page unloading and returns before making the session active.
 */
interface LoadOptions {
  routerPush?: (to: string) => unknown;
  routerReplace?: (to: string) => unknown;
}

const windowNavigations: string[] = [];

/** What Clerk answers to a new provider sign-in, and what it was asked. */
const provider = {
  asked: [] as unknown[],
  answer: { status: "unverified" as string, externalVerificationRedirectURL: null as URL | null },
};

vi.mock("@clerk/clerk-js", () => ({
  Clerk: class {
    session: { getToken(): Promise<string | null> } | null = null;
    #options: LoadOptions = {};
    client = {
      signIn: {
        create: async (params: unknown) => {
          provider.asked.push(params);
          return { firstFactorVerification: provider.answer };
        },
      },
    };
    // A development instance adds its browser token to the address the provider returns to.
    buildUrlWithAuth = (to: string) => `${to}&__clerk_db_jwt=dev`;
    async load(options?: LoadOptions) {
      this.#options = options ?? {};
    }
    async handleRedirectCallback(_params: unknown, _navigate: (to: string) => unknown) {
      await this.#setActive("/");
    }
    async #setActive(afterSignInUrl: string) {
      if (!this.#options.routerPush) {
        windowNavigations.push(afterSignInUrl);
        return; // unloading: the session is never made active
      }
      await this.#options.routerPush(afterSignInUrl);
      this.session = { getToken: async () => "clerk-token" };
    }
  },
}));

const { loadClerk } = await import("./clerk-port.js");

describe("loadClerk", () => {
  beforeEach(() => {
    windowNavigations.length = 0;
    provider.asked.length = 0;
    provider.answer = {
      status: "unverified",
      externalVerificationRedirectURL: new URL("https://accounts.test/o/auth"),
    };
  });

  it("answers the provider's address, with Clerk's own return address, and never moves the page", async () => {
    const clerk = await loadClerk("pk_test_x");
    const back = "https://game.test/account?mc-account=return";
    await expect(clerk.startOAuth("oauth_google", back)).resolves.toBe("https://accounts.test/o/auth");
    expect(provider.asked).toEqual([
      { strategy: "oauth_google", redirectUrl: `${back}&__clerk_db_jwt=dev`, actionCompleteRedirectUrl: back },
    ]);
    expect(windowNavigations).toEqual([]);
  });

  it("fails when Clerk gives no address to go to", async () => {
    const clerk = await loadClerk("pk_test_x");
    provider.answer = { status: "unverified", externalVerificationRedirectURL: null };
    await expect(clerk.startOAuth("oauth_discord", "https://game.test/account")).rejects.toThrow();
  });

  it("finishes a provider's return with an active session and never moves the page (#1439)", async () => {
    const clerk = await loadClerk("pk_test_x");
    await clerk.finishRedirect();
    expect(windowNavigations).toEqual([]);
    expect(clerk.session).toBeTruthy();
    await expect(clerk.session!.getToken()).resolves.toBe("clerk-token");
  });
});
