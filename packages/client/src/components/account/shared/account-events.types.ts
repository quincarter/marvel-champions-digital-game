/**
 * Everything the Account page's elements say to the screen: one `mc-account` event (bubbles and composed) whose `detail`
 * is one of these, so the region guard (`GUARDED_EVENTS`) holds the lot back while the screen is not taking input.
 */
import type { ImportChoiceKey } from "./account-models.types.js";
import type { AccountMoveAction } from "./account-move.types.js";
import type { AccountProfileTarget } from "../mc-account-profile-links/mc-account-profile-links.types.js";

export const ACCOUNT_EVENT = "mc-account";

export type AccountEventDetail =
  /** Back to the screen that opened this one. */
  | { readonly type: "back" }
  /** "Try again" on the error notice. */
  | { readonly type: "retry" }
  /** Sign in with Google or Discord. */
  | { readonly type: "sign-in"; readonly method: "google" | "discord" }
  /** "Email me a code": the address field opens. */
  | { readonly type: "email-open" }
  /** The address field's text. */
  | { readonly type: "email-input"; readonly value: string }
  /** "Send the code" (or Enter in the address field). */
  | { readonly type: "email-send" }
  /** The code field's text. */
  | { readonly type: "code-input"; readonly value: string }
  /** The code's Sign in (or Enter in the code field). */
  | { readonly type: "code-verify" }
  /** An installed app: open the website's sign-in in the browser (also "Open the page again"). */
  | { readonly type: "app-browser" }
  /** The app code field's text. */
  | { readonly type: "app-code-input"; readonly value: string }
  /** The app code's Sign in (or Enter in the field). */
  | { readonly type: "app-code-submit" }
  /** The website's "Return to the game": the flow opens the app link on this very press. */
  | { readonly type: "app-return" }
  /** Leaves the sign-in under way, or the address step. */
  | { readonly type: "cancel" }
  | { readonly type: "rename-start"; readonly id: string }
  | { readonly type: "rename-input"; readonly value: string }
  | { readonly type: "rename-save" }
  | { readonly type: "rename-cancel" }
  | { readonly type: "device-sign-out"; readonly id: string }
  | { readonly type: "sign-out-others" }
  /** "Sign out of this device": asks first. */
  | { readonly type: "sign-out-this" }
  /** "Delete my account": asks first. */
  | { readonly type: "delete-account" }
  /** "Finish deleting": a deletion that started and did not finish is asked again (no second question). */
  | { readonly type: "delete-finish" }
  /** The answer to that question: Sign out (this device's saves always stay) or Cancel. */
  | { readonly type: "confirm"; readonly answer: "ok" | "cancel" }
  /** This device syncs by recovery code: use the account instead (`replace`), or keep the code. */
  | { readonly type: "recovery"; readonly replace: boolean }
  /** The answer to "This device already has saves". */
  | { readonly type: "existing-saves"; readonly choice: "replace" | "merge" | "cancel" }
  /** "Save a backup file first" on that question. */
  | { readonly type: "existing-backup" }
  /** A "Your profile" button: the Account page is the profile hub, and this opens the screen it names. */
  | { readonly type: "profile-link"; readonly target: AccountProfileTarget }
  /** "Show the code first": the recovery code appears in the notice before the player decides. */
  | { readonly type: "recovery-show" }
  /** "Export my data". */
  | { readonly type: "data-export" }
  /** The missing mods' button: Save data opens on its reinstall step. */
  | { readonly type: "data-mods" }
  /** "Import a save file": the file picker opens. */
  | { readonly type: "data-import" }
  /** What to do with the picked file. */
  | { readonly type: "import-choice"; readonly choice: ImportChoiceKey }
  /** A game ticked or unticked in the checklist. */
  | { readonly type: "pick-toggle"; readonly id: string }
  /** Select all, or none. */
  | { readonly type: "pick-all"; readonly all: boolean }
  /** Add the ticked games. */
  | { readonly type: "pick-add" }
  /** Leave the checklist for the preview. */
  | { readonly type: "pick-cancel" }
  /** The replace question's "Export a backup first". */
  | { readonly type: "replace-backup" }
  /** "Replace everything". */
  | { readonly type: "replace-confirm" }
  /** Leave the replace question for the preview. */
  | { readonly type: "replace-cancel" }
  /** "Try again" on the ways to sign in. */
  | { readonly type: "methods-retry" }
  /** A method's Remove: asks first. */
  | { readonly type: "method-remove"; readonly id: string }
  | { readonly type: "method-add"; readonly kind: "google" | "discord" | "email" }
  /** Confirm it's you with Google or Discord. */
  | { readonly type: "method-confirm-with"; readonly provider: "google" | "discord" }
  /** The add panel's one field: an address or a code. */
  | { readonly type: "method-input"; readonly value: string }
  /** Its send button, or Enter in it. */
  | { readonly type: "method-submit" }
  /** "Send a new code", once the sent one has expired. */
  | { readonly type: "method-new-code" }
  /** Cancel or Close on the add panel. */
  | { readonly type: "method-cancel" }
  /** An installed app: open the website's Account page. */
  | { readonly type: "method-open-site" }
  /** A button of "Move to another account". */
  | { readonly type: "move"; readonly action: AccountMoveAction }
  /** An item ticked or unticked. */
  | { readonly type: "move-toggle"; readonly key: string }
  | { readonly type: "move-filter"; readonly group: "platform" | "device"; readonly value: string }
  /** An "older than" preset; pressed again it clears. */
  | { readonly type: "move-older"; readonly days: number }
  | { readonly type: "move-day"; readonly edge: "from" | "to"; readonly day: string };

export function accountEvent(detail: AccountEventDetail): CustomEvent<AccountEventDetail> {
  return new CustomEvent<AccountEventDetail>(ACCOUNT_EVENT, { detail, bubbles: true, composed: true });
}

declare global {
  interface HTMLElementEventMap {
    "mc-account": CustomEvent<AccountEventDetail>;
  }
}

declare global {
  interface FeatureEvents {
    [ACCOUNT_EVENT]: AccountEventDetail;
  }
}
