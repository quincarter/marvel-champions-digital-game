/**
 * A typed client for the account routes (`@mc/sync-worker/account-protocol`, issue #1159). Every call answers
 * `{ ok: true, ... }` or `{ ok: false, failure }`; nothing here throws. `unauthorized` (401) is how a device learns it was
 * signed out elsewhere, and is the one failure the service acts on instead of showing.
 */
import type {
  AccountError,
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
