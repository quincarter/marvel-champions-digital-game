/**
 * The contract between the account service (sign-in, sessions, devices: `sync/account/`) and the Account page
 * (`views/account/`), issue #1159 phase 3. Accounts are optional and never a gate: the app opens, plays and saves fully
 * signed out and offline, nothing here loads or reaches the network until the player opens the Account page and picks
 * a way in, and recovery-code sync keeps working beside it.
 */
import type { DevicePlatform } from "@mc/sync-worker/account-protocol";

/** A way in, in the order the page offers them. */
export type SignInMethod = "google" | "discord" | "email";

export interface AccountDevice {
  readonly id: string;
  readonly name: string;
  readonly platform: DevicePlatform;
  /** Epoch ms. */
  readonly createdAt: number;
  readonly lastSeen: number;
  /** True for the device this page runs on. */
  readonly current: boolean;
}

/**
 * A failure the page words itself, in the player's language (an `error` status's `message` stays the service's English,
 * for logs and the detail line).
 */
export type AccountErrorCode =
  /** `POST /auth/session` refused by the Worker's sign-in limit for this network (30 a day per address). */
  | "sign-in-limit"
  /** A device route (list, rename, sign out) refused by the Worker's request limit (120 an hour per address). */
  | "request-limit";

export type AccountStatus =
  /** Accounts aren't offered: not configured in this build, or the service says they're off. Recovery codes still work. */
  | { readonly kind: "unavailable" }
  /** No network: the page says so; nothing else changes. */
  | { readonly kind: "offline" }
  | { readonly kind: "signed-out" }
  /** A sign-in is under way (a provider's page is open, or a code was sent). */
  | { readonly kind: "signing-in"; readonly method: SignInMethod; readonly emailSentTo?: string }
  | {
      readonly kind: "signed-in";
      readonly accountId: string;
      readonly devices: readonly AccountDevice[];
    }
  /**
   * Signed in with the provider, but this device already syncs by recovery code. The page asks whether to replace the
   * code with the account (`resolveRecoveryLink(true)`) or keep it (`resolveRecoveryLink(false)`); nothing is dropped
   * until it answers.
   */
  | { readonly kind: "recovery-link" }
  | { readonly kind: "error"; readonly message: string; readonly code?: AccountErrorCode };

/** What the Account page reads and calls. Every action resolves; failures land in `status` as `error`. */
export interface AccountController {
  /** Read on every draw (a signal underneath). */
  status(): AccountStatus;
  /** Loads what the page needs (and the sign-in SDK, lazily) the first time the page opens. */
  open(): Promise<void>;
  /** Google or Discord: sends the browser to the provider and back. */
  signInWith(method: "google" | "discord"): Promise<void>;
  /** Email: sends a code to the address. */
  emailStart(address: string): Promise<void>;
  /** Email: checks the code typed in. */
  emailVerify(code: string): Promise<void>;
  /** Answers the `recovery-link` status: true swaps this device's recovery code for the account, false keeps the code. */
  resolveRecoveryLink(replace: boolean): Promise<void>;
  cancelSignIn(): void;
  /** Signs this device out; `keepLocal` false also clears this device's synced saves (asked first by the page). */
  signOut(keepLocal: boolean): Promise<void>;
  renameDevice(id: string, name: string): Promise<void>;
  signOutDevice(id: string): Promise<void>;
  signOutOthers(): Promise<void>;
  refreshDevices(): Promise<void>;
}
