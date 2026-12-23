/** The models of "Ways to sign in" and "Cloud space used": every word already translated. */
import type { AccountMethodKind } from "@mc/sync-worker/account-protocol";
import type { SignInMethod } from "../../../shared/stores/account.store.types.js";

export interface AccountMethodRowModel {
  readonly id: string;
  /** "Google", "Email". */
  readonly name: string;
  /** The address or username, or "". */
  readonly label: string;
  /** The Remove button's words ("Removing…" while it runs), or null when it can't be removed. */
  readonly remove: string | null;
  /** Why it can't be removed, or null. */
  readonly why: string | null;
}

export interface AccountAddMethodModel {
  readonly heading: string;
  /** What to do now, or what happened. */
  readonly lines: readonly string[];
  /** A wrong code or a failure, said as an alert. */
  readonly error: string | null;
  readonly providers: readonly { readonly provider: "google" | "discord"; readonly label: string }[];
  /** The one field of this step, with its send button. */
  readonly field: {
    readonly kind: "email" | "code";
    readonly label: string;
    readonly placeholder: string;
    readonly value: string;
    readonly submit: string;
  } | null;
  /** The sent code can no longer work: the button that sends another. */
  readonly resend: string | null;
  /** An installed app: the button that opens the website. */
  readonly site: string | null;
  /** "Try again" after a failure: asks to add this kind again. */
  readonly again: { readonly kind: SignInMethod; readonly label: string } | null;
  /** Cancel, or Close once there is nothing left to cancel. */
  readonly leave: string;
}

export interface AccountMethodsModel {
  readonly heading: string;
  readonly loading: string | null;
  readonly failed: { readonly text: string; readonly retry: string } | null;
  /** Why the last removal or reload did not happen. */
  readonly problem: string | null;
  readonly rows: readonly AccountMethodRowModel[];
  /** A removal or an add is under way: the Remove buttons are off. */
  readonly inert: boolean;
  readonly adds: readonly { readonly kind: Exclude<AccountMethodKind, "other">; readonly label: string }[];
  readonly add: AccountAddMethodModel | null;
}

export interface AccountSpaceModel {
  readonly heading: string;
  /** "2.1 MB of 9.5 MB used". */
  readonly text: string;
  /** Used over allowed, 0 to 1, for the bar. */
  readonly fraction: number;
  /** Near or at the limit: what to do about it. */
  readonly warning: string | null;
}
