/**
 * The offer to download one part where the player would use it (the music in the Music player, #1486; the version 2 style
 * pictures at the Card art style setting): one line and a Download button (and Wait for Wi-Fi on mobile data), or the
 * download's progress while it runs. Words and numbers only; the store does the work
 * (`shared/stores/media-download.store.ts`).
 */
import type { CardLanguage } from "../art/card-language.js";
import { t, type MessageKey } from "../i18n/translate.js";
import { partBundled } from "../platform/media-bundled.js";
import type { MediaDownloadStore } from "../shared/stores/media-download.store.js";
import { CANCELLED, METERED, type MediaPart } from "./media-download-model.js";
import { mediaSettingsParts, partialBytes, roomShort } from "./media-settings-model.js";
import { startPartsDownload } from "./media-offer.js";
import { bytesLabel, percentLabel } from "./media-setup-model.js";

export interface PartDownloadOffer {
  readonly text: string;
  /** Why the last try stopped: waiting for Wi-Fi, or a failure; empty when nothing went wrong. */
  readonly notice: string;
  /** Download on mobile data is the player's choice to use it; on Wi-Fi it stays Wi-Fi only. `disabled` says why not. */
  readonly download: { readonly label: string; readonly disabled?: string } | null;
  /** On mobile data: start now, but only over Wi-Fi. */
  readonly wifi: { readonly label: string } | null;
  /** While the part downloads (or waits its turn behind the cards): 0 to 1, and the line under it. */
  readonly progress: { readonly fraction: number; readonly line: string } | null;
}

/** A part with an offer of its own, and its words. */
const WORDS = {
  music: {
    text: "music.download.text",
    downloading: "music.download.downloading",
    queued: "music.download.queued",
  },
  v2Art: {
    text: "v2Art.download.text",
    downloading: "v2Art.download.downloading",
    queued: "v2Art.download.queued",
  },
} as const satisfies Partial<Record<MediaPart, Record<string, MessageKey>>>;
export type OfferedPart = keyof typeof WORDS;

/** The offer, or null when there is nothing to offer: on the web, where the build carries the part, once it is in. */
export function partDownloadOffer(
  store: MediaDownloadStore | null,
  lang: CardLanguage,
  offered: OfferedPart,
  carried: boolean = partBundled(offered, lang),
): PartDownloadOffer | null {
  // Nor while the folder the player chose is missing: Settings says so.
  if (!store?.available || carried || store.mediaState.get()?.missing) return null;
  const words = WORDS[offered];
  const running = store.running.get();
  const planned = running ? new Set(store.plan.get().map((p) => p.name)) : new Set<string>();
  const part = mediaSettingsParts(
    store.packs,
    lang,
    store.installedNames.get(),
    planned,
    store.presentNames.get(),
  ).find((p) => p.part === offered);
  if (!part) return null;
  if (part.downloading) {
    // The part's own progress, not the whole run's: the cards go first.
    const own = store.parts.get().find((p) => p.part === offered);
    const fraction = own && own.bytes > 0 ? own.doneBytes / own.bytes : 0;
    const { blockingDone, current } = store.summary.get();
    const queued = !own || own.state === "queued";
    // Queued with nothing ahead of it, it is only waiting for its first bytes.
    const line =
      queued && !blockingDone
        ? t(words.queued)
        : queued && current !== null && !part.packs.includes(current)
          ? t("media.parts.waitsTurn")
          : t(words.downloading, { percent: percentLabel(fraction, lang) });
    const label = t("media.parts.download", { size: bytesLabel(part.missingBytes, lang) });
    return {
      text: t(words.text),
      notice: "",
      download: { label, disabled: line },
      wifi: null,
      progress: { fraction, line },
    };
  }
  // Installed, or an older version on disk that still plays (its update comes with the next catch-up): nothing to offer.
  if (part.state === "installed" || part.installedPacks.length === part.packs.length) return null;
  const state = store.mediaState.get();
  const metered = state?.metered === true;
  const busy = running || store.removing.get() || state?.running === true;
  const have = partialBytes(
    store.packs.filter((p) => part.packs.includes(p.name)),
    state,
  );
  const noRoom = state !== null && state.freeBytes !== null && roomShort(part.missingBytes, state.freeBytes, have);
  const reason = noRoom ? t("media.settings.noRoom") : busy ? t("media.settings.downloading") : undefined;
  // How the last run that carried the part ended, as Settings says it: a cancel is no failure.
  const ownPacks = new Set(part.packs);
  const errors = running
    ? []
    : store.summary
        .get()
        .failed.filter((f) => ownPacks.has(f.name) && f.error !== CANCELLED)
        .map((f) => f.error);
  const waiting = errors.length > 0 && errors.every((error) => error === METERED);
  const failed = errors.length > 0 && !waiting;
  const notice = waiting ? t("media.splash.waitingWifi") : failed ? t("media.splash.failed") : "";
  return {
    text: metered && !waiting ? `${t(words.text)} ${t("media.parts.metered")}` : t(words.text),
    notice,
    download: {
      label: failed
        ? t("media.splash.retry")
        : t("media.parts.download", { size: bytesLabel(part.missingBytes, lang) }),
      ...(reason ? { disabled: reason } : {}),
    },
    wifi: metered && !reason && !waiting ? { label: t("media.parts.waitWifi") } : null,
    progress: null,
  };
}

/** An offer's two buttons: `download` (Download, on mobile data too) and `download-wifi` (Wait for Wi-Fi). */
export const PART_DOWNLOAD_KEYS = { now: "download", wifi: "download-wifi" } as const;

/** Answers a press on one of `PART_DOWNLOAD_KEYS` (true), or false for any other key. */
export function pressPartDownload(
  store: MediaDownloadStore | null,
  lang: CardLanguage,
  offered: OfferedPart,
  key: string,
): boolean {
  if (key !== PART_DOWNLOAD_KEYS.now && key !== PART_DOWNLOAD_KEYS.wifi) return false;
  if (store) startPartsDownload(store, lang, new Set([offered]), key === PART_DOWNLOAD_KEYS.wifi);
  return true;
}
