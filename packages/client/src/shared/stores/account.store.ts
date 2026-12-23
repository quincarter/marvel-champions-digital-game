/**
 * The Account page's state (issue #1159, phase 3), in two parts.
 *
 * - The controller: the account service seen through `AccountController` (`account.store.types.ts`), held in a signal.
 *   Nothing here imports the service: whatever wires accounts in (once the build offers them) calls `setAccountController`,
 *   and until it does, or after it sets null, the page draws "unavailable". A page reads `accountController()` inside its
 *   render, so setting it draws the page again.
 * - The page's own state (`AccountStore`): what the player has typed and which step of a sign-in or a rename is open. It
 *   holds no account data: the status and the devices are the controller's, read on every draw.
 */
import type { AccountController, AccountStatus, SignInMethodsStatus } from "./account.store.types.js";
import { loadAccountSession } from "../../sync/account/account-session.js";
import type { SaveDataStatus } from "../../view/save-data-model.js";
import { AccountDataState } from "./account-data.state.js";
import { RevisionStore } from "./revision-store.js";
import { state } from "./signals.js";

const controller = state<AccountController | null>(null);
/** Bumped when the service says its status changed (`onChange`): a render that read `accountStatus` draws again. */
const changes = state(0);

/** The account service's status changed: pages that read it draw again. */
export function notifyAccountChanged(): void {
  changes.set(changes.get() + 1);
}

/** Wiring code hands the page its controller (null: accounts are not offered). */
export function setAccountController(next: AccountController | null): void {
  controller.set(next);
}

/** The controller, or null; a read inside a render is tracked. */
export const accountController = (): AccountController | null => controller.get();

/**
 * Whether this device is signed in to an account, for the Title's profile button. Never loads Clerk or the account
 * service:
 * a running controller's status, or the session stored on this device (`mcsync.account`). A storage
 * that can't be read is signed out.
 */
export function accountSignedIn(): boolean {
  if (controller.get()?.status().kind === "signed-in") return true;
  try {
    return loadAccountSession(globalThis.localStorage) !== null;
  } catch {
    return false;
  }
}

/** Whether an account operation is running (the controller's, so it outlives any one visit to the page); a tracked read. */
export function accountBusy(): boolean {
  void changes.get();
  return controller.get()?.busy() ?? false;
}

/** What the page draws: the controller's status, or `unavailable` when there is no controller. */
export function accountStatus(): AccountStatus {
  void changes.get();
  return controller.get()?.status() ?? { kind: "unavailable" };
}

/** The sign-in methods section's state; `idle` and `none` without a controller. A tracked read, like the status. */
export function signInMethodsStatus(): SignInMethodsStatus {
  void changes.get();
  return controller.get()?.signInMethods?.() ?? { list: { kind: "idle" }, add: { kind: "none" } };
}

/** What the player has typed and which step is open. */
export class AccountState {
  /** "Email me a code" was pressed: the address field shows. */
  emailOpen = false;
  email = "";
  code = "";
  /** An installed app's code typed from the website (`app-waiting`). */
  appCode = "";
  /** The device being renamed, and the name typed so far. */
  renaming: { readonly id: string; name: string } | null = null;
  /** "Sign out of this device" was pressed: the "Sign out of this device?" question is up. */
  confirmSignOut = false;
  /** "Delete my account" was pressed: the "Delete your account?" question is up. */
  confirmDelete = false;
  /** "Show the code first" was pressed on the recovery-link question: the recovery code shows in the notice. */
  recoveryCode: string | null = null;
  /** An action is in flight: its buttons are inert until it answers. */
  busy = false;
  /** "This device already has saves": the answer given, while it is carried out. */
  existingAnswer: "replace" | "merge" | "cancel" | null = null;
  /** "Save a backup file first" is running, and what it said when it finished. */
  backingUp = false;
  backupStatus: SaveDataStatus | null = null;
  /** "Your data": export, and the import under way. */
  readonly data = new AccountDataState();
}

export class AccountStore extends RevisionStore<AccountState> {
  constructor(st: AccountState = new AccountState()) {
    super(st);
  }
}
