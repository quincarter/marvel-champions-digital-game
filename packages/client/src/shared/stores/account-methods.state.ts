/**
 * The Account page's own state for "Ways to sign in" and the cloud space line (issue #1159): what is typed, the removal
 * being asked about, and what was last drawn. The methods themselves are the controller's, read on every draw.
 */
export interface AccountSpaceBytes {
  readonly used: number;
  readonly max: number;
}

export class AccountMethodsState {
  /** The address or the code typed into the add panel. Never logged, stored or put in the address bar. */
  draft = "";
  /** The add step the draft and the focus belong to ("none", or "<kind>:<adding>"). */
  step = "none";
  /** The method a removal was drawn busy for, to move the focus when it ends. */
  removing: string | null = null;
  /** "Remove {method}?" is up. */
  removeAsk: { readonly id: string; readonly name: string } | null = null;
  /** The list and the space were asked for since the page last became signed in. */
  asked = false;
  /** Null when signed out, offline or unknown: then nothing is drawn. */
  space: AccountSpaceBytes | null = null;
  /** An add or a replace was writing at the last look, so the space is read again when it ends. */
  wrote = false;
}
