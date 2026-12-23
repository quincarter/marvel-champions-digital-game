/**
 * "Cloud space used" (issue #1159): the signed-in device's own space, read the way sync reads it (`SpaceInfo`), and the
 * words for it. Anything unknown draws nothing.
 */
import type { AccountSpaceModel } from "../../components/account/shared/account-methods.types.js";
import { artLanguageNow } from "../../art/art-source.js";
import { t } from "../../i18n/translate.js";
import type { AccountSpaceBytes } from "../../shared/stores/account-methods.state.js";

/** From here the page says what to do. */
export const SPACE_WARN_AT = 0.8;

export type ReadAccountSpace = () => Promise<AccountSpaceBytes | null>;

/** Null when signed out or the service can't say. */
export const readAccountSpace: ReadAccountSpace = async () => {
  const [{ spaceInfo }, { accountCredentials, loadAccountSession }] = await Promise.all([
    import("../../sync/sync-api.js"),
    import("../../sync/account/account-session.js"),
  ]);
  const session = loadAccountSession(localStorage);
  if (!session) return null;
  const got = await spaceInfo(await accountCredentials(session));
  return got.ok ? { used: got.info.bytes, max: got.info.maxBytes } : null;
};

/** "512 KB", "2.1 MB": `formatBytes`'s units, with the card language's decimal mark. */
function sizeOf(bytes: number): string {
  const [unit, value] =
    bytes < 1024
      ? (["byte", bytes] as const)
      : bytes < 1024 * 1024
        ? (["kilobyte", bytes / 1024] as const)
        : (["megabyte", bytes / (1024 * 1024)] as const);
  return new Intl.NumberFormat(artLanguageNow(), {
    style: "unit",
    unit,
    maximumFractionDigits: unit === "megabyte" && value < 10 ? 1 : 0,
  }).format(value);
}

export function spaceModel(space: AccountSpaceBytes | null): AccountSpaceModel | null {
  if (!space || !(space.max > 0) || !(space.used >= 0)) return null;
  const fraction = Math.min(1, space.used / space.max);
  return {
    heading: t("account.space.heading"),
    text: t("account.space.used", { used: sizeOf(space.used), max: sizeOf(space.max) }),
    fraction,
    warning: fraction >= 1 ? t("account.space.full") : fraction >= SPACE_WARN_AT ? t("account.space.near") : null,
  };
}
