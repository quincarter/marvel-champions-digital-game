/** What the Account page's sections draw: every word already translated, every date already formatted. */

/** The sign-in section: which step it shows and its words. */
export interface AccountSignInModel {
  /**
   * `choose`: the three ways in; `email-address` and `email-code`: the email steps; `waiting`: a sign-in is under way.
   * Issue #1482: `app-browser` (an installed app, signed out: one button), `app-waiting` (the app waits for the website's
   * code) and `app-code` (the website: signed in for the app, with the code and "Return to the game").
   */
  readonly step: "choose" | "email-address" | "email-code" | "waiting" | "app-browser" | "app-waiting" | "app-code";
  readonly heading: string;
  /** A request is in flight: every control is inert. */
  readonly busy: boolean;
  /** The website opened by an installed app: this sign-in is for that app. Its framing shows through the `choose` and email steps. */
  readonly forApp: { readonly heading: string; readonly note: string } | null;
  readonly google: string;
  readonly discord: string;
  readonly email: string;
  /** Under way (`waiting`): the sentence, and Cancel. */
  readonly waiting: string;
  readonly cancel: string;
  readonly app: AccountAppSignInModel;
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

/** One of the three answers to "This device already has saves", with what it does. */
export interface AccountExistingChoiceModel {
  readonly label: string;
  readonly detail: string;
}

/** "This device already has saves" (issue #1159): signing in found saves on this device and in the account. */
export interface AccountExistingSavesModel {
  readonly heading: string;
  /** A choice or the backup is running: every control is inert. */
  readonly busy: boolean;
  /** What this device holds, then what the account holds. */
  readonly device: string;
  readonly account: string;
  readonly replace: AccountExistingChoiceModel;
  /** Null while a move to another account is under way: only its parcel may be added to this account. */
  readonly merge: AccountExistingChoiceModel | null;
  readonly cancel: AccountExistingChoiceModel;
  /** "Save a backup file first". */
  readonly backup: string;
  /** Under the backup button: saving, saved, failed, or the answer being carried out. Null when there is nothing to say. */
  readonly status: { readonly tone: "info" | "ok" | "error"; readonly text: string } | null;
}

/** The installed-app sign-in's words and what is typed (issue #1482). */
export interface AccountAppSignInModel {
  /** `app-browser`: the one line over the button, and the button. */
  readonly intro: string;
  readonly signInBrowser: string;
  /** `app-waiting`: the sentence, the code field, Sign in, "Open the page again" (and the section's Cancel). */
  readonly waiting: string;
  readonly codeLabel: string;
  readonly codePlaceholder: string;
  readonly codeValue: string;
  readonly submit: string;
  readonly again: string;
  /** `app-code`: "You're signed in", the button, the hint, the code (grouped ABCD-EFGH) and the warning. */
  readonly doneHeading: string;
  readonly returnLabel: string;
  readonly typeHint: string;
  readonly code: string;
  readonly warning: string;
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

/** A line under the data buttons: what is happening, or what happened. */
export interface AccountDataStatusModel {
  readonly tone: "info" | "ok" | "error";
  readonly text: string;
}

/** "Your data": export and import (issue #1159). */
export interface AccountDataModel {
  readonly heading: string;
  readonly busy: boolean;
  readonly exportLabel: string;
  readonly importLabel: string;
  readonly status: AccountDataStatusModel | null;
  /** The added file's mods this device lacks, and the button that offers them; null with none. */
  readonly mods: { readonly text: string; readonly button: string } | null;
}

/** What can be done with a picked save file; "cancel" writes nothing. */
export type ImportChoiceKey = "all" | "games" | "replace" | "cancel";

export interface AccountImportChoiceModel {
  readonly key: ImportChoiceKey;
  readonly label: string;
  readonly detail: string;
  readonly primary?: boolean;
  readonly disabled?: boolean;
}

/** A picked save file beside what is here, and the choices. */
export interface AccountImportModel {
  readonly heading: string;
  readonly busy: boolean;
  readonly file: { readonly heading: string; readonly lines: readonly string[] };
  readonly here: { readonly heading: string; readonly lines: readonly string[] };
  readonly choices: readonly AccountImportChoiceModel[];
  readonly status: AccountDataStatusModel | null;
}

/** "Choose games": the file's games, newest first. One already here can't be picked. */
export interface AccountGamePickModel {
  readonly heading: string;
  readonly note: string;
  readonly busy: boolean;
  readonly rows: readonly {
    readonly id: string;
    readonly name: string;
    readonly meta: string;
    readonly checked: boolean;
    readonly here: boolean;
  }[];
  readonly all: string;
  readonly none: string;
  readonly add: { readonly label: string; readonly disabled: boolean };
  readonly cancel: string;
  readonly status: AccountDataStatusModel | null;
}

/** The question before a file's saves take the place of the account's. */
export interface AccountReplaceModel {
  readonly heading: string;
  /** What is deleted, what replaces it, and how far it reaches. */
  readonly lines: readonly string[];
  /** Something is running: the backup or the replacing. */
  readonly busy: boolean;
  /** The replacing itself: even Cancel is off. */
  readonly replacing: boolean;
  readonly backup: string;
  readonly confirm: string;
  readonly cancel: string;
  readonly status: AccountDataStatusModel | null;
}
