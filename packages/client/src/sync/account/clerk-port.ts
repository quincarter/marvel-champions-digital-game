/**
 * The small slice of Clerk's browser SDK (`@clerk/clerk-js`, headless: our own screens, no Clerk widgets) the account
 * service uses, so the service and its tests never import the SDK. `loadClerk` is the only place it is imported, and
 * only when it is called: the SDK is a dynamic import that no start-up path reaches (accounts are optional and the app
 * runs fully signed out and offline).
 */

/** The OAuth providers behind the buttons. */
export type OAuthStrategy = "oauth_google" | "oauth_discord";

/** What the service needs from a sign-in or sign-up attempt. */
export interface ClerkAttempt {
  readonly status: string | null;
  readonly createdSessionId: string | null;
}

export interface ClerkPort {
  /** The active Clerk session, when a sign-in has completed. */
  readonly session: { getToken(): Promise<string | null> } | null | undefined;
  /**
   * Starts a provider sign-in that returns to `returnUrl` and answers the provider's address. It never navigates: the
   * service sends the browser there, unless the player has left the sign-in meanwhile.
   */
  startOAuth(strategy: OAuthStrategy, returnUrl: string): Promise<string>;
  /** Completes a provider redirect when the page was opened by one; never navigates. */
  finishRedirect(): Promise<void>;
  /** Sends the sign-in code (an existing account) or the sign-up code (a new address). */
  emailStart(address: string): Promise<void>;
  /** Checks the typed code and makes the session active. */
  emailVerify(code: string): Promise<void>;
  /**
   * Ends the Clerk session (the browser's Clerk cookies); our device session is separate. Resolves only when Clerk's
   * server then says no session is left, and throws otherwise.
   */
  signOut(): Promise<void>;
  /** What adding a sign-in method needs (`sign-in-methods.ts`); the real loader always has it. */
  readonly methods?: ClerkMethodsPort;
}

/** A new email address waiting for its code. */
export interface ClerkNewEmail {
  verify(code: string): Promise<void>;
  /** Takes the address back off the user (the player cancelled); one verified meanwhile is left alone. */
  remove(): Promise<void>;
}

/** What became of an added provider account, read after the player comes back from the provider. */
export type ClerkExternalResult = { readonly added: true } | { readonly added: false; readonly code: string | null };

/** The provider sign-in's first factor after its return: Clerk reports a refusal here rather than throwing. */
export interface ClerkConfirmResult {
  readonly status: string | null;
  readonly error: string | null;
}

/** An attempt Clerk says is unfinished. Anything else, a missing verification too, is never destroyed. */
const unfinished = (status: string | null | undefined): boolean =>
  status === "unverified" || status === "failed" || status === "expired";

/**
 * Confirming the player with a way they already have, and adding one. Errors thrown are Clerk's (`errors[0].code`).
 * Nothing here removes a method the user has verified: removal is the Worker's alone (`DELETE /auth/methods/<id>`),
 * which knows what would be left. What is destroyed here is only an unfinished attempt, checked afresh first.
 */
export interface ClerkMethodsPort {
  /** The Clerk user of the active session, or null. */
  readonly userId: string | null;
  /** Sends the sign-in code to an existing account's address. Never signs up: an unknown address throws. */
  emailConfirmStart(address: string): Promise<void>;
  /** Completes a provider sign-in's return without letting an unknown provider account become a sign-up. */
  finishConfirm(): Promise<ClerkConfirmResult>;
  /** Starts adding a provider account to the active user; answers its id and the provider's address. */
  addExternal(strategy: OAuthStrategy, returnUrl: string): Promise<{ readonly id: string; readonly url: string }>;
  externalResult(id: string): Promise<ClerkExternalResult>;
  addEmail(address: string): Promise<ClerkNewEmail>;
}

export type ClerkLoader = (publishableKey: string) => Promise<ClerkPort>;

/** Clerk's "no such identifier" code: the address has no account yet, so the same email path becomes a sign-up. */
const NOT_FOUND = "form_identifier_not_found";

const errorCode = (error: unknown): string | undefined =>
  (error as { errors?: { code?: string }[] } | null)?.errors?.[0]?.code;

/**
 * The SDK never moves the page: the app owns the address. Without routers of our own, Clerk's `setActive` (which
 * `handleRedirectCallback` calls once a provider's return completes a sign-in or sign-up) sends the window to its
 * after-sign-in URL ("/" by default), sees the page unloading and returns without making the new session active, so the
 * Account page found no session and said "Sign-in did not finish" (beta, 2026-12-11). With these no-op routers a
 * same-origin navigation does nothing, `setActive` finishes, and the page strips the return marker itself.
 */
export const CLERK_LOAD_OPTIONS = {
  routerPush: () => undefined,
  routerReplace: () => undefined,
  // Without this a failed request can resolve as null, and a sign-out that never reached Clerk would read as done.
  experimental: { rethrowOfflineNetworkErrors: true },
} as const;

