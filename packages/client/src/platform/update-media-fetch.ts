/**
 * What `update-media.ts` runs, in a chunk of its own: it reads the next release's `assets/manifest.json` and has the shell
 * download the packs that version wants and this one does not have.
 */
import { artLanguageNow, cardArtStyleNow } from "../art/art-source.js";
import type { CardLanguage } from "../art/card-language.js";
import { mediaDownload, PART_GROUPS } from "../shared/stores/media-download.store.js";
import { roomShort } from "../view/media-settings-model.js";
import { catchUpPlan, readMediaSetup, type MediaSetupRecord } from "../view/media-setup-model.js";
import type { UpdateMediaStatus } from "../view/steam-update.js";
import { mediaBundled } from "./media-bundled.js";
import { mediaPacksFor, type MediaManifest, type MediaPackRequest, type MediaState } from "./native-media.js";

const MANIFEST_BASE = "https://raw.githubusercontent.com/quincarter/marvel-champions-digital-game";
/** A manifest that takes longer than this is given up on: the restart must not wait on a dead connection. */
const MANIFEST_TIMEOUT_MS = 10_000;
/** A moment's bad connection is tried again, this often in all and after this pause. */
const MANIFEST_TRIES = 3;
const MANIFEST_PAUSE_MS = 2000;

/**
 * The packs of `next` (the next version's) this player will want: what that version's own catch-up would download,
 * minus the packs this version uses at the same checksum, which are its own catch-up's to fetch.
 */
export function updateMediaPlan(
  next: readonly MediaPackRequest[],
  current: readonly MediaPackRequest[],
  installed: MediaState["installed"],
  record: Pick<MediaSetupRecord, "parts" | "removed">,
  lang: CardLanguage,
  v2Style = false,
): readonly MediaPackRequest[] {
  const shaOf = new Map(installed.map((p) => [p.name, p.sha256.toLowerCase()]));
  const same = new Set(next.filter((p) => shaOf.get(p.name) === p.sha256.toLowerCase()).map((p) => p.name));
  const ours = new Set(current.map((p) => p.sha256.toLowerCase()));
  const { packs } = catchUpPlan(next, lang, same, new Set(shaOf.keys()), record.parts, record.removed, v2Style);
  return packs.filter((p) => !ours.has(p.sha256.toLowerCase()));
}

async function manifestOf(version: string): Promise<MediaManifest> {
  const response = await fetch(`${MANIFEST_BASE}/v${encodeURIComponent(version)}/assets/manifest.json`, {
    signal: AbortSignal.timeout(MANIFEST_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`manifest of ${version}: ${response.status}`);
  return (await response.json()) as MediaManifest;
}

async function manifestSoon(version: string): Promise<MediaManifest> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await manifestOf(version);
    } catch (error) {
      if (attempt >= MANIFEST_TRIES) throw error;
      await new Promise((resolve) => setTimeout(resolve, MANIFEST_PAUSE_MS));
    }
  }
}

/** Downloads the media release `version` wants, reporting how far it is. Rejects when it can't. */
export async function fetchMediaOf(version: string, report: (status: UpdateMediaStatus) => void): Promise<void> {
  const store = mediaDownload();
  if (!store.available || mediaBundled()) return;
  // A player still in the first-launch flow has not said what they want yet: it asks them again in the new version.
  const wanted = (record: MediaSetupRecord): boolean => record.finished || record.playNow;
  if (!wanted(readMediaSetup())) return;
  const next = mediaPacksFor(PART_GROUPS, await manifestSoon(version));
  // Read after the wait: the player may have removed a part, or everything, meanwhile.
  await store.refresh();
  const state = store.mediaState.get();
  const record = readMediaSetup();
  if (state === null || state.missing || !wanted(record)) return;
  const plan = updateMediaPlan(
    next,
    store.packs,
    state.installed,
    record,
    artLanguageNow(),
    cardArtStyleNow() === "v2",
  );
  const total = plan.reduce((sum, pack) => sum + pack.size, 0);
  if (total === 0 || (state.freeBytes !== null && roomShort(total, state.freeBytes))) return;
  report({ received: 0, total });
  const [{ invoke }, { listen }] = await Promise.all([import("@tauri-apps/api/core"), import("@tauri-apps/api/event")]);
  const stop = await listen<{ version: string; received: number }>("media-prefetch-progress", (e) => {
    if (e.payload.version === version) report({ received: e.payload.received, total });
  });
  try {
    await invoke("media_packs_prefetch", { version, packs: plan });
  } finally {
    stop();
  }
}
