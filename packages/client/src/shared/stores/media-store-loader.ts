/**
 * Where the web build's pages reach the installed app's media store without carrying it (#1486): the store pulls in the
 * native media module and the asset manifest, which only the installed app needs. A page asks `mediaStoreNow()` (null until
 * the store is loaded, so always null on the web) and, to make it load, `loadMediaStore()` (a dynamic import, skipped on the
 * web). The store itself is the app's one (`mediaDownload()`), so everyone who loads it shares it.
 */
import { detectPlatform } from "../../platform/platform.js";
import type { MediaDownloadStore } from "./media-download.store.js";

let loaded: MediaDownloadStore | null = null;
let loading: Promise<MediaDownloadStore | null> | null = null;

/** The media store when it is loaded and the app can download; null on the web and until `loadMediaStore()` is done. */
export function mediaStoreNow(): MediaDownloadStore | null {
  return loaded?.available ? loaded : null;
}

/** Loads the media store off the web; answers it when the app can download, else null. Never throws. */
export function loadMediaStore(platform: string = detectPlatform()): Promise<MediaDownloadStore | null> {
  if (platform === "web") return Promise.resolve(null);
  loading ??= import("./media-download.store.js")
    .then((m) => (loaded = m.mediaDownload()))
    .catch((error: unknown) => (console.warn("media store", error), null));
  return loading.then(() => mediaStoreNow());
}

/** Tests only: use `store` as the loaded one, or null to forget it. */
export function setMediaStoreForTests(store: MediaDownloadStore | null): void {
  loaded = store;
  loading = null;
}
