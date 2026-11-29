/**
 * The Title footer's version stamp: which build of the client the player is actually running.
 *
 * A native app (Tauri desktop, Capacitor mobile) is built from a release tag, so it is exactly the release it's
 * stamped with. The web app is rebuilt by Netlify on every push to `main`, and a merged change reaches it long before
 * the release PR that names it — so on the web the release version alone would under-state it. There, the build's
 * commit rides along as semver build metadata: `v0.7.0+a1b2c3d` is "0.7.0, plus whatever landed up to a1b2c3d".
 *
 * The two web channels CI deploys (`buildChannel()`, CONTRIBUTING.md "Deploy channels") say it their own way: the live
 * site is built from the release tag, so it is exactly that release (`v1.0.0`); the beta site is main as it stands, and
 * carries its commit as a pre-release (`v1.0.0-abc1234`), which is also the version it gives rooms (`roomAppVersion`),
 * so a beta player and a release player are told they run different versions rather than different builds of one.
 */
import { BASE_CARD_LANGUAGE, type CardLanguage } from "../art/card-language.js";
import type { Platform } from "../platform/platform.js";
import { t } from "../i18n/translate.js";
import { STEAM_SCRIPT_TAG } from "./steam-update.js";

export function appVersionText(
  version: string,
  platform: Platform,
  commit: string,
  language: CardLanguage = BASE_CARD_LANGUAGE,
  steamScript = false,
  channel: BuildChannel = buildChannel(),
): string {
  const release =
    platform !== "web" || channel === "release" || commit === ""
      ? `v${version}`
      : channel === "beta"
        ? `v${channelVersionOf(version, channel, commit)}`
        : `v${version}+${commit}`;
  // A build in another card language says so (`art/card-language.ts`), so a bug report names which art it ran with.
  const built = language === BASE_CARD_LANGUAGE ? release : `${release} · ${language.toUpperCase()}`;
  // And an install the Install for Steam script looks after says that (`platform/steam-install.ts`).
  return steamScript ? `${built} · ${STEAM_SCRIPT_TAG}` : built;
}

/** The short commit this bundle was built from, or "" (a test run, or a build with no git to ask). */
export function buildCommit(): string {
  return typeof __BUILD_COMMIT__ === "string" ? __BUILD_COMMIT__ : "";
}

/** The web channel a build was made for (`__BUILD_CHANNEL__`): the live site, the beta site, or neither (""). */
export type BuildChannel = "release" | "beta" | "";

/** This bundle's channel, or "" (a test run, a preview, a local or native build). */
export function buildChannel(): BuildChannel {
  const channel = typeof __BUILD_CHANNEL__ === "string" ? __BUILD_CHANNEL__ : "";
  return channel === "release" || channel === "beta" ? channel : "";
}

/**
 * The version a build is on, as rooms compare it: `<release>-<commit>` on the beta site (main runs ahead of the
 * release it still names), else the release itself. Saves and packs keep using the plain release (`CLIENT_VERSION`),
 * so a beta build reads the same saves and installs the same packs as the release it grew from.
 */
export function channelVersionOf(version: string, channel: BuildChannel, commit: string): string {
  return channel === "beta" && commit !== "" ? `${version}-${commit}` : version;
}

/** `RoomBuild.appVersion` for this bundle (`channelVersionOf`). */
export const roomAppVersion = (version: string): string => channelVersionOf(version, buildChannel(), buildCommit());

/** The Title footer's stamp before the version: "Beta" on the beta site, nothing elsewhere. */
export const channelBadgeOf = (channel: BuildChannel = buildChannel()): string | null =>
  channel === "beta" ? t("title.betaBadge") : null;

/** The rules fingerprint of this bundle (engine, cards, content source), or "" (a test run): `RoomBuild.rules`. */
export function rulesFingerprint(): string {
  return typeof __RULES_FINGERPRINT__ === "string" ? __RULES_FINGERPRINT__ : "";
}

/** The GitHub release page for `version`: what the footer's "Release notes" link opens. */
export const releaseNotesUrl = (version: string): string =>
  `https://github.com/quincarter/marvel-champions-digital-game/releases/tag/v${version}`;

/** One button of the Title's update banner. */
export interface UpdateAction {
  /** Also its focus stop on the Title menu. */
  readonly id: "update-notes" | "update-download" | "update-steam" | "update-install";
  readonly label: string;
  /** Null for the one that opens the update panel instead of a link. */
  readonly url: string | null;
}

/** The banner's close button: a focus stop and a button id, not a link (it hides the banner for that release). */
export const UPDATE_DISMISS_ID = "update-dismiss";

/** The "restart to apply" banner's button (issue #843): quits so the downloaded update installs. */
export const UPDATE_RESTART_ID = "update-restart";

/**
 * What the update banner offers (`platform/update-check.ts`): the changelog and this install's own installer. When
 * the installer isn't known, one button to the release page, which has both. An install the Install for Steam script
 * can update gets that instead of a download (`scenes/steam-update.ts`).
 */
export function updateActions(
  update: { readonly downloadUrl: string | null; readonly notesUrl: string },
  steamScript = false,
  selfUpdate = false,
): readonly UpdateAction[] {
  // An install that updates itself (`platform/self-update.ts`) opens the same panel, with this install's installer.
  if (selfUpdate && !steamScript && update.downloadUrl !== null) {
    return [
      { id: "update-notes", label: t("title.updateNotes"), url: update.notesUrl },
      { id: "update-install", label: t("title.updateInstall"), url: null },
    ];
  }
  if (steamScript) {
    return [
      { id: "update-notes", label: t("title.updateNotes"), url: update.notesUrl },
      { id: "update-steam", label: t("title.updateInstall"), url: null },
    ];
  }
  if (update.downloadUrl === null) return [{ id: "update-notes", label: t("title.viewRelease"), url: update.notesUrl }];
  return [
    { id: "update-notes", label: t("title.updateNotes"), url: update.notesUrl },
    { id: "update-download", label: t("title.updateDownload"), url: update.downloadUrl },
  ];
}
