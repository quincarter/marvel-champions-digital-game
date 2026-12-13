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
  /** Ends the Clerk session (the browser's Clerk cookies); our device session is separate. */
  signOut(): Promise<void>;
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

  return {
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
      await clerk.signOut();
    },
  };
};
