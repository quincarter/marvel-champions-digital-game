import type { ControlGlyph, PopupButton } from "@mc/ui";
import type {
  AccountDataModel,
  AccountDevicesModel,
  AccountExistingSavesModel,
  AccountGamePickModel,
  AccountImportModel,
  AccountReplaceModel,
  AccountSignInModel,
} from "../../../components/account/shared/account-models.types.js";
import type {
  AccountMethodsModel,
  AccountSpaceModel,
} from "../../../components/account/shared/account-methods.types.js";
import type {
  AccountMovePanelModel,
  AccountMovePickModel,
} from "../../../components/account/shared/account-move.types.js";
import type { AccountProfileLinksModel } from "../../../components/account/mc-account-profile-links/mc-account-profile-links.types.js";

/** The page's one-line notice (unavailable, offline, an error) and its "Try again". */
export interface AccountNoticeModel {
  readonly tone: "info" | "error";
  readonly text: string;
  /** The retry button's words, or null for a notice with no action. */
  readonly action: string | null;
  /** A smaller line under the text (an error's raw message), or null. */
  readonly detail?: string | null;
  /** Two answers side by side (the recovery-code question), or null. */
  readonly choices?: { readonly use: string; readonly keep: string; readonly show: string | null } | null;
  /** The recovery code, shown after "Show the code first" (a line with the code in it), or null. */
  readonly code?: string | null;
  /** "Finish deleting" (a deletion that started and did not finish), or null. `busy` is true while it runs. */
  readonly finish?: { readonly label: string; readonly busy: boolean } | null;
}

/** "Sign out of this device?" over the page. */
export interface AccountConfirmModel {
  readonly heading: string;
  readonly body: string;
  readonly buttons: readonly PopupButton[];
  /** `ink`: the dark, destructive tone (Delete account), drawn as a plain one-time question. Default paper. */
  readonly tone?: "paper" | "ink";
}

/** Everything the Account page shows. `scenes/account/page-model.ts` builds it from the controller's status. */
export interface AccountPageModel {
  readonly phone: boolean;
  readonly bar: {
    readonly title: string;
    readonly backLabel: string;
    readonly backGlyph: ControlGlyph | undefined;
  };
  /** "An account is optional. Your recovery code keeps working": shown in every state. */
  readonly optional: string;
  readonly notice: AccountNoticeModel | null;
  readonly signIn: AccountSignInModel | null;
  readonly devices: AccountDevicesModel | null;
  /** "This device already has saves", asked during a sign-in; null otherwise. */
  readonly existing: AccountExistingSavesModel | null;
  /** Signed in: "Your data", or else the picked file's preview, its games checklist or the replace question, which take the page. */
  readonly data: AccountDataModel | null;
  readonly importing: AccountImportModel | null;
  readonly picking: AccountGamePickModel | null;
  readonly replacing: AccountReplaceModel | null;
  /** Signed in: "Ways to sign in" and "Cloud space used", null while there is nothing to say. */
  readonly methods: AccountMethodsModel | null;
  readonly space: AccountSpaceModel | null;
  /** "Move to another account": the move under way (top of the page), the entry under "Your data", and its two steps. */
  readonly move: AccountMovePanelModel | null;
  readonly moveEntry: AccountMovePanelModel | null;
  readonly movePick: AccountMovePickModel | null;
  readonly moveReview: AccountMovePanelModel | null;
  /** "Your profile": the hub links, in every state but the website's sign-in for an app (issue #1482) and the existing-saves question, where it is null. */
  readonly profile: AccountProfileLinksModel | null;
  readonly confirm: AccountConfirmModel | null;
}
