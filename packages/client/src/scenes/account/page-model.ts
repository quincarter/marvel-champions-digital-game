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
} from "../../components/account/shared/account-models.types.js";
import type { AccountPageModel } from "../../views/account/mc-account-page/mc-account-page.types.js";
import { artLanguageNow } from "../../art/art-source.js";
import { t } from "../../i18n/translate.js";
import type { AccountState } from "../../shared/stores/account.store.js";
import type { AccountDevice, AccountErrorCode, AccountStatus } from "../../shared/stores/account.store.types.js";
import { recoveryCodeText } from "../../view/sync-model.js";
import { campaignFrameOf } from "../../view/campaign-frame.js";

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

export function buildAccountPage(input: AccountPageInput): AccountPageModel {
  const { status, state, size } = input;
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
    profile: {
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
    confirm: confirm ?? deleting,
  } satisfies AccountPageModel;
  switch (status.kind) {
    case "unavailable":
      return { ...base, notice: { tone: "info", text: t("account.unavailable"), action: null } };
    case "offline":
      return { ...base, notice: { tone: "info", text: t("account.offline"), action: null } };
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
    case "signed-in":
      return {
        ...base,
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
    default: {
      // The website opened by an installed app: the framing holds through the provider and email steps (the status then
      // says only "signing in", so the page remembers it in `state.forApp`).
      const forApp =
        (status.kind === "signed-out" && status.forApp === true) || (status.kind === "signing-in" && state.forApp);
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
        // Not on the website's sign-in for an app: those pages are for one job, and a profile link would leave it.
        profile: forApp || status.kind === "app-code" ? null : base.profile,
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
