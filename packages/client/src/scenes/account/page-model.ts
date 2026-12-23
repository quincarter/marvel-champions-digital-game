/**
 * The Account page's model, pure: the controller's status, what the player has typed and the page's size in, the words
 * (English or Spanish, `i18n/`) and the sections' models out. Accounts are optional and never a gate, so every state says
 * so in one line and every state has a Back.
 */
import type { ControlGlyph } from "@mc/ui";
import type { DevicePlatform } from "@mc/sync-worker/account-protocol";
import type {
  AccountAppSignInModel,
  AccountDeviceRowModel,
  AccountExistingSavesModel,
} from "../../components/account/shared/account-models.types.js";
import type { AccountPageModel } from "../../views/account/mc-account-page/mc-account-page.types.js";
import { artLanguageNow } from "../../art/art-source.js";
import { t, tPlural } from "../../i18n/translate.js";
import type { AccountState } from "../../shared/stores/account.store.js";
import type {
  AccountDevice,
  AccountErrorCode,
  AccountStatus,
  SignInMethodsStatus,
} from "../../shared/stores/account.store.types.js";
import { formatBytes } from "../../packs/pack-state.js";
import type { JoinPreview } from "../../sync/join-preview.js";
import {
  joinExistingBackupLabel,
  joinExistingDeviceLine,
  joinExistingTitle,
  recoveryCodeText,
} from "../../view/sync-model.js";
import { campaignFrameOf } from "../../view/campaign-frame.js";
import { accountDataParts } from "./data-model.js";
import { methodsModel } from "./methods-model.js";
import {
  movedGameCount,
  dropAskBody,
  removeAskBody,
  moveEntryModel,
  movePanelModel,
  movePickModel,
  moveReviewModel,
} from "./move-model.js";
import { spaceModel } from "./space-model.js";

export interface AccountPageInput {
  readonly status: AccountStatus;
  readonly state: AccountState;
  readonly size: { readonly width: number; readonly height: number };
  /** The Back button's glyph while a keyboard or pad is in use. */
  readonly backGlyph: ControlGlyph | undefined;
  /**
   * An installed app (issue #1482): its one way in is the website in the player's browser, so signed out it draws one
   * button instead of Google, Discord and email. Default false.
   */
  readonly inApp?: boolean;
  /** The website opened by an installed app, to sign in there: the page keeps to that in every state. Default false. */
  readonly forApp?: boolean;
  /** "Ways to sign in"; none draws no section. */
  readonly methods?: SignInMethodsStatus;
  /** False hides the cloud space line. Default true. */
  readonly online?: boolean;
}

const PLATFORM_KEYS: Readonly<Record<DevicePlatform, Parameters<typeof t>[0]>> = {
  web: "account.platform.web",
  android: "account.platform.android",
  ios: "account.platform.ios",
  windows: "account.platform.windows",
  macos: "account.platform.macos",
  linux: "account.platform.linux",
  other: "account.platform.other",
};

/** The failures the page words itself, instead of the generic line over the service's raw message. */
const ERROR_KEYS: Readonly<Record<AccountErrorCode, Parameters<typeof t>[0]>> = {
  "app-code-refused": "account.fail.appCode",
  "browser-blocked": "account.fail.browserBlocked",
  "sign-in-limit": "account.limit.signIn",
  "request-limit": "account.limit.requests",
  unreachable: "account.fail.unreachable",
  "service-off": "account.fail.serviceOff",
  "sign-in-incomplete": "account.fail.incomplete",
  "storage-blocked": "account.fail.storage",
  "key-damaged": "account.fail.key",
  "delete-failed": "account.fail.delete",
  "delete-unavailable": "account.fail.deleteUnavailable",
  "sign-in-deleting": "account.fail.signInDeleting",
  "delete-offline": "account.fail.deleteOffline",
  "sync-busy": "account.fail.syncBusy",
  "no-tab-locks": "account.fail.noTabLocks",
  "sync-changed": "account.fail.syncChanged",
  "existing-not-replaced": "account.fail.existingNotReplaced",
  "existing-changed": "account.fail.existingChanged",
  "move-unproven": "account.fail.moveUnproven",
  "existing-needs-update": "account.fail.existingNeedsUpdate",
  "saves-not-restored": "account.fail.savesNotRestored",
};

/** A moment for the card language: "Dec 10, 2026, 9:41 AM". */
function whenOf(at: number): string {
  return new Intl.DateTimeFormat(artLanguageNow(), { dateStyle: "medium", timeStyle: "short" }).format(at);
}

