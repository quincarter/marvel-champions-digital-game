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

vi.mock("@clerk/clerk-js", () => ({
  Clerk: class {
    session: { getToken(): Promise<string | null> } | null = null;
    #options: LoadOptions = {};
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
  });

  it("finishes a provider's return with an active session and never moves the page (#1439)", async () => {
    const clerk = await loadClerk("pk_test_x");
    await clerk.finishRedirect();
    expect(windowNavigations).toEqual([]);
    expect(clerk.session).toBeTruthy();
    await expect(clerk.session!.getToken()).resolves.toBe("clerk-token");
  });
});
