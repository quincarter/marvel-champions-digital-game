/**
 * The Music player's offer to download the music (#1486), for a player in the installed app who left it out of the
 * first-launch download: one line and a Download button (and Wait for Wi-Fi on mobile data), or the download's progress
 * while it runs. Words and numbers only; the store does the work (`shared/stores/media-download.store.ts`).
 */
import type { CardLanguage } from "../art/card-language.js";
import { t } from "../i18n/translate.js";
import type { MediaDownloadStore } from "../shared/stores/media-download.store.js";
import { CANCELLED, METERED } from "./media-download-model.js";
import { mediaSettingsParts, partialBytes, roomShort } from "./media-settings-model.js";
import { bytesLabel, markPartChoice, markWaitForWifi, percentLabel } from "./media-setup-model.js";

export interface MusicDownloadOffer {
  readonly text: string;
  /** Why the last try stopped: waiting for Wi-Fi, or a failure; empty when nothing went wrong. */
  readonly notice: string;
  /** Download on mobile data is the player's choice to use it; on Wi-Fi it stays Wi-Fi only. `disabled` says why not. */
  readonly download: { readonly label: string; readonly disabled?: string } | null;
  /** On mobile data: start now, but only over Wi-Fi. */
  readonly wifi: { readonly label: string } | null;
  /** While the music downloads (or waits its turn behind the cards): 0 to 1, and the line under it. */
  readonly progress: { readonly fraction: number; readonly line: string } | null;
}

/** The offer, or null when there is nothing to offer: on the web, in a build that carries its music, once it is in. */
export function musicDownloadOffer(
  store: MediaDownloadStore | null,
  lang: CardLanguage,
  musicCarried: boolean,
): MusicDownloadOffer | null {
  if (!store?.available || musicCarried) return null;
  const running = store.running.get();
  const planned = running ? new Set(store.plan.get().map((p) => p.name)) : new Set<string>();
  const music = mediaSettingsParts(
    store.packs,
    lang,
    store.installedNames.get(),
    planned,
    store.presentNames.get(),
  ).find((part) => part.part === "music");
  if (!music) return null;
  if (music.downloading) {
    // The music's own progress, not the whole run's: the cards go first.
    const part = store.parts.get().find((p) => p.part === "music");
    const fraction = part && part.bytes > 0 ? part.doneBytes / part.bytes : 0;
    const line =
      !part || part.state === "queued"
        ? t("music.download.queued")
        : t("music.download.downloading", { percent: percentLabel(fraction, lang) });
    return { text: t("music.download.text"), notice: "", download: null, wifi: null, progress: { fraction, line } };
  }
  // Installed, or an older version on disk that still plays (its update comes with the next catch-up): nothing to offer.
  if (music.state === "installed" || music.installedPacks.length === music.packs.length) return null;
  const state = store.mediaState.get();
  const metered = state?.metered === true;
  const busy = running || store.removing.get() || state?.running === true;
  const have = partialBytes(
    store.packs.filter((p) => music.packs.includes(p.name)),
    state,
  );
  const noRoom = state !== null && state.freeBytes !== null && roomShort(music.missingBytes, state.freeBytes, have);
  const reason = noRoom ? t("media.settings.noRoom") : busy ? t("media.settings.downloading") : undefined;
  // How the last run that carried the music ended, as Settings says it: a cancel is no failure.
  const musicPacks = new Set(music.packs);
  const errors = running
    ? []
    : store.summary
        .get()
        .failed.filter((f) => musicPacks.has(f.name) && f.error !== CANCELLED)
        .map((f) => f.error);
  const waiting = errors.length > 0 && errors.every((error) => error === METERED);
  const failed = errors.length > 0 && !waiting;
  const notice = waiting ? t("media.splash.waitingWifi") : failed ? t("media.splash.failed") : "";
  return {
    text: metered && !waiting ? `${t("music.download.text")} ${t("media.parts.metered")}` : t("music.download.text"),
    notice,
    download: {
      label: failed
        ? t("media.splash.retry")
        : t("media.parts.download", { size: bytesLabel(music.missingBytes, lang) }),
      ...(reason ? { disabled: reason } : {}),
    },
    wifi: metered && !reason && !waiting ? { label: t("media.parts.waitWifi") } : null,
    progress: null,
  };
}

/** Starts the music download: `wifiOnly` for Wait for Wi-Fi, else on mobile data only when that is the connection now. */
export function startMusicDownload(store: MediaDownloadStore, lang: CardLanguage, waitForWifi: boolean): void {
  markPartChoice("music", true);
  if (waitForWifi) markWaitForWifi();
  const wifiOnly = waitForWifi || store.mediaState.get()?.metered !== true;
  void store.start(lang, new Set(["music"]), { wifiOnly });
}

/** The music player's two download keys: `download` (Download, on mobile data too) and `download-wifi` (Wait for Wi-Fi). */
export const MUSIC_DOWNLOAD_KEYS = { now: "download", wifi: "download-wifi" } as const;

/** Answers a press on one of `MUSIC_DOWNLOAD_KEYS` (true), or false for any other key. */
export function pressMusicDownload(store: MediaDownloadStore | null, lang: CardLanguage, key: string): boolean {
  if (key !== MUSIC_DOWNLOAD_KEYS.now && key !== MUSIC_DOWNLOAD_KEYS.wifi) return false;
  if (store) startMusicDownload(store, lang, key === MUSIC_DOWNLOAD_KEYS.wifi);
  return true;
}