function deviceRow(device: AccountDevice, state: AccountState): AccountDeviceRowModel {
  const platform = t(PLATFORM_KEYS[device.platform] ?? PLATFORM_KEYS.other);
  const renaming = state.renaming?.id === device.id ? state.renaming : null;
  return {
    id: device.id,
    name: device.name,
    meta: `${platform} · ${t("account.device.lastSeen", { when: whenOf(device.lastSeen) })}`,
    current: device.current,
    thisDevice: t("account.device.this"),
    renaming: renaming
      ? {
          value: renaming.name,
          placeholder: t("account.device.namePlaceholder"),
          save: t("account.device.save"),
          cancel: t("account.cancel"),
        }
      : null,
    rename: t("account.device.rename"),
    signOut: device.current ? "" : t("account.device.signOut"),
  };
}

/** A code the way it is read out: ABCD-EFGH (an eight-letter code in two groups; anything else as it came). */
export function groupedAppCode(code: string): string {
  const plain = code.replace(/[\s-]/g, "").toUpperCase();
  return plain.length === 8 ? `${plain.slice(0, 4)}-${plain.slice(4)}` : code;
}

/** The installed-app sign-in's words and what is typed (issue #1482). `code` is the website's, once it has one. */
function appWords(state: AccountState, code: string): AccountAppSignInModel {
  return {
    intro: t("account.app.intro"),
    signInBrowser: t("account.app.browser"),
    waiting: t("account.app.waiting"),
    codeLabel: t("account.app.codeLabel"),
    codePlaceholder: t("account.app.codePlaceholder"),
    codeValue: state.appCode,
    submit: t("account.app.submit"),
    again: t("account.app.again"),
    doneHeading: t("account.app.done"),
    returnLabel: t("account.app.return"),
    typeHint: t("account.app.typeHint"),
    code: groupedAppCode(code),
    warning: t("account.app.warning"),
  };
}

/** "Save a backup file first" and the answer being carried out, in one line under the buttons. */
function existingStatus(state: AccountState): AccountExistingSavesModel["status"] {
  if (state.backingUp) return { tone: "info", text: t("account.existing.backingUp") };
  if (state.busy && state.existingAnswer && state.existingAnswer !== "cancel") {
    return { tone: "info", text: t("account.existing.working") };
  }
  const said = state.backupStatus;
  if (!said || said.tone === "none") return null;
  return said.tone === "error"
    ? { tone: "error", text: t("saveData.problem", { text: said.text }) }
    : { tone: "ok", text: said.text };
}

/** "This device already has saves": both sides, what each choice does, and the backup. */
/** `move`: a move to another account is under way (issue #1159): a yes or no to replacing, with no "add". */
function existingSaves(
  preview: JoinPreview,
  empty: boolean,
  move: boolean,
  state: AccountState,
): AccountExistingSavesModel {
  if (move) {
    return {
      heading: t("account.existing.moveHeading"),
      busy: state.busy || state.backingUp,
      device: joinExistingDeviceLine(preview),
      account: t("account.existing.moveAccount"),
      replace: { label: t("account.existing.moveReplace"), detail: t("account.existing.moveReplaceDetail") },
      merge: null,
      cancel: { label: t("account.cancel"), detail: t("account.existing.moveCancelDetail") },
      backup: joinExistingBackupLabel(),
      status: existingStatus(state),
    };
  }
  // `empty`: the account is known to hold no saves, so using "its saves" leaves this device with none.
  return {
    heading: joinExistingTitle(),
    busy: state.busy || state.backingUp,
    device: joinExistingDeviceLine(preview),
    account: empty
      ? t("account.existing.accountEmpty")
      : preview.spaceBytes > 0
        ? t("account.existing.account", { size: formatBytes(preview.spaceBytes) })
        : t("account.existing.accountNoSize"),
    replace: {
      label: t("account.existing.replace"),
      // Replace also removes the progress kept from removed games, so it says so when there is some.
      detail: t(
        empty
          ? "account.existing.replaceDetailEmpty"
          : preview.device.keptProgress > 0
            ? "account.existing.replaceDetailKept"
            : "account.existing.replaceDetail",
      ),
    },
    merge: { label: t("account.existing.merge"), detail: t("account.existing.mergeDetail") },
    cancel: { label: t("account.cancel"), detail: t("account.existing.cancelDetail") },
    backup: joinExistingBackupLabel(),
    status: existingStatus(state),
  };
}

