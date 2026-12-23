/**
 * A typed client for the account routes (`@mc/sync-worker/account-protocol`, issue #1159). Every call answers
 * `{ ok: true, ... }` or `{ ok: false, failure }`; nothing here throws. `unauthorized` (401) is how a device learns it was
 * signed out elsewhere, and is the one failure the service acts on instead of showing.
 */
import type {
  AccountError,
  AccountMethod,
  AccountMethodList,
  AccountSession,
  AppGrantIssued,
  DeviceInfo,
  DeviceList,
} from "@mc/sync-worker/account-protocol";

export const ACCOUNT_TIMEOUT_MS = 20_000;

export type AccountFailure =
  /** 401: this device's session is gone (signed out from another device, or expired). */
  | { readonly kind: "unauthorized" }
  /** No service configured, a network error, a timeout or an answer that makes no sense. */
  | { readonly kind: "unavailable" }
  /** 503 `disabled`: the service has accounts off. */
  | { readonly kind: "disabled" }
  | { readonly kind: "rate-limited" }
  /** 409 `deleting`: this account's deletion started on the service and did not finish. The session stays valid. */
  | { readonly kind: "deleting" }
  /** 503 `delete-unavailable`: the service can't delete the sign-in, so nothing was touched. */
  | { readonly kind: "delete-unavailable" }
  /** 410 `deleted`: sign-in finished a pending deletion of this identity; the account is gone. */
  | { readonly kind: "deleted" }
  | { readonly kind: "error"; readonly message: string };

export type AccountResult<T> = ({ readonly ok: true } & T) | { readonly ok: false; readonly failure: AccountFailure };

