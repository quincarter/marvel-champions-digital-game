/**
 * The account routes' wire types, shared with the client (GitHub issue #1159, docs in the issue's "Build plan").
 *
 * An account is a fixed random `accountId` that the Worker owns; a sign-in method (today a Clerk user, `clerk:<id>`) only
 * points at it. The account owns one sync space and a data key (held server-side under the `ACCOUNT_KEY_SECRET`
 * Worker secret, handed to signed-in devices). A device holds a session token, stored hashed on the server.
 *
 * Routes (every error body is an `AccountError`):
 *   POST   /auth/session       { clerkToken, device } -> AccountSession (201)
 *   GET    /auth/devices       -> { devices, currentDeviceId }
 *   PATCH  /auth/devices/:id   { name } -> { devices, currentDeviceId }
 *   DELETE /auth/devices/:id   sign another device out (or this one) -> 204
 *   DELETE /auth/devices?others=1  sign every other device out, keeping this one -> { devices, currentDeviceId }
 *   DELETE /auth/session       sign this device out -> 204
 *   DELETE /auth/account       delete the whole account -> AccountDeleted (200); retry after a 502, 500 or 409
 * All but the first carry `Authorization: Bearer <sessionToken>`. A device session also authenticates
 * `/sync/<spaceId>...` for its account's own space, in place of a recovery-code token.
 */

import type { TransferErrorReason } from "./protocol.js";

/** Where a device runs. Anything else is stored as "other". */
export const DEVICE_PLATFORMS = ["web", "android", "ios", "windows", "macos", "linux", "other"] as const;
export type DevicePlatform = (typeof DEVICE_PLATFORMS)[number];

export const MAX_DEVICE_NAME_LENGTH = 60;
/** The oldest-seen session is dropped when an account signs in a device past this many. */
export const MAX_DEVICES_PER_ACCOUNT = 20;
/** A device session unused (no sync, so no `lastSeen` stamp) for this long is signed out: 365 days. */
export const DEVICE_IDLE_EXPIRY_MS = 365 * 24 * 60 * 60 * 1000;

/** 128 random bits, lowercase hex. */
export const ACCOUNT_ID_PATTERN = /^[0-9a-f]{32}$/;
export const DEVICE_ID_PATTERN = /^[0-9a-f]{16}$/;

/**
 * `mca.<accountId>.<deviceId>.<secret>`: the account and device ride in the token so the Worker finds the Account
 * object without a lookup, and a device session never looks like a recovery-code token (43 characters, no dots).
 */
export const SESSION_TOKEN_PATTERN = /^mca\.([0-9a-f]{32})\.([0-9a-f]{16})\.([A-Za-z0-9_-]{43})$/;

export interface ParsedSessionToken {
  readonly accountId: string;
  readonly deviceId: string;
  readonly secret: string;
}

export function parseSessionToken(token: string): ParsedSessionToken | null {
  const match = SESSION_TOKEN_PATTERN.exec(token);
  return match ? { accountId: match[1]!, deviceId: match[2]!, secret: match[3]! } : null;
}

export interface DeviceInfo {
  readonly platform: DevicePlatform;
  readonly name: string;
}

export interface AccountDevice extends DeviceInfo {
  readonly id: string;
  readonly createdAt: number;
  readonly lastSeen: number;
}

export interface SessionRequest {
  /** A Clerk session token (a short-lived JWT) from the signed-in player. */
  readonly clerkToken: string;
  readonly device: DeviceInfo;
}

export interface AccountSession {
  /** Shown once; the server keeps only its SHA-256. */
  readonly sessionToken: string;
  readonly accountId: string;
  /** The account's sync space (`/sync/<spaceId>`), authenticated by the session token. */
  readonly spaceId: string;
  /** The account's raw 256-bit data key, standard base64: what the client seals saves with. */
  readonly dataKey: string;
  readonly devices: readonly AccountDevice[];
  readonly currentDeviceId: string;
}

/**
 * The answer to `DELETE /auth/account`: the sync space, the Clerk user (one Clerk no longer knew counts), the identity
 * mappings and the account are gone, and so is every device session. The Worker deletes the Clerk user itself, so it
 * needs CLERK_SECRET_KEY: without it the route answers 503 `delete-unavailable` and touches nothing.
 *
 * Once deletion has begun the account is `deleting`: a valid session of it answers 409 `deleting` on every route but
 * this one (the client retries the delete, it does not sign out), a Clerk sign-in that resolves to it finishes the
 * deletion and answers 410 `deleted` (or 409 `deleting` when a step failed, retryable), and an Account object alarm
 * finishes an abandoned deletion on its own.
 */
export interface AccountDeleted {
  readonly deleted: true;
}

export interface DeviceList {
  readonly devices: readonly AccountDevice[];
  readonly currentDeviceId: string;
}

/** The transfer reasons the account routes use, plus `unauthorized` (401: a missing, wrong or signed-out session). */
export type AccountErrorReason =
  | Extract<
      TransferErrorReason,
      "disabled" | "origin" | "bad-request" | "rate-limited" | "turnstile" | "not-found" | "server"
    >
  | "unauthorized"
  /** 502: Clerk refused or failed the user deletion; nothing else was removed past the sync space, so retry. */
  | "upstream"
  /** 409: the account is being deleted; retry `DELETE /auth/account` (a sign-in finishes it too). */
  | "deleting"
  /** 410: the sign-in's account was being deleted and now is gone; sign in again for a fresh account. */
  | "deleted"
  /** 503: `DELETE /auth/account` needs CLERK_SECRET_KEY, which this Worker lacks. */
  | "delete-unavailable";

export interface AccountError {
  readonly reason: AccountErrorReason;
  readonly error: string;
}

/** `ACCOUNTS_ENABLED` must be "true" with the secret, issuer and parties set; the secret needs this many characters. */
export const MIN_ACCOUNT_SECRET_LENGTH = 32;

/** A device name as the Worker stores it: control characters dropped, whitespace collapsed, at most 60 characters. */
export function cleanDeviceName(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const printable = Array.from(raw, (ch) => (ch.charCodeAt(0) < 32 || ch.charCodeAt(0) === 127 ? " " : ch)).join("");
  const name = printable.replace(/\s+/g, " ").trim();
  return name.length >= 1 && name.length <= MAX_DEVICE_NAME_LENGTH ? name : null;
}

/** Validates the `device` a client sends; an unknown platform is "other", a bad name refuses the whole thing. */
export function cleanDeviceInfo(raw: unknown): DeviceInfo | null {
  if (typeof raw !== "object" || raw === null) return null;
  const { platform, name } = raw as { platform?: unknown; name?: unknown };
  const cleaned = cleanDeviceName(name);
  if (cleaned === null) return null;
  const known = (DEVICE_PLATFORMS as readonly unknown[]).includes(platform);
  return { platform: known ? (platform as DevicePlatform) : "other", name: cleaned };
}