export function buildAccountPage(input: AccountPageInput): AccountPageModel {
  const { status, state, size, forApp = false } = input;
  const { phone } = campaignFrameOf(size);
  const confirm =
    status.kind === "signed-in" && state.confirmSignOut
      ? {
          heading: t("account.confirm.title"),
          body: t("account.confirm.body"),
          buttons: [
            { key: "cancel", label: t("account.cancel"), kind: "secondary" as const },
            { key: "ok", label: t("account.confirm.signOut"), kind: "primary" as const },
          ],
        }
      : null;
  const deleting =
    status.kind === "signed-in" && state.confirmDelete
      ? {
          heading: t("account.delete.title"),
          body: t("account.delete.body"),
          buttons: [
            { key: "cancel", label: t("account.cancel"), kind: "onInk" as const },
            { key: "ok", label: t("account.delete.confirm"), kind: "primary" as const },
          ],
          tone: "ink" as const,
        }
      : null;
  // Another account swapped in: what was asked and typed for the one before is not shown, even before it is dropped.
  const { askedFor } = state.data.methods;
  const stale = status.kind === "signed-in" && askedFor !== null && askedFor !== status.accountId;
  const ask = status.kind === "signed-in" && !stale ? state.data.methods.removeAsk : null;
  const removing = ask
    ? {
        heading: t("account.methods.removeAsk.title", { method: ask.name }),
        body: t("account.methods.removeAsk.body"),
        buttons: [
          { key: "cancel", label: t("account.cancel"), kind: "secondary" as const },
          { key: "ok", label: t("account.methods.remove"), kind: "primary" as const },
        ],
      }
    : null;
  const moveSt = state.data.move;
  const removeMoved = moveSt.confirmRemove
    ? {
        heading: tPlural("account.move.removeAsk.title", movedGameCount(moveSt.state)),
        body: removeAskBody(moveSt),
        buttons: [
          { key: "cancel", label: t("account.cancel"), kind: "secondary" as const },
          { key: "backup", label: t("account.data.replace.backup"), kind: "secondary" as const },
          { key: "ok", label: t("account.move.remove"), kind: "primary" as const },
        ],
      }
    : null;
  const dropMoved = moveSt.confirmDrop
    ? {
        heading: t("account.move.dropAsk.title"),
        body: dropAskBody(moveSt),
        buttons: [
          { key: "cancel", label: t("account.cancel"), kind: "secondary" as const },
          { key: "backup", label: t("account.data.replace.backup"), kind: "secondary" as const },
          { key: "ok", label: t("account.move.dropAsk.confirm"), kind: "primary" as const },
        ],
      }
    : null;
  // The account's name for "add to this account?": an address or username of one of its ways in.
  const list = input.methods?.list;
  const named =
    list?.kind === "ready"
      ? (list.methods.find((one) => one.kind === "email" && one.label) ?? list.methods.find((one) => one.label))
      : undefined;
  const base = {
    phone,
    bar: {
      title: t("account.title"),
      backLabel: phone ? "◂" : `◂ ${t("account.back")}`,
      backGlyph: input.backGlyph,
    },
    optional: t("account.optional"),
    notice: null,
    signIn: null,
    devices: null,
    existing: null,
    data: null,
    importing: null,
    picking: null,
    replacing: null,
    methods: null,
    space: null,
    // Not under a sign-in's own question, nor on the website's sign-in for an app.
    move: forApp || status.kind === "existing-saves" ? null : movePanelModel(moveSt, named?.label ?? null),
    moveEntry: null,
    movePick: null,
    moveReview: null,
    // Not on the website's sign-in for an app: those pages are for one job, and a profile link would leave it.
    // Nor under "This device already has saves": leaving to play in the middle of a sign-in is confusing.
    profile:
      forApp || status.kind === "existing-saves"
        ? null
        : {
            heading: t("account.profile.heading"),
            busy: state.busy,
            links: [
              { target: "cloud-sync", label: t("account.profile.cloudSync") },
              { target: "save-data", label: t("settings.saveData.title") },
              { target: "stats", label: t("stats.title") },
              { target: "trophies", label: t("title.trophyRoom") },
              { target: "past-games", label: t("title.pastGames") },
            ],
          },
    confirm: confirm ?? deleting ?? removing ?? removeMoved ?? dropMoved,
  } satisfies AccountPageModel;
  switch (status.kind) {
    case "unavailable":
      return { ...base, notice: { tone: "info", text: t("account.unavailable"), action: null } };
    case "offline":
      return { ...base, notice: { tone: "info", text: t("account.offline"), action: t("account.tryAgain") } };
    case "error":
      if (status.code)
        return { ...base, notice: { tone: "error", text: t(ERROR_KEYS[status.code]), action: t("account.tryAgain") } };
      // The raw message is the service's (English); the line above it is ours, in the player's language.
      return {
        ...base,
        notice: { tone: "error", text: t("account.error"), detail: status.message, action: t("account.tryAgain") },
      };
    case "deleting":
      return {
        ...base,
        notice: {
          tone: "error",
          text: t("account.deleting.text"),
          action: null,
          finish: { label: t("account.deleting.finish"), busy: state.busy },
        },
      };
    case "recovery-link":
      return {
        ...base,
        notice: {
          tone: "info",
          text: t("account.recovery.text"),
          action: null,
          choices: {
            use: t("account.recovery.use"),
            keep: t("account.recovery.keep"),
            show: state.recoveryCode ? null : t("account.recovery.show"),
          },
          code: state.recoveryCode ? t("account.recovery.code", { code: recoveryCodeText(state.recoveryCode) }) : null,
        },
      };
    case "existing-saves":
      return {
        ...base,
        existing: existingSaves(status.preview, status.accountEmpty === true, status.move === true, state),
      };
    case "signed-in": {
      const parts = accountDataParts(state.data, state.busy);
      // A picked save file takes the page until it is added or cancelled.
      if (!parts.data) return { ...base, ...parts, move: null, profile: null, confirm: null };
      // So does choosing and reviewing what moves to another account.
      if (moveSt.step) {
        return {
          ...base,
          move: null,
          profile: null,
          confirm: null,
          movePick: moveSt.step === "pick" ? movePickModel(moveSt) : null,
          moveReview: moveSt.step === "review" ? moveReviewModel(moveSt) : null,
        };
      }
      return {
        ...base,
        ...parts,
        moveEntry: moveEntryModel(moveSt, state.busy || state.data.writing),
        methods: input.methods ? methodsModel(input.methods, stale ? "" : state.data.methods.draft) : null,
        space: stale || input.online === false ? null : spaceModel(state.data.methods.space),
        devices: {
          heading: t("account.devices.heading"),
          busy: state.busy,
          rows: status.devices.map((device) => deviceRow(device, state)),
          signOutOthers: {
            label: t("account.devices.signOutOthers"),
            disabled: !status.devices.some((device) => !device.current),
          },
          signOutThis: t("account.devices.signOutThis"),
          deleteAccount: t("account.devices.delete"),
        },
      };
    }
    default: {
      const notice =
        status.kind === "signed-out" && status.deleted
          ? { tone: "info" as const, text: t("account.deleted"), action: null }
          : null;
      const emailCode = status.kind === "signing-in" && status.method === "email" && status.emailSentTo !== undefined;
      const step =
        status.kind === "app-waiting"
          ? "app-waiting"
          : status.kind === "app-code"
            ? "app-code"
            : status.kind === "signed-out" && input.inApp
              ? "app-browser"
              : status.kind === "signing-in" && !emailCode
                ? "waiting"
                : emailCode
                  ? "email-code"
                  : state.emailOpen
                    ? "email-address"
                    : "choose";
      const provider =
        status.kind === "signing-in" && status.method !== "email" ? t(`account.provider.${status.method}`) : "";
      return {
        ...base,
        notice,
        signIn: {
          step,
          heading: t("account.signIn.heading"),
          busy: state.busy,
          forApp: forApp ? { heading: t("account.app.forAppHeading"), note: t("account.app.forAppNote") } : null,
          app: appWords(state, status.kind === "app-code" ? status.code : ""),
          google: t("account.signIn.google"),
          discord: t("account.signIn.discord"),
          email: t("account.signIn.email"),
          waiting: provider ? t("account.waiting.provider", { provider }) : t("account.waiting.email"),
          cancel: t("account.cancel"),
          address: {
            label: t("account.email.label"),
            placeholder: t("account.email.placeholder"),
            value: state.email,
            send: t("account.email.send"),
            other: t("account.email.other"),
          },
          code: {
            sentTo: t("account.email.sentTo", {
              address: status.kind === "signing-in" ? (status.emailSentTo ?? state.email) : state.email,
            }),
            label: t("account.email.codeLabel"),
            placeholder: t("account.email.codePlaceholder"),
            value: state.code,
            verify: t("account.email.verify"),
            cancel: t("account.cancel"),
          },
        },
      };
    }
  }
}
