/**
 * "Ways to sign in" (issue #1159), pure: the controller's methods status and what is typed in, the words and the
 * section's model out. Null draws nothing.
 */
import type {
  AccountAddMethodModel,
  AccountMethodRowModel,
  AccountMethodsModel,
} from "../../components/account/shared/account-methods.types.js";
import type { AccountMethod, AccountMethodKind } from "@mc/sync-worker/account-protocol";
import { t } from "../../i18n/translate.js";
import type {
  AddMethodFailure,
  AddMethodStatus,
  SignInMethodsProblem,
  SignInMethodsStatus,
} from "../../shared/stores/account.store.types.js";

type Key = Parameters<typeof t>[0];

const PROBLEMS: Readonly<Record<SignInMethodsProblem, Key>> = {
  offline: "account.methods.problem.offline",
  unreachable: "account.methods.problem.unreachable",
  "rate-limited": "account.methods.problem.rateLimited",
  "last-method": "account.methods.problem.lastMethod",
  "linked-email": "account.methods.problem.linkedEmail",
  "method-refused": "account.methods.problem.refused",
};

const FAILURES: Readonly<Record<AddMethodFailure, Key>> = {
  "other-account": "account.methods.fail.otherAccount",
  "already-used": "account.methods.fail.alreadyUsed",
  declined: "account.methods.fail.declined",
  reconfirm: "account.methods.fail.reconfirm",
  expired: "account.methods.fail.expired",
  offline: "account.methods.fail.offline",
  "rate-limited": "account.methods.fail.rateLimited",
  general: "account.methods.fail.general",
};

export function methodName(kind: AccountMethodKind): string {
  if (kind === "google" || kind === "discord") return t(`account.provider.${kind}`);
  return t(kind === "email" ? "account.methods.email" : "account.methods.other");
}

/** "Google (ann@example.com)", or the name alone. */
export const methodTitle = (method: Pick<AccountMethod, "kind" | "label">): string =>
  method.label ? `${methodName(method.kind)} (${method.label})` : methodName(method.kind);

function row(
  method: AccountMethod,
  all: readonly AccountMethod[],
  removing: string | undefined,
): AccountMethodRowModel {
  const linked = method.kind === "email" && all.some((other) => other.kind === "google" || other.kind === "discord");
  return {
    id: method.id,
    name: methodName(method.kind),
    label: method.label,
    remove: method.removable ? t(removing === method.id ? "account.methods.removing" : "account.methods.remove") : null,
    why: method.removable ? null : t(linked ? "account.methods.why.linked" : "account.methods.why.only"),
  };
}

function addStep(
  add: AddMethodStatus,
  methods: readonly AccountMethod[] | null,
  draft: string,
): AccountAddMethodModel | null {
  if (add.kind === "none") return null;
  const method = methodName(add.adding);
  const base: AccountAddMethodModel = {
    heading: t("account.methods.add.heading", { method }),
    lines: [],
    error: null,
    providers: [],
    field: null,
    resend: null,
    site: null,
    again: null,
    leave: t("account.cancel"),
  };
  const email = (submit: Key, label: Key = "account.email.label"): AccountAddMethodModel["field"] => ({
    kind: "email",
    label: t(label),
    placeholder: t("account.email.placeholder"),
    value: draft,
    submit: t(submit),
  });
  const code = (): AccountAddMethodModel["field"] => ({
    kind: "code",
    label: t("account.email.codeLabel"),
    placeholder: t("account.email.codePlaceholder"),
    value: draft,
    submit: t("account.methods.verify"),
  });
  // Only the ways the account has; all of them while the list is not known.
  const has = (kind: AccountMethodKind): boolean => methods === null || methods.some((one) => one.kind === kind);
  switch (add.kind) {
    case "confirm":
      return {
        ...base,
        lines: [t("account.methods.confirm.why")],
        providers: (["google", "discord"] as const).filter(has).map((provider) => ({
          provider,
          label: t("account.methods.confirm.with", { method: methodName(provider) }),
        })),
        field: has("email")
          ? email(
              "account.email.send",
              // "Or" only after a provider's button.
              has("google") || has("discord") ? "account.methods.confirm.email" : "account.methods.confirm.emailOnly",
            )
          : null,
      };
    case "working":
      return { ...base, lines: [t("account.methods.working")] };
    case "confirm-code":
    case "new-code":
      return {
        ...base,
        lines: [t("account.email.sentTo", { address: add.sentTo })],
        error: add.codeExpired
          ? t("account.methods.codeExpired")
          : add.wrongCode
            ? t("account.methods.wrongCode")
            : null,
        field: add.codeExpired ? null : code(),
        resend: add.codeExpired ? t("account.methods.resend") : null,
      };
    case "new-email":
      return {
        ...base,
        lines: [t("account.methods.newEmail")],
        field: email("account.methods.newEmail.send", "account.methods.newEmail.label"),
      };
    case "added":
      return { ...base, lines: [t("account.methods.added", { method })], leave: t("account.methods.done") };
    case "failed":
      return {
        ...base,
        error: t(FAILURES[add.reason]),
        again: { kind: add.adding, label: t("account.tryAgain") },
        leave: t("account.methods.close"),
      };
    case "in-app":
      return {
        ...base,
        lines: [t("account.methods.inApp")],
        site: t("account.methods.openSite"),
        leave: t("account.methods.close"),
      };
  }
}

export function methodsModel(status: SignInMethodsStatus, draft: string): AccountMethodsModel | null {
  const { list, add } = status;
  if (list.kind === "unavailable" || (list.kind === "idle" && add.kind === "none")) return null;
  const methods = list.kind === "ready" ? list.methods : null;
  const removing = list.kind === "ready" ? list.removing : undefined;
  const has = (kind: AccountMethodKind): boolean => methods?.some((one) => one.kind === kind) ?? false;
  return {
    heading: t("account.methods.heading"),
    loading: list.kind === "loading" ? t("account.methods.loading") : null,
    failed: list.kind === "failed" ? { text: t(PROBLEMS[list.reason]), retry: t("account.tryAgain") } : null,
    problem: list.kind === "ready" && list.problem ? t(PROBLEMS[list.problem]) : null,
    rows: methods?.map((method) => row(method, methods, removing)) ?? [],
    inert: removing !== undefined || add.kind !== "none",
    // One Google and one Discord at most; another email is always possible.
    adds:
      methods && add.kind === "none" && removing === undefined
        ? (["google", "discord", "email"] as const)
            .filter((kind) => kind === "email" || !has(kind))
            .map((kind) => ({ kind, label: t("account.methods.add", { method: methodName(kind) }) }))
        : [],
    add: addStep(add, methods, draft),
  };
}
