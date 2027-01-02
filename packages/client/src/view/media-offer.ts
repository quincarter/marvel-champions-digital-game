/**
 * The media the Title's banner tells the installed app's player about (#1721), for one past the first-launch flow:
 *
 * - `missing`: the folder the player chose is not there (#1827), so the game has no pictures or music and downloads none.
 *   Also before the first-launch flow's end, which does not open meanwhile. Closing it holds until the game starts again.
 * - `new`: a part they were never asked about (the art, for one whose first launch was before it was a download). It is
 *   offered until they download it or close the banner. A part they turned down or removed is not offered again. So are
 *   the version 2 style pictures, only while the Card art style setting asks for them.
 * - `waiting`: a download that waits for Wi-Fi (an update's changed pictures, on mobile data), with the way to start it
 *   now. Closing it is remembered for those packs, so the next change is told again.
 * - `failed`: a download they asked for did not finish, with Try again, until they close it or start it again.
 *
 * Words and choices only; the store does the work (`shared/stores/media-download.store.ts`).
 */
import { cardArtStyleNow } from "../art/art-source.js";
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
  look: "media-look",
  folder: "media-folder",
  close: "media-close",
} as const;

export interface MediaOffer {
  readonly kind: MediaNews["kind"];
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
 * and no pack of which is on disk. Never the cards, which the flow and the catch-up see to. `v2Style` (the Card art style
 * setting is on Version 2) adds its pictures.
 */
export function unaskedParts(
  packs: readonly MediaPackRequest[],
  lang: CardLanguage,
  present: ReadonlySet<string>,
  record: Pick<MediaSetupRecord, "finished" | "playNow" | "parts" | "removed" | "asked">,
  v2Style = false,
): ReadonlySet<MediaPart> {
  if (!record.finished && !record.playNow) return new Set();
  const answered = new Set<MediaPart>(["cards", ...record.parts, ...record.removed, ...record.asked]);
  return new Set(
    [...defaultParts(lang), ...(v2Style ? (["v2Art"] as const) : [])].filter((part) => {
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

type MediaNews =
  | { readonly kind: "missing" }
  | { readonly kind: "waiting"; readonly packs: readonly MediaPackRequest[] }
  | { readonly kind: "failed"; readonly packs: readonly MediaPackRequest[]; readonly noRoom: boolean }
  | { readonly kind: "new"; readonly packs: readonly MediaPackRequest[]; readonly parts: ReadonlySet<MediaPart> };

/** The stores whose missing folder the player has been told of and closed the banner for. */
const missingClosed = new WeakSet<MediaDownloadStore>();

/**
 * What there is to tell, which the words and the presses both go by. Null on the web, in a build that carries its media,
 * while the app decides what to download by itself (at launch, after a card-language change), while anything is under
 * way, or with no news. A download the game began itself and that only partly stopped for Wi-Fi is none: the next launch
 * tries it again.
 */
function mediaNews(store: MediaDownloadStore | null, lang: CardLanguage): MediaNews | null {
  if (!store?.available || mediaBundled() || store.deciding.get()) return null;
  const state = store.mediaState.get();
  // Nothing can be downloaded then, so there is no other news.
  if (state?.missing) return missingClosed.has(store) ? null : { kind: "missing" };
  if (state === null || state.running || store.starting.get() || store.running.get()) return null;
  if (store.removing.get() || store.checking.get()) return null;
  const noRoom = (packs: readonly MediaPackRequest[]): boolean =>
    state.freeBytes !== null && roomShort(bytesOf(packs), state.freeBytes, partialBytes(packs, state));
  const record = readMediaSetup();
  const stopped = store.stopped(lang);
  // Not after Not now on the first launch, which asks again at the next one.
  if (stopped.length > 0 && (record.finished || record.playNow))
    return { kind: "failed", packs: stopped, noRoom: noRoom(stopped) };
  const waiting = waitingPacks(store);
  // Only on mobile data: with no network "Download now" could not work (iOS calls that a wait for Wi-Fi too).
  const untold = state.metered && waiting.some((p) => !record.waitKnown.includes(p.sha256.toLowerCase()));
  if (untold && !noRoom(waiting)) return { kind: "waiting", packs: waiting };
  // Only the parts there is room for: no button could start the others, which are offered once there is.
  const parts = new Set<MediaPart>();
  let packs: readonly MediaPackRequest[] = [];
  for (const part of unaskedParts(store.packs, lang, store.presentNames.get(), record, cardArtStyleNow() === "v2")) {
    // A banner of its own, after the others: it names what the player's setting is waiting for.
    if (part === "v2Art" && parts.size > 0) continue;
    const more = duePacks(store.packs, lang, new Set([...parts, part]), store.installedNames.get());
    if (noRoom(more)) continue;
    parts.add(part);
    packs = more;
  }
  return parts.size === 0 ? null : { kind: "new", packs, parts };
}

/** What the banner says, or null with nothing to tell. */
export function mediaOffer(store: MediaDownloadStore | null, lang: CardLanguage): MediaOffer | null {
  const news = mediaNews(store, lang);
  if (!store || !news) return null;
  const { kind } = news;
  if (news.kind === "missing")
    return {
      kind,
      heading: t("title.mediaMissing"),
      detail: t("title.mediaMissingDetail"),
      buttons: [
        { key: MEDIA_OFFER_KEYS.look, label: t("media.settings.folder.look"), kind: "primary" },
        { key: MEDIA_OFFER_KEYS.folder, label: t("title.mediaMissingOpen"), kind: "secondary" },
      ],
    };
  const state = store.mediaState.get();
  // Never "0 MB": a small pack, or one that only has to be unpacked.
  const left = (): string =>
    t("title.mediaLeft", {
      size: bytesLabel(Math.max(1e6, bytesOf(news.packs) - partialBytes(news.packs, state)), lang),
    });
  if (news.kind === "failed")
    return {
      kind,
      heading: t("title.mediaFailed"),
      detail: news.noRoom ? t("media.settings.noRoom") : left(),
      // Without room too: the press looks at the disk again, and the player may have made some since.
      buttons: [{ key: MEDIA_OFFER_KEYS.retry, label: t("media.splash.retry"), kind: "primary" }],
    };
  if (news.kind === "waiting")
    return {
      kind,
      heading: t("title.mediaWaiting"),
      detail: left(),
      buttons: [{ key: MEDIA_OFFER_KEYS.now, label: t("title.mediaNow"), kind: "primary" }],
    };
  const { parts } = news;
  const detail = parts.has("v2Art")
    ? "title.mediaNewV2"
    : parts.size > 1
      ? "title.mediaNewBoth"
      : parts.has("art")
        ? "title.mediaNewArt"
        : "title.mediaNewMusic";
  return {
    kind,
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
): void {
  for (const part of parts) markPartChoice(part, true);
  const due = duePacks(store.packs, lang, parts, store.installedNames.get());
  if (waitForWifi) {
    markWaitForWifi();
    // They chose to wait: the Title need not tell them so. What else waits is still told, if it was not yet.
    const { waitKnown } = readMediaSetup();
    markWaitKnown([...store.packs.filter((p) => waitKnown.includes(p.sha256.toLowerCase())), ...due]);
  } else forgetWaitKnown(due);
  const wifiOnly = waitForWifi || store.mediaState.get()?.metered !== true;
  void store.start(lang, parts, { wifiOnly, asked: true });
}

/** Answers a press on the banner (`MEDIA_OFFER_KEYS`), but for `folder`, which opens Settings (`scenes/title-banner.ts`). */
export function pressMediaOffer(store: MediaDownloadStore | null, lang: CardLanguage, key: string): void {
  const news = mediaNews(store, lang);
  if (!store || !news) return;
  if (key === MEDIA_OFFER_KEYS.close) {
    if (news.kind === "missing") missingClosed.add(store);
    else if (news.kind === "failed") store.forgetStopped();
    else if (news.kind === "waiting") markWaitKnown(news.packs);
    else markPartsAsked(news.parts);
  } else if (news.kind === "missing") {
    if (key === MEDIA_OFFER_KEYS.look) void store.refresh();
  } else if (news.kind === "failed") {
    if (key !== MEDIA_OFFER_KEYS.retry) return;
    forgetWaitKnown(news.packs);
    void store.retryStopped(lang);
  } else if (news.kind === "waiting") {
    if (key !== MEDIA_OFFER_KEYS.now) return;
    forgetWaitKnown(news.packs);
    void store.stopWaiting();
  } else if (key === MEDIA_OFFER_KEYS.download || key === MEDIA_OFFER_KEYS.wifi) {
    startPartsDownload(store, lang, news.parts, key === MEDIA_OFFER_KEYS.wifi);
  }
}
