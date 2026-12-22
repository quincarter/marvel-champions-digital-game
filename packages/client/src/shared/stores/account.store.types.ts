/**
 * The contract between the account service (sign-in, sessions, devices: `sync/account/`) and the Account page
 * (`views/account/`), issue #1159 phase 3. Accounts are optional and never a gate: the app opens, plays and saves fully
 * signed out and offline, nothing here loads or reaches the network until the player opens the Account page and picks
 * a way in (opening the page itself loads nothing and asks nothing, except to finish a provider's return or to read a
 * stored session's devices), and recovery-code sync keeps working beside it.
 */
import type { DevicePlatform } from "@mc/sync-worker/account-protocol";
import type { JoinPreview } from "../../sync/join-preview.js";
import type { JoinChoice } from "../../sync/sync-service.js";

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
  /** An installed app's code was wrong, used or too old (issue #1482); a new one comes from the website. */
  | "app-code-refused"
  /** The installed app could not open the player's browser. */
  | "browser-blocked"
  /** `POST /auth/session` refused by the Worker's sign-in limit for this network (30 a day per address). */
  | "sign-in-limit"
  /** A device route (list, rename, sign out) refused by the Worker's request limit (120 an hour per address). */
  | "request-limit"
  /** The account service can't be reached (no network after all, a 5xx, a timeout). */
  | "unreachable"
  /** The service has accounts switched off. */
  | "service-off"
  /** The sign-in ended without a session (a provider or code that did not complete). */
  | "sign-in-incomplete"
  /** This browser refused to keep the sign-in (storage blocked). */
  | "storage-blocked"
  /** The account's data key could not be used (damaged, or no WebCrypto). */
  | "key-damaged"
  /** "Delete my account" failed after the service started it (502 or 500): it needs finishing. */
  | "delete-failed"
  /** The service can't delete the sign-in right now (503): nothing was touched. */
  | "delete-unavailable"
  /** Sign-in answered 409 `deleting`: the account's deletion is still finishing. */
  | "sign-in-deleting"
  /** "Delete my account" needs the network. */
  | "delete-offline"
  /** Device sync's lock was held by another tab, so the sign-in was not kept; trying again can work. */
  | "sync-busy"
  /** This browser has no Web Locks, so device sync can't keep tabs apart and no account can be linked. */
  | "no-tab-locks"
  /** Another tab changed the sync link (a join, an unlink) while this sign-in finished, so it was not kept. */
  | "sync-changed"
  /**
   * "Use the account's saves" could not finish (no connection, storage, a save edited meanwhile): this device kept its
   * own saves and its old link, and is not signed in.
   */
  | "existing-not-replaced"
  /** The same, because a save here changed while the question was up (a game in another tab): signing in asks again. */
  | "existing-changed"
  /** The same, because a newer version of the game wrote some of the account's saves: updating fixes it. */
  | "existing-needs-update"
  /** A replace that failed could not put all of this device's saves back yet: the game's next start does. */
  | "saves-not-restored";

export type AccountStatus =
  /** Accounts aren't offered: not configured in this build, or the service says they're off. Recovery codes still work. */
  | { readonly kind: "unavailable" }
  /** No network: the page says so; nothing else changes. */
  | { readonly kind: "offline" }
  /** `deleted`: the account was just deleted from this page (a one-time notice; the next visit forgets it). */
  | {
      readonly kind: "signed-out";
      readonly deleted?: true;
    }
  /**
   * The account's deletion started on the service and did not finish (a 409 `deleting` from any account route, or a failed
   * delete). The device session is kept; the page offers "Finish deleting" (`deleteAccount()` again), and sync stays off.
   */
  | { readonly kind: "deleting"; readonly accountId: string }
  /** A sign-in is under way (a provider's page is open, or a code was sent). */
  | { readonly kind: "signing-in"; readonly method: SignInMethod; readonly emailSentTo?: string }
  /** An installed app: the website is open in the player's browser, and this app waits for the code it gives. */
  | { readonly kind: "app-waiting" }
  /** The website, for an installed app: signed in, and this code (and the link that carries it) is the app's. */
  | { readonly kind: "app-code"; readonly code: string; readonly link: string }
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
  /**
   * Signed in with the provider, but this device and the account both hold saves. The page asks which to keep
   * (`resolveExistingSaves`); until it answers nothing is synced, changed or kept on this device.
   */
  | { readonly kind: "existing-saves"; readonly preview: JoinPreview }
  | { readonly kind: "error"; readonly message: string; readonly code?: AccountErrorCode };

/** What the Account page reads and calls. Every action resolves; failures land in `status` as `error`. */
export interface AccountController {
  /** Read on every draw (a signal underneath). */
  status(): AccountStatus;
  /**
   * True while an operation (sign-in, sign-out, deletion, a device change) runs. It belongs to the service, so a page
   * opened again mid-operation sees it too; the service refuses a second operation while one runs.
   */
  busy(): boolean;
  /**
   * Called every time the page opens, and by Try again: puts a failed or offline page back to the ways in (or the
   * devices), reads a signed-in device's list, and finishes a provider's return. It never loads the sign-in SDK for a
   * plain visit: that waits for the first sign-in press.
   */
  open(): Promise<void>;
  /** Google or Discord: sends the browser to the provider and back. */
  signInWith(method: "google" | "discord"): Promise<void>;
  /** Email: sends a code to the address. */
  emailStart(address: string): Promise<void>;
  /** Email: checks the code typed in. */
  emailVerify(code: string): Promise<void>;
  /** True in an installed app, whose one way in is `signInInBrowser` (issue #1482); false on the website. */
  inApp(): boolean;
  /** An installed app: opens the website's Account page in the player's browser and waits (`app-waiting`). */
  signInInBrowser(): Promise<void>;
  /** An installed app: signs in with the code the website showed, typed by the player. */
  redeemAppCode(code: string): Promise<void>;
  /** True while this page of the website is the one an installed app opened, whatever its status. */
  forApp(): boolean;
  /**
   * The player leaves the page: one opened for an app is the website's own again on the next visit, and a Google or
   * Discord press that is still loading is dropped, so it can't take the browser away from a game started meanwhile.
   */
  leavePage(): void;
  /** Answers the `recovery-link` status: true swaps this device's recovery code for the account, false keeps the code. */
  resolveRecoveryLink(replace: boolean): Promise<void>;
  /**
   * Answers the `existing-saves` status: "replace" (this device's saves make way for the account's), "merge" (they are
   * added to the account) or "cancel" (not signed in, nothing changed). Once answered it can't be cancelled.
   */
  resolveExistingSaves(choice: JoinChoice): Promise<void>;
  cancelSignIn(): void;
  /** The recovery code this device syncs with (ungrouped), or null without one: for "Show the code first". */
  recoveryCode(): string | null;
  /** Signs this device out; `keepLocal` false also clears this device's synced saves (asked first by the page). */
  signOut(keepLocal: boolean): Promise<void>;
  renameDevice(id: string, name: string): Promise<void>;
  signOutDevice(id: string): Promise<void>;
  signOutOthers(): Promise<void>;
  refreshDevices(): Promise<void>;
  /**
   * Deletes the account, its devices and its synced saves in the cloud (asked first by the page). On success this device
   * signs out, keeps its own saves and the status is `signed-out` with `deleted`; a failure is an `error` (503: nothing
   * changed; 502 or 500: the deletion started and needs another try), and a 409 `deleting` is the `deleting` status.
   */
  deleteAccount(): Promise<void>;
}
