/**
 * Telling a provider's return from a normal address (issue #1159 phase 3). Pure and tiny on purpose, with no Clerk and
 * no account-service import: the router asks it at every cold start (`router/routes.ts`), so a start that is not a
 * return loads nothing of accounts.
 */

/** The query marker our own redirect URL carries; Clerk's own status parameter counts too. */
export const CALLBACK_MARKER = "mc-account";
const CLERK_STATUS_PARAM = "__clerk_status";
const CLERK_PARAMS = [CALLBACK_MARKER, CLERK_STATUS_PARAM, "__clerk_created_session", "__clerk_db_jwt"] as const;

/** True for a query string (`?a=b`, with or without the `?`) a provider (or Clerk) sent the player back with. */
export function isClerkCallbackSearch(search: string): boolean {
  const params = new URLSearchParams(search);
  return params.get(CALLBACK_MARKER) === "return" || params.has(CLERK_STATUS_PARAM);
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

export function withCallbackMarker(url: string): string {
  const parsed = new URL(url);
  parsed.hash = "";
  parsed.searchParams.set(CALLBACK_MARKER, "return");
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
