/**
 * The media the next version of the game wants, downloaded before the restart that installs it (#1621), so the new
 * version starts with its pictures and music in. Desktop only, where the game updates itself (`self-update.ts`,
 * `steam-install.ts`): the shell fetches the packs that version changed or added and keeps them packed
 * (`media_packs_prefetch`), and the new version's own catch-up at launch unpacks them with no network.
 *
 * Nothing waits on it for good: offline, a full disk or a failed download end it, and the new version then downloads its
 * media itself. A restart midway keeps what arrived.
 */
import { detectPlatform } from "./platform.js";
import type { UpdateMediaStatus } from "../view/steam-update.js";

interface Run {
  readonly version: string;
  status: UpdateMediaStatus | null;
  failed: boolean;
  /** Asked for since the update itself was ready. */
  atReady: boolean;
}

let run: Run | null = null;

/** How the download stands, or null when there is none under way (not started, nothing to fetch, or over). */
export function updateMediaStatus(): UpdateMediaStatus | null {
  return run?.status ?? null;
}

/**
 * Starts fetching the media of release `version`; asked again for the same version, does nothing, except that one which
 * failed while the update downloaded is tried once more when the update is `ready`. Never throws.
 */
export function fetchUpdateMedia(version: string, ready = false): void {
  if (detectPlatform() !== "tauri") return;
  if (run?.version === version && !(ready && run.failed && !run.atReady)) {
    run.atReady ||= ready;
    return;
  }
  const mine: Run = { version, status: { received: 0, total: 0 }, failed: false, atReady: ready };
  run = mine;
  void import("./update-media-fetch.js")
    .then((m) => m.fetchMediaOf(version, (status) => (mine.status = status)))
    .catch((error: unknown) => {
      mine.failed = true;
      console.warn("update media", error);
    })
    .finally(() => (mine.status = null));
}

/** Tests only: forget the last run. */
export function resetUpdateMediaForTests(): void {
  run = null;
}
