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
  unknownAddress: false,
  declines: false,
};

const callbacks: unknown[] = [];
const signUps = vi.fn();
const destroyed: string[] = [];
const external = (id: string, status: string, code?: string) => ({
  id,
  provider: "google",
  verification: {
    status,
    error: code ? { code } : null,
    externalVerificationRedirectURL: new URL("https://provider.test/add"),
  },
  destroy: async () => void destroyed.push(id),
});
let me: {
  id: string;
  externalAccounts: ReturnType<typeof external>[];
  reload(): Promise<void>;
  createExternalAccount(params: unknown): Promise<ReturnType<typeof external>>;
};

vi.mock("@clerk/clerk-js", () => ({
  Clerk: class {
    session: { getToken(): Promise<string | null> } | null = null;
    #options: LoadOptions = {};
    client = {
      signedInSessions: [] as unknown[],
      fetch: async () => undefined,
      signUp: { create: signUps },
      signIn: {
        firstFactorVerification: null as { status: string; error: { code: string } } | null,
        create: async (params: unknown) => {
          provider.asked.push(params);
          if (provider.unknownAddress) throw { errors: [{ code: "form_identifier_not_found" }] };
          return { firstFactorVerification: provider.answer };
        },
      },
    };
    // A development instance adds its browser token to the address the provider returns to.
    buildUrlWithAuth = (to: string) => `${to}&__clerk_db_jwt=dev`;
    get user() {
      return me;
    }
    async load(options?: LoadOptions) {
      this.#options = options ?? {};
    }
    async handleRedirectCallback(params: unknown, _navigate: (to: string) => unknown) {
      callbacks.push(params);
      if (provider.declines) {
        this.client.signIn.firstFactorVerification = { status: "unverified", error: { code: "oauth_access_denied" } };
        return;
      }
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

describe("loadClerk's sign-in method calls", () => {
  beforeEach(() => {
    provider.unknownAddress = false;
    destroyed.length = 0;
    callbacks.length = 0;
    me = {
      id: "user_a",
      externalAccounts: [external("eac_done", "verified"), external("eac_left", "unverified")],
      reload: async () => undefined,
      createExternalAccount: async () => external("eac_new", "unverified"),
    };
  });

  it("never signs up while confirming", async () => {
    const methods = (await loadClerk("pk_test_x")).methods!;
    provider.unknownAddress = true;
    await expect(methods.emailConfirmStart("who@example.test")).rejects.toMatchObject({
      errors: [{ code: "form_identifier_not_found" }],
    });
    expect(signUps).not.toHaveBeenCalled();
    await methods.finishConfirm();
    expect(callbacks).toEqual([{ transferable: false }]);
  });

  it("clears an unfinished attempt only when it is in the way", async () => {
    const methods = (await loadClerk("pk_test_x")).methods!;
    const back = "https://game.test/account?mc-account=add";
    const answer = { id: "eac_new", url: "https://provider.test/add" };
    await expect(methods.addExternal("oauth_google", back)).resolves.toEqual(answer);
    expect(destroyed).toEqual([]);
    me.createExternalAccount = async () => {
      if (destroyed.length === 0) throw { errors: [{ code: "external_account_exists" }] };
      return external("eac_new", "unverified");
    };
    await expect(methods.addExternal("oauth_google", back)).resolves.toEqual(answer);
    expect(destroyed).toEqual(["eac_left"]);
  });

  it("never destroys an account whose verification is missing", async () => {
    const methods = (await loadClerk("pk_test_x")).methods!;
    me.externalAccounts.push({ ...external("eac_bare", "unverified"), verification: null as never });
    await expect(methods.externalResult("eac_bare")).resolves.toEqual({ added: false, code: null });
    expect(destroyed).toEqual([]);
  });

  it("reports a declined confirm, which Clerk does not throw", async () => {
    const methods = (await loadClerk("pk_test_x")).methods!;
    provider.declines = true;
    await expect(methods.finishConfirm()).resolves.toEqual({ status: "unverified", error: "oauth_access_denied" });
    provider.declines = false;
  });

  it("removes a cancelled address only while it is this attempt's and still unverified", async () => {
    let status: string | null = "unverified";
    const email = {
      emailAddress: "new@example.test",
      verification: { status: "unverified" },
      prepareVerification: async () => undefined,
      reload: async () => ({ verification: { status }, destroy: async () => void destroyed.push("idn_new") }),
    };
    let made = 0;
    Object.assign(me, { emailAddresses: [], createEmailAddress: async () => (made++, email) });
    const added = await (await loadClerk("pk_test_x")).methods!.addEmail("New@example.test");
    status = "verified";
    await added.remove();
    expect(destroyed).toEqual([]);
    status = null;
    await added.remove();
    expect(destroyed).toEqual([]);
    status = "unverified";
    await added.remove();
    expect(destroyed).toEqual(["idn_new"]);
    // One that was there before the attempt stays.
    Object.assign(me, { emailAddresses: [email] });
    await (await (await loadClerk("pk_test_x")).methods!.addEmail("new@example.test")).remove();
    expect([made, destroyed]).toEqual([1, ["idn_new"]]);
  });

  it("reads the added account's result, taking a failed one back off the user", async () => {
    const methods = (await loadClerk("pk_test_x")).methods!;
    await expect(methods.externalResult("eac_done")).resolves.toEqual({ added: true });
    me.externalAccounts.push(external("eac_taken", "unverified", "external_account_exists"));
    await expect(methods.externalResult("eac_taken")).resolves.toEqual({
      added: false,
      code: "external_account_exists",
    });
    expect(destroyed).toEqual(["eac_taken"]);
  });
});