export interface AccountApiDeps {
  /** `null` when this build has no sync service. */
  readonly baseUrl: string | null;
  readonly fetch: typeof fetch;
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;

function isDeviceList(value: unknown): value is DeviceList {
  return isObject(value) && Array.isArray(value.devices) && typeof value.currentDeviceId === "string";
}

function isSession(value: unknown): value is AccountSession {
  return (
    isDeviceList(value) &&
    typeof (value as Partial<AccountSession>).sessionToken === "string" &&
    typeof (value as Partial<AccountSession>).accountId === "string" &&
    typeof (value as Partial<AccountSession>).spaceId === "string" &&
    typeof (value as Partial<AccountSession>).dataKey === "string"
  );
}

async function failureOf(response: Response): Promise<AccountFailure> {
  let body: Partial<AccountError> | null = null;
  try {
    const parsed: unknown = await response.json();
    body = isObject(parsed) ? (parsed as Partial<AccountError>) : null;
  } catch {
    // No JSON body.
  }
  if (response.status === 401 || body?.reason === "unauthorized") return { kind: "unauthorized" };
  if (body?.reason === "disabled") return { kind: "disabled" };
  if (body?.reason === "deleting") return { kind: "deleting" };
  if (body?.reason === "delete-unavailable") return { kind: "delete-unavailable" };
  if (body?.reason === "deleted") return { kind: "deleted" };
  if (response.status === 429 || body?.reason === "rate-limited") return { kind: "rate-limited" };
  if (response.status === 404 || response.status >= 500) return { kind: "unavailable" };
  return { kind: "error", message: typeof body?.error === "string" ? body.error : `HTTP ${response.status}` };
}

async function call<T>(
  deps: AccountApiDeps,
  path: string,
  init: RequestInit,
  token: string | null,
  accept: number,
  check: (body: unknown) => T | null,
): Promise<AccountResult<{ readonly value: T }>> {
  if (!deps.baseUrl) return { ok: false, failure: { kind: "unavailable" } };
  const headers: Record<string, string> = { ...(init.headers as Record<string, string> | undefined) };
  if (token) headers.Authorization = `Bearer ${token}`;
  let response: Response;
  try {
    response = await deps.fetch(`${deps.baseUrl}${path}`, {
      ...init,
      headers,
      signal: AbortSignal.timeout(ACCOUNT_TIMEOUT_MS),
    });
  } catch {
    return { ok: false, failure: { kind: "unavailable" } };
  }
  if (response.status !== accept) return { ok: false, failure: await failureOf(response) };
  try {
    const value = check(accept === 204 ? null : await response.json());
    return value === null ? { ok: false, failure: { kind: "unavailable" } } : { ok: true, value };
  } catch {
    return { ok: false, failure: { kind: "unavailable" } };
  }
}

const json = (body: unknown): RequestInit => ({
  body: JSON.stringify(body),
  headers: { "Content-Type": "application/json" },
});

const none = () => true as const;

/** Trades a Clerk session token for this device's session. */
const openSession = (deps: AccountApiDeps, body: object) =>
  call(deps, "/auth/session", { method: "POST", ...json(body) }, null, 201, (answer) =>
    isSession(answer) ? answer : null,
  ).then((got) => (got.ok ? { ok: true as const, session: got.value } : got));

export const createSession = (deps: AccountApiDeps, clerkToken: string, device: DeviceInfo) =>
  openSession(deps, { clerkToken, device });

/** An installed app's way in (issue #1482): the code from the website with the verifier this app kept. */
export const redeemAppGrant = (deps: AccountApiDeps, verifier: string, code: string, device: DeviceInfo) =>
  openSession(deps, { grant: { verifier, code }, device });

/** The website's half: a one-time code for the installed app whose challenge this is. */
export function issueAppGrant(deps: AccountApiDeps, clerkToken: string, challenge: string) {
  return call(deps, "/auth/app-grant", { method: "POST", ...json({ clerkToken, challenge }) }, null, 200, (body) =>
    isObject(body) && typeof body.code === "string" && typeof body.expiresAt === "number"
      ? (body as unknown as AppGrantIssued)
      : null,
  ).then((got) => (got.ok ? { ok: true as const, grant: got.value } : got));
}

export function deleteSession(deps: AccountApiDeps, token: string) {
  return call(deps, "/auth/session", { method: "DELETE" }, token, 204, none);
}

const listOf = (got: AccountResult<{ readonly value: DeviceList }>) =>
  got.ok ? { ok: true as const, list: got.value } : got;

export function listDevices(deps: AccountApiDeps, token: string) {
  return call(deps, "/auth/devices", { method: "GET" }, token, 200, (b) => (isDeviceList(b) ? b : null)).then(listOf);
}

export function renameDevice(deps: AccountApiDeps, token: string, id: string, name: string) {
  const init: RequestInit = { method: "PATCH", ...json({ name }) };
  return call(deps, `/auth/devices/${encodeURIComponent(id)}`, init, token, 200, (b) =>
    isDeviceList(b) ? b : null,
  ).then(listOf);
}

export function signOutDevice(deps: AccountApiDeps, token: string, id: string) {
  return call(deps, `/auth/devices/${encodeURIComponent(id)}`, { method: "DELETE" }, token, 204, none);
}

/**
 * Deletes the signed-in account on the Worker, which deletes the sign-in itself (`DELETE /auth/account`): the account, its
 * devices and its synced saves in the cloud. 503 `delete-unavailable` means nothing was touched; a 502 or 500 means the
 * deletion started and cloud saves may already be gone, so it needs finishing.
 */
export function deleteAccount(deps: AccountApiDeps, token: string) {
  return call(deps, "/auth/account", { method: "DELETE" }, token, 200, (body) =>
    isObject(body) && body.deleted === true ? { deleted: true as const } : null,
  ).then((got) => (got.ok ? { ok: true as const } : got));
}

export function signOutOthers(deps: AccountApiDeps, token: string) {
  return call(deps, "/auth/devices?others=1", { method: "DELETE" }, token, 200, (b) =>
    isDeviceList(b) ? b : null,
  ).then(listOf);
}

/**
 * The sign-in method routes' failures. Kept apart from `AccountFailure`: there a 404 or a 5xx is only "unavailable",
 * and here a server without the routes (hide the section) differs from one that failed (try again).
 */
export type MethodsFailure =
  | "unauthorized"
  | "deleting"
  /** An older server (404) or one without the Clerk key, or accounts off (503): there are no methods to manage. */
  | "absent"
  /** The method is already gone (404 on removal). */
  | "gone"
  | "linked-email"
  | "last-method"
  | "method-refused"
  | "other-account"
  | "rate-limited"
  | "unreachable";

/** A removal is several Clerk calls on the Worker, each with its own limit there, after any removal ahead of it. */
export const METHOD_REMOVE_TIMEOUT_MS = 45_000;

export type MethodsResult<T> = ({ readonly ok: true } & T) | { readonly ok: false; readonly failure: MethodsFailure };

async function methodsFailureOf(response: Response): Promise<MethodsFailure> {
  let reason: unknown = null;
  try {
    const parsed: unknown = await response.json();
    if (isObject(parsed)) reason = parsed.reason;
  } catch {
    // No JSON body.
  }
  if (response.status === 401) return "unauthorized";
  if (response.status === 429) return "rate-limited";
  if (response.status === 404 || response.status === 503) return "absent";
  if (reason === "deleting") return "deleting";
  if (reason === "linked-email" || reason === "last-method") return reason;
  if (reason === "method-refused" || reason === "other-account") return reason;
  return "unreachable";
}

async function methodsCall(
  deps: AccountApiDeps,
  path: string,
  init: RequestInit,
  token: string,
  timeoutMs = ACCOUNT_TIMEOUT_MS,
): Promise<Response | null> {
  if (!deps.baseUrl) return null;
  try {
    return await deps.fetch(`${deps.baseUrl}${path}`, {
      ...init,
      headers: { ...(init.headers as Record<string, string> | undefined), Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch {
    return null;
  }
}

const isMethod = (value: unknown): value is AccountMethod =>
  isObject(value) &&
  typeof value.id === "string" &&
  typeof value.label === "string" &&
  typeof value.removable === "boolean" &&
  ["google", "discord", "email", "other"].includes(value.kind as string);

async function methodList(response: Response | null): Promise<MethodsResult<{ readonly list: AccountMethodList }>> {
  if (!response) return { ok: false, failure: "unreachable" };
  if (response.status !== 200) return { ok: false, failure: await methodsFailureOf(response) };
  try {
    const body: unknown = await response.json();
    if (isObject(body) && Array.isArray(body.methods) && body.methods.every(isMethod)) {
      return { ok: true, list: body as unknown as AccountMethodList };
    }
  } catch {
    // Not JSON.
  }
  return { ok: false, failure: "unreachable" };
}

export async function listMethods(deps: AccountApiDeps, token: string) {
  return methodList(await methodsCall(deps, "/auth/methods", { method: "GET" }, token));
}

export async function removeMethod(deps: AccountApiDeps, token: string, id: string) {
  const response = await methodsCall(
    deps,
    `/auth/methods/${encodeURIComponent(id)}`,
    { method: "DELETE" },
    token,
    METHOD_REMOVE_TIMEOUT_MS,
  );
  const got = await methodList(response);
  // The route answers 404 for a method that is not (or no longer) on the account.
  return !got.ok && response?.status === 404 ? ({ ok: false, failure: "gone" } as const) : got;
}

/** Whether this Clerk sign-in is the signed-in account's own. */
export async function checkMethodSignIn(
  deps: AccountApiDeps,
  token: string,
  clerkToken: string,
): Promise<MethodsResult<object>> {
  const response = await methodsCall(deps, "/auth/methods/check", { method: "POST", ...json({ clerkToken }) }, token);
  if (!response) return { ok: false, failure: "unreachable" };
  return response.status === 204 ? { ok: true } : { ok: false, failure: await methodsFailureOf(response) };
}
