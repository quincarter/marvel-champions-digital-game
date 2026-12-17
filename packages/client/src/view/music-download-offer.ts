/**
 * The Music player's offer to download the music (#1486), for a player in the installed app who left it out of the
 * first-launch download: one line and a Download button (and Wait for Wi-Fi on mobile data), or the download's progress
 * while it runs. Words and numbers only; the store does the work (`shared/stores/media-download.store.ts`).
 */
import type { CardLanguage } from "../art/card-language.js";
import { t } from "../i18n/translate.js";
import type { MediaDownloadStore } from "../shared/stores/media-download.store.js";
import { mediaSettingsParts, roomShort } from "./media-settings-model.js";
import { bytesLabel, markPartChoice, percentLabel } from "./media-setup-model.js";

export interface MusicDownloadOffer {
  readonly text: string;
  /** Download on mobile data is the player's choice to use it; on Wi-Fi it stays Wi-Fi only. `disabled` says why not. */
  readonly download: { readonly label: string; readonly disabled?: string } | null;
  /** On mobile data: start now, but only over Wi-Fi. */
  readonly wifi: { readonly label: string } | null;
  /** While the music downloads: 0 to 1, and the line under it. */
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
  const music = mediaSettingsParts(store.packs, lang, store.installedNames.get(), planned).find(
    (part) => part.part === "music",
  );
  if (!music) return null;
  if (music.downloading) {
    const fraction = store.summary.get().fraction;
    return {
      text: t("music.download.text"),
      download: null,
      wifi: null,
      progress: { fraction, line: t("music.download.downloading", { percent: percentLabel(fraction, lang) }) },
    };
  }
  if (music.state === "installed") return null;
  const state = store.mediaState.get();
  const metered = state?.metered === true;
  const busy = running || store.removing.get();
  const noRoom = state !== null && roomShort(music.missingBytes, state.freeBytes);
  const reason = noRoom ? t("media.settings.noRoom") : busy ? t("media.settings.downloading") : undefined;
  return {
    text: metered ? `${t("music.download.text")} ${t("media.parts.metered")}` : t("music.download.text"),
    download: {
      label: t("media.parts.download", { size: bytesLabel(music.missingBytes, lang) }),
      ...(reason ? { disabled: reason } : {}),
    },
    wifi: metered && !reason ? { label: t("media.parts.waitWifi") } : null,
    progress: null,
  };
}

/** Starts the music download: `wifiOnly` for Wait for Wi-Fi, else on mobile data only when that is the connection now. */
export function startMusicDownload(store: MediaDownloadStore, lang: CardLanguage, waitForWifi: boolean): void {
  markPartChoice("music", true);
  const wifiOnly = waitForWifi || store.mediaState.get()?.metered !== true;
  void store.start(lang, new Set(["music"]), { wifiOnly });
}
