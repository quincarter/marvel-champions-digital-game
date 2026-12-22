/**
 * Opening a shared replay's link (issue #858): the `#replay=<id>` read at startup, fetched and opened into a
 * `ReplayHost`, or the line that says why it couldn't be. Boot shows the loading screen while this runs
 * (`ui/replay-link-loading.ts`), so a link never lands on the title menu first.
 */
import type { MessageKey } from "../i18n/translate.js";
import { takeOpenedFile } from "../platform/opened-file.js";
import { MAX_REPLAY_FILE_BYTES } from "./replay-file.js";
import { fetchReplay, type ReplayLinkFailure, type ReplayLinkResult } from "./replay-link.js";
import { openReplay, replayErrorKey } from "./replay-files.js";
import type { ReplayHost } from "./replay-host.js";
import { startupPacksLoaded, startupPacksPending } from "../packs/startup-packs.js";

export type SharedReplayResult =
  | { readonly ok: true; readonly host: ReplayHost }
  | { readonly ok: false; readonly message: MessageKey };

export interface SharedReplayDeps {
  readonly fetch: (id: string) => Promise<ReplayLinkResult<Uint8Array>>;
  readonly open: (bytes: Uint8Array) => Promise<ReplayHost>;
  /** True while the installed packs are still loading. */
  readonly packsPending: () => boolean;
  /** Settles once they have loaded: a replay that uses one is refused as missing it until then. */
  readonly packsLoaded: () => Promise<void>;
}

const defaultDeps: SharedReplayDeps = {
  fetch: (id) => fetchReplay(id),
  open: (bytes) => openReplay({ kind: "file", bytes }),
  packsPending: startupPacksPending,
  packsLoaded: startupPacksLoaded,
};

/** What to tell the player when a shared replay couldn't be fetched. */
export function replayLinkFailureKey(failure: ReplayLinkFailure): MessageKey {
  return failure === "not-found" ? "replay.link.gone" : "replay.link.offline";
}

/**
 * Fetches and opens the shared replay `id` (`"invalid"`: the link named none). Never throws. `onLoadingMods` is called
 * when the file is in but the installed mod packs are still loading, so the screen can say what it is waiting for.
 */
export async function loadSharedReplay(
  id: string | "invalid",
  deps: SharedReplayDeps = defaultDeps,
  onLoadingMods: () => void = () => undefined,
): Promise<SharedReplayResult> {
  if (id === "invalid") return { ok: false, message: "replay.link.invalid" };
  let fetched: ReplayLinkResult<Uint8Array>;
  try {
    fetched = await deps.fetch(id);
  } catch {
    fetched = { ok: false, failure: "unavailable" };
  }
  if (!fetched.ok) return { ok: false, message: replayLinkFailureKey(fetched.failure) };
  return openBytes(fetched.value, deps, onLoadingMods);
}

/** Opens the replay file `token` the app was handed (`platform/opened-file.ts`), as `loadSharedReplay` does a link's. */
export async function loadOpenedReplay(
  token: string,
  deps: Omit<SharedReplayDeps, "fetch"> & { readonly take: (token: string) => Promise<Uint8Array> } = {
    ...defaultDeps,
    take: (file) => takeOpenedFile(file, MAX_REPLAY_FILE_BYTES),
  },
  onLoadingMods: () => void = () => undefined,
): Promise<SharedReplayResult> {
  let bytes: Uint8Array;
  try {
    bytes = await deps.take(token);
  } catch (cause) {
    console.warn("the opened replay file could not be read", cause);
    return { ok: false, message: "replay.error.unreadable" };
  }
  return openBytes(bytes, deps, onLoadingMods);
}

/** Opens a replay's bytes once the installed mod packs are in. */
async function openBytes(
  bytes: Uint8Array,
  deps: Omit<SharedReplayDeps, "fetch">,
  onLoadingMods: () => void,
): Promise<SharedReplayResult> {
  if (deps.packsPending()) {
    onLoadingMods();
    await deps.packsLoaded();
  }
  try {
    return { ok: true, host: await deps.open(bytes) };
  } catch (cause) {
    return { ok: false, message: replayErrorKey(cause) };
  }
}
