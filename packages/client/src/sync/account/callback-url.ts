/**
 * Telling a provider's return from a normal address (issue #1159 phase 3). Pure and tiny on purpose, with no Clerk and
 * no account-service import: the router asks it at every cold start (`router/routes.ts`), so a start that is not a
 * return loads nothing of accounts.
 */

/** The query marker our own redirect URL carries; Clerk's own status parameter counts too. */
export const CALLBACK_MARKER = "mc-account";
const CLERK_STATUS_PARAM = "__clerk_status";
const CLERK_PARAMS = [CALLBACK_MARKER, CLERK_STATUS_PARAM, "__clerk_created_session", "__clerk_db_jwt"] as const;

/** The marker of a return while adding a sign-in method: never a sign-in (`sign-in-methods.ts`). */
const ADD_METHOD = "add";

/** True for a query string (`?a=b`, with or without the `?`) a provider (or Clerk) sent the player back with. */
export function isClerkCallbackSearch(search: string): boolean {
  const params = new URLSearchParams(search);
  const marker = params.get(CALLBACK_MARKER);
  return marker === "return" || marker === ADD_METHOD || params.has(CLERK_STATUS_PARAM);
}

/** True for the return of an add-a-method redirect; check it before `isClerkCallbackUrl`, which is true too. */
export function isAddMethodReturn(url: string): boolean {
  try {
    return new URL(url).searchParams.get(CALLBACK_MARKER) === ADD_METHOD;
  } catch {
    return false;
  }
}

/** True only for the page a provider (or Clerk) sent the player back to: never on a normal start. */
export function isClerkCallbackUrl(url: string): boolean {
  try {
    return isClerkCallbackSearch(new URL(url).search);
  } catch {
    return false;
  }
}

export function withoutCallbackMarker(url: string): string {
  const parsed = new URL(url);
  for (const key of CLERK_PARAMS) parsed.searchParams.delete(key);
  return parsed.toString();
}

export function withCallbackMarker(url: string, marker: "return" | "add" = "return"): string {
  const parsed = new URL(url);
  parsed.hash = "";
  parsed.searchParams.set(CALLBACK_MARKER, marker);
  return parsed.toString();
}

/**
 * Where a provider sends the player back to: the Account page of this same site (keeping the query, such as `?lang=`),
 * whatever screen the sign-in was pressed on, so the sign-in comes home to the page it started from.
 */
export function accountReturnUrl(url: string): string {
  const parsed = new URL(url);
  parsed.pathname = "/account";
  return parsed.toString();
}

/**
 * An installed app's sign-in (issue #1482). The app opens the website's Account page with `?app=<challenge>`, and the
 * website sends the player back with `marvelchampions://account/<code>`, which `platform/app-links.ts` puts on the app's
 * own address as `#account=<code>`.
 */
const APP_PARAM = "app";
const CHALLENGE = /^[A-Za-z0-9_-]{43}$/;
const APP_CODE_HASH = /^#account=([A-Za-z0-9]{8})$/;

/** The Account page to open in the player's browser, on `site`, for the app whose challenge this is. */
export function appSignInUrl(site: string, challenge: string): string {
  const url = new URL("/account", site);
  url.searchParams.set(APP_PARAM, challenge);
  return url.toString();
}

/** The challenge of the app this page was opened for, or null for a visit of the website's own. */
export function appChallengeOfUrl(url: string): string | null {
  try {
    const value = new URL(url).searchParams.get(APP_PARAM);
    return value !== null && CHALLENGE.test(value) ? value : null;
  } catch {
    return null;
  }
}

export function withoutAppChallenge(url: string): string {
  const parsed = new URL(url);
  parsed.searchParams.delete(APP_PARAM);
  return parsed.toString();
}

/** The code an `#account=` address carries, or null. */
export const appCodeOfHash = (hash: string): string | null => APP_CODE_HASH.exec(hash)?.[1] ?? null;

export function withoutAppCode(url: string): string {
  const parsed = new URL(url);
  if (appCodeOfHash(parsed.hash) !== null) parsed.hash = "";
  return parsed.toString();
}
