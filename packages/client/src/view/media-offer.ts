/**
 * The media the Title's banner tells the installed app's player about (#1721), for one past the first-launch flow:
 *
 * - `new`: a part they were never asked about (the art, for one whose first launch was before it was a download). It is
 *   offered until they download it or close the banner. A part they turned down or removed is not offered again.
 * - `waiting`: a download that waits for Wi-Fi (an update's changed pictures, on mobile data), with the way to start it
 *   now. Closing it is remembered for those packs, so the next change is told again.
 *
 * Words and choices only; the store does the work (`shared/stores/media-download.store.ts`).
 */
import type { CardLanguage } from "../art/card-language.js";
import { t } from "../i18n/translate.js";
import { mediaBundled } from "../platform/media-bundled.js";
import type { MediaPackRequest } from "../platform/native-media.js";
import type { MediaDownloadStore } from "../shared/stores/media-download.store.js";
import { duePacks, partOf, type MediaPart } from "./media-download-model.js";
import { partialBytes, roomShort } from "./media-settings-model.js";
import {
  bytesLabel,
  defaultParts,
  markPartChoice,
  markPartsAsked,
  markWaitForWifi,
  markWaitKnown,
  readMediaSetup,
  type MediaSetupRecord,
} from "./media-setup-model.js";

export const MEDIA_OFFER_KEYS = {
  download: "media-download",
  wifi: "media-wifi",
  now: "media-now",
  close: "media-close",
} as const;

export interface MediaOffer {
  readonly heading: string;
  readonly detail: string;
  readonly buttons: readonly {
    readonly key: string;
    readonly label: string;
    readonly kind: "primary" | "secondary";
  }[];
}

const bytesOf = (packs: readonly MediaPackRequest[]): number => packs.reduce((sum, p) => sum + p.size, 0);

/**
 * The parts the player was never asked about: of those the flow turns on by itself, the ones their record says nothing of
 * and no pack of which is on disk. Never the cards, which the flow and the catch-up see to.
 */
export function unaskedParts(
  packs: readonly MediaPackRequest[],
  lang: CardLanguage,
  present: ReadonlySet<string>,
  record: Pick<MediaSetupRecord, "finished" | "playNow" | "parts" | "removed" | "asked">,
): ReadonlySet<MediaPart> {
  if (!record.finished && !record.playNow) return new Set();
  const answered = new Set<MediaPart>(["cards", ...record.parts, ...record.removed, ...record.asked]);
  return new Set(
    [...defaultParts(lang)].filter((part) => {
      const own = packs.filter((pack) => partOf(pack, lang) === part);
      return !answered.has(part) && own.length > 0 && !own.some((pack) => present.has(pack.name));
    }),
  );
}

/** The packs that wait for Wi-Fi and are not in yet. */
function waitingPacks(store: MediaDownloadStore): MediaPackRequest[] {
  if (!store.waitingForWifi.get()) return [];
  const installed = store.installedNames.get();
  return store.plan.get().filter((p) => !installed.has(p.name));
}

/** What the banner says, or null: on the web, in a build that carries its media, while media downloads, or with no news. */
export function mediaOffer(store: MediaDownloadStore | null, lang: CardLanguage): MediaOffer | null {
  if (!store?.available || mediaBundled()) return null;
  const state = store.mediaState.get();
  if (state === null || state.running || store.running.get() || store.removing.get() || store.checking.get())
    return null;
  const record = readMediaSetup();
  const waiting = waitingPacks(store);
  // Only on mobile data: with no network "Download now" could not work (iOS calls that a wait for Wi-Fi too).
  if (state.metered && waiting.some((p) => !record.waitKnown.includes(p.sha256.toLowerCase()))) {
    return {
      heading: t("title.mediaWaiting"),
      detail: t("title.mediaWaitingDetail", {
        size: bytesLabel(bytesOf(waiting) - partialBytes(waiting, state), lang),
      }),
      buttons: [{ key: MEDIA_OFFER_KEYS.now, label: t("title.mediaNow"), kind: "primary" }],
    };
  }
  const parts = unaskedParts(store.packs, lang, store.presentNames.get(), record);
  if (parts.size === 0) return null;
  const due = duePacks(store.packs, lang, parts, store.installedNames.get());
  // No button could start it: Settings says why, and the offer comes once there is room.
  if (state.freeBytes !== null && roomShort(bytesOf(due), state.freeBytes, partialBytes(due, state))) return null;
  const detail = parts.size > 1 ? "title.mediaNewBoth" : parts.has("art") ? "title.mediaNewArt" : "title.mediaNewMusic";
  return {
    heading: t("title.mediaNew"),
    // The size here, not on the button: beside Wait for Wi-Fi a phone has no room for it there.
    detail: `${t(detail)} · ${bytesLabel(bytesOf(due), lang)}`,
    buttons: [
      {
        key: MEDIA_OFFER_KEYS.download,
        label: t("title.mediaDownload"),
        kind: "primary",
      },
      ...(state.metered
        ? [{ key: MEDIA_OFFER_KEYS.wifi, label: t("media.parts.waitWifi"), kind: "secondary" as const }]
        : []),
    ],
  };
}

/**
 * Downloads parts the player asks for outside the flow, and keeps them current from then on: `waitForWifi` for Wait for
 * Wi-Fi, else on mobile data only when that is the connection now.
 */
export function startPartsDownload(
  store: MediaDownloadStore,
  lang: CardLanguage,
  parts: ReadonlySet<MediaPart>,
  waitForWifi: boolean,
): void {
  for (const part of parts) markPartChoice(part, true);
  if (waitForWifi) {
    markWaitForWifi();
    // They chose to wait: the Title need not tell them so. The parts join what already waits, if anything does.
    markWaitKnown([...waitingPacks(store), ...duePacks(store.packs, lang, parts, store.installedNames.get())]);
  }
  const wifiOnly = waitForWifi || store.mediaState.get()?.metered !== true;
  void store.start(lang, parts, { wifiOnly });
}

/** Answers a press on the banner (`MEDIA_OFFER_KEYS`). */
export function pressMediaOffer(store: MediaDownloadStore | null, lang: CardLanguage, key: string): void {
  if (!store) return;
  if (key === MEDIA_OFFER_KEYS.now) return void store.stopWaiting();
  const parts = unaskedParts(store.packs, lang, store.presentNames.get(), readMediaSetup());
  if (key === MEDIA_OFFER_KEYS.close) {
    const waiting = waitingPacks(store);
    if (
      store.mediaState.get()?.metered &&
      waiting.some((p) => !readMediaSetup().waitKnown.includes(p.sha256.toLowerCase()))
    )
      markWaitKnown(waiting);
    else markPartsAsked(parts);
    return;
  }
  startPartsDownload(store, lang, parts, key === MEDIA_OFFER_KEYS.wifi);
}
