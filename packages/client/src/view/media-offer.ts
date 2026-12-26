/**
 * The media the Title's banner tells the installed app's player about (#1721), for one past the first-launch flow:
 *
 * - `new`: a part they were never asked about (the art, for one whose first launch was before it was a download). It is
 *   offered until they download it or close the banner. A part they turned down or removed is not offered again.
 * - `waiting`: a download that waits for Wi-Fi (an update's changed pictures, on mobile data), with the way to start it
 *   now. Closing it is remembered for those packs, so the next change is told again.
 * - `failed`: a download they started from the banner did not finish, with Try again, until they close it or it is in.
 *
 * Words and choices only; the store does the work (`shared/stores/media-download.store.ts`).
 */
import type { CardLanguage } from "../art/card-language.js";
import { t } from "../i18n/translate.js";
import { mediaBundled } from "../platform/media-bundled.js";
import type { MediaPackRequest } from "../platform/native-media.js";
import type { MediaDownloadStore } from "../shared/stores/media-download.store.js";
import { state as signal, watch } from "../shared/stores/signals.js";
import { duePacks, partOf, type MediaPart } from "./media-download-model.js";
import { partialBytes, roomShort } from "./media-settings-model.js";
import {
  bytesLabel,
  defaultParts,
  forgetWaitKnown,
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
  retry: "media-retry",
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

/** What the player asked for from the banner, until it is in, cancelled or the banner is closed: it tells how that ends. */
interface Asked {
  readonly packs: readonly MediaPackRequest[];
  /** Try again keeps their choice: it does not take to mobile data what they started on Wi-Fi. */
  readonly wifiOnly: boolean;
}

const asked = signal<Asked | null>(null);
let stopAsked: (() => void) | null = null;

function forgetAsked(): void {
  stopAsked?.();
  stopAsked = null;
  asked.set(null);
}

/** Tests only: forget what the banner was asked for. */
export const resetMediaOfferForTests = forgetAsked;

/** Keeps what the player asked for once its start has been made: before that, nothing running would read as a failure. */
function followAsked(store: MediaDownloadStore, start: Promise<unknown>, next: Asked): void {
  forgetAsked();
  const follow = (): void => {
    forgetAsked();
    asked.set(next);
    const over = (): boolean => {
      const installed = store.installedNames.get();
      return store.cancelled.get() || next.packs.every((p) => installed.has(p.name));
    };
    const check = (): void => {
      if (over()) forgetAsked();
    };
    stopAsked = watch(over, check);
    check();
  };
  void start.then(follow, follow);
}

/** The packs asked for from the banner that did not come in, though nothing is under way: not those waiting for Wi-Fi. */
function failedPacks(store: MediaDownloadStore, lang: CardLanguage, record: MediaSetupRecord): MediaPackRequest[] {
  const installed = store.installedNames.get();
  const waiting = new Set(waitingPacks(store).map((p) => p.name));
  // "Remove all" forgets the choices, `finished` with them.
  if (!record.finished && !record.playNow) return [];
  return (asked.get()?.packs ?? []).filter((p) => {
    const part = partOf(p, lang);
    return part !== null && !record.removed.includes(part) && !installed.has(p.name) && !waiting.has(p.name);
  });
}

type MediaNews =
  | { readonly kind: "waiting"; readonly packs: readonly MediaPackRequest[] }
  | { readonly kind: "failed"; readonly packs: readonly MediaPackRequest[]; readonly noRoom: boolean }
  | { readonly kind: "new"; readonly packs: readonly MediaPackRequest[]; readonly parts: ReadonlySet<MediaPart> };

/**
 * What there is to tell, which the words and the presses both go by. Null on the web, in a build that carries its media,
 * before the launch has decided what it downloads by itself, while anything is under way, or with no news.
 */
function mediaNews(store: MediaDownloadStore | null, lang: CardLanguage): MediaNews | null {
  if (!store?.available || mediaBundled() || !store.launchChecked.get()) return null;
  const state = store.mediaState.get();
  if (state === null || state.running || store.starting.get() || store.running.get()) return null;
  if (store.removing.get() || store.checking.get()) return null;
  const noRoom = (packs: readonly MediaPackRequest[]): boolean =>
    state.freeBytes !== null && roomShort(bytesOf(packs), state.freeBytes, partialBytes(packs, state));
  const record = readMediaSetup();
  const failed = failedPacks(store, lang, record);
  if (failed.length > 0) return { kind: "failed", packs: failed, noRoom: noRoom(failed) };
  const waiting = waitingPacks(store);
  // Only on mobile data: with no network "Download now" could not work (iOS calls that a wait for Wi-Fi too).
  const untold = state.metered && waiting.some((p) => !record.waitKnown.includes(p.sha256.toLowerCase()));
  if (untold && !noRoom(waiting)) return { kind: "waiting", packs: waiting };
  const parts = unaskedParts(store.packs, lang, store.presentNames.get(), record);
  if (parts.size === 0) return null;
  const due = duePacks(store.packs, lang, parts, store.installedNames.get());
  // No button could start it: Settings says why, and the offer comes once there is room.
  return noRoom(due) ? null : { kind: "new", packs: due, parts };
}

/** What the banner says, or null with nothing to tell. */
export function mediaOffer(store: MediaDownloadStore | null, lang: CardLanguage): MediaOffer | null {
  const news = mediaNews(store, lang);
  if (!store || !news) return null;
  const state = store.mediaState.get();
  const left = (): string =>
    t("title.mediaLeft", { size: bytesLabel(bytesOf(news.packs) - partialBytes(news.packs, state), lang) });
  if (news.kind === "failed")
    return {
      heading: t("title.mediaFailed"),
      detail: news.noRoom ? t("media.settings.noRoom") : left(),
      buttons: news.noRoom ? [] : [{ key: MEDIA_OFFER_KEYS.retry, label: t("media.splash.retry"), kind: "primary" }],
    };
  if (news.kind === "waiting")
    return {
      heading: t("title.mediaWaiting"),
      detail: left(),
      buttons: [{ key: MEDIA_OFFER_KEYS.now, label: t("title.mediaNow"), kind: "primary" }],
    };
  const { parts } = news;
  const detail = parts.size > 1 ? "title.mediaNewBoth" : parts.has("art") ? "title.mediaNewArt" : "title.mediaNewMusic";
  return {
    heading: t("title.mediaNew"),
    // The size here, not on the button: beside Wait for Wi-Fi a phone has no room for it there.
    detail: `${t(detail)} · ${bytesLabel(bytesOf(news.packs), lang)}`,
    buttons: [
      { key: MEDIA_OFFER_KEYS.download, label: t("title.mediaDownload"), kind: "primary" },
      ...(state?.metered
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
): Promise<unknown> {
  for (const part of parts) markPartChoice(part, true);
  const due = duePacks(store.packs, lang, parts, store.installedNames.get());
  if (waitForWifi) {
    markWaitForWifi();
    // They chose to wait: the Title need not tell them so. The parts join what already waits, if anything does.
    markWaitKnown([...waitingPacks(store), ...due]);
  } else forgetWaitKnown(due);
  const wifiOnly = waitForWifi || store.mediaState.get()?.metered !== true;
  return store.start(lang, parts, { wifiOnly });
}

/** Answers a press on the banner (`MEDIA_OFFER_KEYS`). */
export function pressMediaOffer(store: MediaDownloadStore | null, lang: CardLanguage, key: string): void {
  const news = mediaNews(store, lang);
  if (!store || !news) return;
  if (key === MEDIA_OFFER_KEYS.close) {
    if (news.kind === "failed") forgetAsked();
    else if (news.kind === "waiting") markWaitKnown(news.packs);
    else markPartsAsked(news.parts);
  } else if (news.kind === "failed") {
    const wifiOnly = asked.get()?.wifiOnly ?? true;
    if (key !== MEDIA_OFFER_KEYS.retry) return;
    const parts = new Set(news.packs.map((p) => partOf(p, lang)).filter((part) => part !== null));
    followAsked(store, store.start(lang, parts, { wifiOnly }), { packs: news.packs, wifiOnly });
  } else if (news.kind === "waiting") {
    if (key !== MEDIA_OFFER_KEYS.now) return;
    forgetWaitKnown(news.packs);
    followAsked(store, store.stopWaiting(), { packs: news.packs, wifiOnly: false });
  } else if (key === MEDIA_OFFER_KEYS.download || key === MEDIA_OFFER_KEYS.wifi) {
    const waitForWifi = key === MEDIA_OFFER_KEYS.wifi;
    const wifiOnly = waitForWifi || store.mediaState.get()?.metered !== true;
    followAsked(store, startPartsDownload(store, lang, news.parts, waitForWifi), { packs: news.packs, wifiOnly });
  }
}