/** Loads the real SDK. Called only from `AccountService.open()`, and only with a publishable key. */
export const loadClerk: ClerkLoader = async (publishableKey) => {
  const { Clerk } = await import("@clerk/clerk-js");
  const clerk = new Clerk(publishableKey);
  await clerk.load(CLERK_LOAD_OPTIONS);
  /** Which email attempt is waiting for its code. */
  let pending: "sign-in" | "sign-up" | null = null;

  const activate = async (attempt: ClerkAttempt): Promise<void> => {
    if (attempt.status !== "complete" || !attempt.createdSessionId) throw new Error("The code was not accepted.");
    await clerk.setActive({ session: attempt.createdSessionId });
  };

  const user = () => {
    if (!clerk.user) throw new Error("Not signed in.");
    return clerk.user;
  };
  const clerkError = (code: string) => Object.assign(new Error(code), { errors: [{ code }] });

  const methods: ClerkMethodsPort = {
    get userId() {
      return clerk.user?.id ?? null;
    },
    async emailConfirmStart(address) {
      const client = clerk.client;
      if (!client) throw new Error("Sign-in is not ready.");
      await client.signIn.create({ strategy: "email_code", identifier: address });
      pending = "sign-in";
    },
    async finishConfirm() {
      await clerk.handleRedirectCallback({ transferable: false }, async () => undefined);
      const factor = clerk.client?.signIn.firstFactorVerification;
      return { status: factor?.status ?? null, error: factor?.error?.code ?? null };
    },
    async addExternal(strategy, returnUrl) {
      const me = user();
      const provider = strategy.replace(/^oauth_/, "");
      const create = () => me.createExternalAccount({ strategy, redirectUrl: clerk.buildUrlWithAuth(returnUrl) });
      let account;
      try {
        account = await create();
      } catch (error) {
        if (errorCode(error) !== "external_account_exists") throw error;
        // An attempt left unfinished refuses the next one as already there: cleared only when it is in the way.
        await me.reload();
        const left = me.externalAccounts.filter((a) => a.provider === provider && unfinished(a.verification?.status));
        if (left.length === 0) throw error;
        for (const stale of left) await stale.destroy().catch(() => undefined);
        account = await create();
      }
      const address = account.verification?.externalVerificationRedirectURL;
      if (!address) throw new Error("Adding did not start.");
      return { id: account.id, url: address.href };
    },
    async externalResult(id) {
      await user().reload();
      const account = user().externalAccounts.find((candidate) => candidate.id === id);
      if (account?.verification?.status === "verified") return { added: true };
      const code = account?.verification?.error?.code ?? null;
      if (unfinished(account?.verification?.status)) await account!.destroy().catch(() => undefined);
      return { added: false, code };
    },
    async addEmail(address) {
      const me = user();
      const existing = me.emailAddresses.find((e) => e.emailAddress.toLowerCase() === address.toLowerCase());
      if (existing?.verification.status === "verified") throw clerkError("form_identifier_exists");
      const email = existing ?? (await me.createEmailAddress({ email: address }));
      const remove = async () => {
        // An address that was there before this attempt stays. Read again first: a verified one is a way in.
        if (existing) return;
        const fresh = await email.reload();
        if (unfinished(fresh.verification.status)) await fresh.destroy();
      };
      try {
        await email.prepareVerification({ strategy: "email_code" });
      } catch (error) {
        await remove().catch(() => undefined);
        throw error;
      }
      return {
        async verify(code) {
          const result = await email.attemptVerification({ code });
          if (result.verification.status !== "verified") throw clerkError("form_code_incorrect");
        },
        remove,
      };
    },
  };

  /**
   * How many sessions could still sign in, as the server says now (not this tab's copy, which misses another tab's
   * sign-in, and is empty when its load failed). Throws when the server can't be asked.
   */
  const sessionsLeft = async (): Promise<number> => {
    const client = clerk.client;
    if (!client || globalThis.navigator?.onLine === false) throw new Error("Clerk can't be reached.");
    // The client resource's own read (`GET /v1/client`); `fetch` is on the SDK's class, not on its public type.
    await (client as unknown as { fetch(options: { fetchMaxTries: number }): Promise<unknown> }).fetch({
      fetchMaxTries: 1,
    });
    return client.signedInSessions.length;
  };

  return {
    methods,
    get session() {
      return clerk.session;
    },
    async startOAuth(strategy, returnUrl) {
      const signIn = clerk.client?.signIn;
      if (!signIn) throw new Error("Sign-in is not ready.");
      // What the SDK's `authenticateWithRedirect` does, short of its navigation.
      const { firstFactorVerification } = await signIn.create({
        strategy,
        redirectUrl: clerk.buildUrlWithAuth(returnUrl),
        actionCompleteRedirectUrl: returnUrl,
      });
      const address = firstFactorVerification.externalVerificationRedirectURL;
      if (firstFactorVerification.status !== "unverified" || !address) throw new Error("The sign-in did not start.");
      return address.href;
    },
    async finishRedirect() {
      // A no-op navigator: the page strips the callback marker from the URL itself.
      await clerk.handleRedirectCallback({}, async () => undefined);
    },
    async emailStart(address) {
      const client = clerk.client;
      if (!client) throw new Error("Sign-in is not ready.");
      try {
        await client.signIn.create({ strategy: "email_code", identifier: address });
        pending = "sign-in";
      } catch (error) {
        if (errorCode(error) !== NOT_FOUND) throw error;
        await client.signUp.create({ emailAddress: address });
        await client.signUp.prepareEmailAddressVerification({ strategy: "email_code" });
        pending = "sign-up";
      }
    },
    async emailVerify(code) {
      const client = clerk.client;
      if (!client || pending === null) throw new Error("No code was sent.");
      const attempt =
        pending === "sign-in"
          ? await client.signIn.attemptFirstFactor({ strategy: "email_code", code })
          : await client.signUp.attemptEmailAddressVerification({ code });
      await activate(attempt);
      pending = null;
    },
    async signOut() {
      // Read first: `clerk.signOut()` does nothing for a copy with no session, and resolves when its request fails.
      await sessionsLeft();
      await clerk.signOut();
      if ((await sessionsLeft()) > 0) throw new Error("Clerk still holds a session.");
    },
  };
};
