/**
 * The installed app's media download (#1486), as signals the first-launch screens, the Title's progress strip and the
 * Settings Media section all read: what is installed, the free space, whether the connection is metered, and while a
 * download runs its summary (bytes done of the total, speed, time left, the pack downloading now).
 *
 * One store for the app (`mediaDownload()`): the download outlives any screen. On the web there is no bridge, and every
 * signal stays at its empty value (`available` false).
 */
import type { CardLanguage } from "../../art/card-language.js";
import {
  mediaPacksFor,
  nativeMediaBridge,
  refreshNativeMedia,
  type MediaPackRequest,
  type MediaState,
  type NativeMediaBridge,
} from "../../platform/native-media.js";
import {
  partProgress,
  planFor,
  secondsLeft,
  smoothedSpeed,
  summarize,
  type DownloadSummary,
  type MediaPart,
  type PartProgress,
  type PackProgress,
} from "../../view/media-download-model.js";
import { computed, state } from "./signals.js";

/** The media groups the parts are drawn from: every card language's pictures, and the music. */
export const PART_GROUPS: readonly string[] = ["card-art", "card-art-es", "music"];

export class MediaDownloadStore {
  readonly #bridge: NativeMediaBridge | null;
  readonly #packs: readonly MediaPackRequest[];
  readonly #state = state<MediaState | null>(null);
  readonly #plan = state<readonly MediaPackRequest[]>([]);
  readonly #lang = state<CardLanguage>("en");
  readonly #progress = state<ReadonlyMap<string, PackProgress>>(new Map());
  readonly #speed = state<number | null>(null);
  readonly #error = state<string | null>(null);
  #lastSample: { at: number; bytes: number } | null = null;
  #listening = false;

  constructor(bridge: NativeMediaBridge | null = nativeMediaBridge(), packs?: readonly MediaPackRequest[]) {
    this.#bridge = bridge;
    this.#packs = packs ?? (bridge ? mediaPacksFor(PART_GROUPS) : []);
  }

  /** True in the installed app, where media can be downloaded. */
  get available(): boolean {
    return this.#bridge !== null;
  }

  /** Every pack the parts can ask for. */
  get packs(): readonly MediaPackRequest[] {
    return this.#packs;
  }

  readonly mediaState = computed(() => this.#state.get());
  readonly plan = computed(() => this.#plan.get());
  readonly error = computed(() => this.#error.get());
  readonly speed = computed(() => this.#speed.get());
  readonly summary = computed<DownloadSummary>(() =>
    summarize(this.#plan.get(), this.#progress.get(), this.#lang.get()),
  );
  /** Each part's progress, for the splash's list. */
  readonly parts = computed<PartProgress[]>(() =>
    partProgress(this.#plan.get(), this.#progress.get(), this.#lang.get()),
  );
  readonly secondsLeft = computed(() => secondsLeft(this.summary.get(), this.#speed.get()));
  /** A download is under way (started here and not finished). */
  readonly running = computed(() => this.#plan.get().length > 0 && !this.summary.get().finished);

  /** Names of the packs installed at the manifest's version. */
  readonly installedNames = computed(() => {
    const installed = this.#state.get()?.installed ?? [];
    const wanted = new Map(this.#packs.map((p) => [p.name, p.sha256.toLowerCase()]));
    return new Set(installed.filter((p) => wanted.get(p.name) === p.sha256.toLowerCase()).map((p) => p.name));
  });

  /** Reads what is installed, the free space and the connection. */
  async refresh(): Promise<void> {
    if (!this.#bridge) return;
    try {
      this.#state.set(await this.#bridge.state());
    } catch (error) {
      this.#error.set(String(error));
    }
  }

  /**
   * Downloads the packs of `parts` for a player in `lang` that are not installed yet. `wifiOnly` stops on mobile data
   * (Android). Answers once the download has started.
   */
  async start(lang: CardLanguage, parts: ReadonlySet<MediaPart>, options: { wifiOnly?: boolean } = {}): Promise<void> {
    const bridge = this.#bridge;
    if (!bridge) return;
    await this.#listen(bridge);
    const plan = planFor(this.#packs, lang, parts).filter((p) => !this.installedNames.get().has(p.name));
    this.#lang.set(lang);
    this.#plan.set(plan);
    this.#progress.set(new Map());
    this.#speed.set(null);
    this.#lastSample = null;
    this.#error.set(null);
    if (plan.length === 0) return;
    try {
      await bridge.install(plan, options);
    } catch (error) {
      this.#error.set(String(error));
    }
  }

  async cancel(): Promise<void> {
    await this.#bridge?.cancel();
  }

  /** Removes installed packs (a part the player no longer wants), then points the game at what is left. */
  async remove(names: readonly string[]): Promise<void> {
    if (!this.#bridge) return;
    try {
      for (const name of names) await this.#bridge.remove(name);
    } catch (error) {
      this.#error.set(String(error));
    }
    await refreshNativeMedia();
    await this.refresh();
  }

  async #listen(bridge: NativeMediaBridge): Promise<void> {
    if (this.#listening) return;
    this.#listening = true;
    await bridge.onProgress((p) => {
      const next = new Map(this.#progress.get());
      next.set(p.name, { phase: p.phase, received: p.received, total: p.total, error: p.error ?? null });
      this.#progress.set(next);
      const now = { at: Date.now(), bytes: this.summary.get().doneBytes };
      const speed = smoothedSpeed(this.#speed.get(), this.#lastSample, now);
      if (speed !== this.#speed.get()) this.#speed.set(speed);
      if (!this.#lastSample || now.at - this.#lastSample.at >= 1000) this.#lastSample = now;
    });
    await bridge.onFinished(() => void this.refresh());
  }
}

let store: MediaDownloadStore | undefined;

/** The app's one media download store. */
export function mediaDownload(): MediaDownloadStore {
  return (store ??= new MediaDownloadStore());
}
