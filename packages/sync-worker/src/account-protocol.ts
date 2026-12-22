/**
 * The account routes' wire types, shared with the client (GitHub issue #1159, docs in the issue's "Build plan").
 *
 * An account is a fixed random `accountId` that the Worker owns; a sign-in method (today a Clerk user, `clerk:<id>`) only
 * points at it. The account owns one sync space and a data key (held server-side under the `ACCOUNT_KEY_SECRET`
 * Worker secret, handed to signed-in devices). A device holds a session token, stored hashed on the server.
 *
 * Routes (every error body is an `AccountError`):
 *   POST   /auth/session       { clerkToken, device } -> AccountSession (201)
 *   POST   /auth/session       { grant: { verifier, code }, device } -> AccountSession (201); an installed app's way in
 *                              (issue #1482). 401 for a wrong, used or expired code
 *   POST   /auth/app-grant     { clerkToken, challenge } -> AppGrantIssued (200), from the website an app opened
 *   GET    /auth/devices       -> { devices, currentDeviceId }
 *   PATCH  /auth/devices/:id   { name } -> { devices, currentDeviceId }
 *   DELETE /auth/devices/:id   sign another device out (or this one) -> 204
 *   DELETE /auth/devices?others=1  sign every other device out, keeping this one -> { devices, currentDeviceId }
 *   DELETE /auth/session       sign this device out -> 204
 *   DELETE /auth/account       delete the whole account -> AccountDeleted (200); retry after a 502, 500 or 409
 *   GET    /auth/methods       -> AccountMethodList (200): the verified sign-in methods
 *   DELETE /auth/methods/:id   remove a sign-in method -> AccountMethodList (200). 404 not on this account, 409
 *                              `linked-email`, `last-method` or `method-refused`
 *   POST   /auth/methods/check { clerkToken } -> 204 when that Clerk sign-in is this account's, else 409
 *                              `other-account`. Creates nothing; counts as a sign-in for the per-IP allowance
 * The two other `/auth/methods` routes need CLERK_SECRET_KEY (503 `methods-unavailable`); 502 `upstream` when Clerk fails.
 * All but the sign-in routes (the first three) carry `Authorization: Bearer <sessionToken>`. A device session also authenticates
 * `/sync/<spaceId>...` for its account's own space, in place of a recovery-code token.
 */

import { CODE_ALPHABET, type TransferErrorReason } from "./protocol.js";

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

/** 32 random bytes the app keeps (and SHA-256 of their text, the challenge), both unpadded base64url. */
export const APP_VERIFIER_PATTERN = /^[A-Za-z0-9_-]{43}$/;
export const APP_CHALLENGE_PATTERN = /^[A-Za-z0-9_-]{43}$/;
/** The code the website hands the app: short enough to type, from the transfer codes' alphabet (no 0/O, 1/I/L). */
export const APP_CODE_LENGTH = 8;

/** Whether `code` (through `normalizeCodeInput`) can be an app sign-in's code at all. */
export const isAppCode = (code: string): boolean =>
  code.length === APP_CODE_LENGTH && [...code].every((char) => CODE_ALPHABET.includes(char));

/** The challenge of a verifier: what the app puts in the website's address, and what the Worker derives on redeeming. */
export async function appChallengeOf(verifier: string): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
  let binary = "";
  for (const byte of digest) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** `POST /auth/app-grant`: the website, for the app that opened it. Signs nothing in on the website itself. */
export interface AppGrantRequest {
  readonly clerkToken: string;
  readonly challenge: string;
}

export interface AppGrantIssued {
  /** Goes back to the app in a `marvelchampions://account/<code>` link, or typed by the player. Works once. */
  readonly code: string;
  readonly expiresAt: number;
}

/** `POST /auth/session` from an installed app, in place of a Clerk token. */
export interface AppSessionRequest {
  readonly grant: { readonly verifier: string; readonly code: string };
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

export type AccountMethodKind = "google" | "discord" | "email" | "other";

export interface AccountMethod {
  /** Opaque (Clerk's id); passes `isMethodId`. */
  readonly id: string;
  readonly kind: AccountMethodKind;
  /** The email address, else the provider's username, else "". */
  readonly label: string;
  /**
   * False when removing it would leave no other way in that is sure to work (409 `last-method`), or it is an email
   * that comes with a linked Google or Discord account (409 `linked-email`).
   */
  readonly removable: boolean;
}

export interface AccountMethodList {
  readonly methods: readonly AccountMethod[];
}

/**
 * `POST /auth/methods/check`, asked before the player adds a method through Clerk, so it is never added to a different
 * Clerk user than the one this account signs in with.
 */
export interface MethodCheckRequest {
  readonly clerkToken: string;
}

export const METHOD_ID_PATTERN = /^[a-z]{2,8}_[A-Za-z0-9]{1,100}$/;

export const isMethodId = (value: unknown): value is string =>
  typeof value === "string" && METHOD_ID_PATTERN.test(value);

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
  /**
   * 502: Clerk refused or failed. On `DELETE /auth/account` nothing was removed past the sync space; on the methods
   * routes nothing is known to have changed. Retry.
   */
  | "upstream"
  /** 409: the account is being deleted; retry `DELETE /auth/account` (a sign-in finishes it too). */
  | "deleting"
  /** 410: the sign-in's account was being deleted and now is gone; sign in again for a fresh account. */
  | "deleted"
  /** 503: `DELETE /auth/account` needs CLERK_SECRET_KEY, which this Worker lacks. */
  | "delete-unavailable"
  /** 409: removing this method would leave the account without a sure way in. */
  | "last-method"
  /** 409: an email a linked Google or Discord account brought, not removable on its own. */
  | "linked-email"
  /** 409: Clerk would not remove this method. */
  | "method-refused"
  /** 409: the checked Clerk sign-in belongs to another account, or to none. */
  | "other-account"
  /** 503: listing and removing methods needs CLERK_SECRET_KEY, which this Worker lacks. */
  | "methods-unavailable";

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
