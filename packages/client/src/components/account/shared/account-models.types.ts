/** What the Account page's sections draw: every word already translated, every date already formatted. */

/** The sign-in section: which step it shows and its words. */
export interface AccountSignInModel {
  /** `choose`: the three ways in; `email-address` and `email-code`: the email steps; `waiting`: a sign-in is under way. */
  readonly step: "choose" | "email-address" | "email-code" | "waiting";
  readonly heading: string;
  /** A request is in flight: every control is inert. */
  readonly busy: boolean;
  /** Google and Discord are offered (false in the native shells until the deep-link return exists). */
  readonly providers: boolean;
  readonly google: string;
  readonly discord: string;
  readonly email: string;
  /** Under way (`waiting`): the sentence, and Cancel. */
  readonly waiting: string;
  readonly cancel: string;
  readonly address: {
    readonly label: string;
    readonly placeholder: string;
    readonly value: string;
    readonly send: string;
    readonly other: string;
  };
  readonly code: {
    readonly sentTo: string;
    readonly label: string;
    readonly placeholder: string;
    readonly value: string;
    readonly verify: string;
    readonly cancel: string;
  };
}

export interface AccountDeviceRowModel {
  readonly id: string;
  readonly name: string;
  /** "Windows · Last seen Dec 10, 2026, 9:41 AM". */
  readonly meta: string;
  readonly current: boolean;
  /** "This device" (current row only). */
  readonly thisDevice: string;
  /** The row is being renamed: the field shows in place of the name. */
  readonly renaming: {
    readonly value: string;
    readonly placeholder: string;
    readonly save: string;
    readonly cancel: string;
  } | null;
  readonly rename: string;
  /** "Sign out" for another device; empty on the current row (it has the page's own button). */
  readonly signOut: string;
}

export interface AccountDevicesModel {
  readonly heading: string;
  readonly busy: boolean;
  readonly rows: readonly AccountDeviceRowModel[];
  /** "Sign out all other devices"; disabled when there is no other device. */
  readonly signOutOthers: { readonly label: string; readonly disabled: boolean };
  readonly signOutThis: string;
  /** "Delete my account": a destructive button at the bottom, asked first. */
  readonly deleteAccount: string;
}
