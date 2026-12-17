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
  CANCELLED,
  INTERRUPTED,
  METERED,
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

export { CANCELLED, INTERRUPTED, METERED };
/** How often a download waiting for Wi-Fi asks whether the connection changed. */
const WIFI_CHECK_MS = 5000;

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
  /** A start is reading the state and planning (before the plan is set, `running` cannot see it): a second one waits out. */
  #starting = false;
  #parts: ReadonlySet<MediaPart> = new Set();
  #wifiOnly = false;
  #wifiTimer: ReturnType<typeof setInterval> | null = null;
  /** Packs the player removed while a start was waiting for Wi-Fi: the auto-resume must not fetch them again. */
  readonly #dropped = new Set<string>();
  /** A start asked for while another run was under way that does not carry its packs: it starts when that run ends. */
  #queued: { lang: CardLanguage; parts: ReadonlySet<MediaPart>; options: { wifiOnly?: boolean } } | null = null;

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

  /** Names of the packs installed at any version (an older one counts: the game still uses its files). */
  readonly presentNames = computed(() => new Set((this.#state.get()?.installed ?? []).map((p) => p.name)));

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
  async start(
    lang: CardLanguage,
    parts: ReadonlySet<MediaPart>,
    options: { wifiOnly?: boolean; skip?: ReadonlySet<string> } = {},
  ): Promise<void> {
    const bridge = this.#bridge;
    if (!bridge) return;
    // A download already under way (a Retry pressed while another pack still runs, or the app reopened while Android's
    // download carried on): follow it, never re-plan over it, since the shell refuses a second install.
    if (this.running.get()) {
      // Following the run is right only when it carries what is asked for (a Download of the cards pressed while the
      // music downloads from Settings is not covered): else it starts when the run ends.
      const planned = new Set(this.#plan.get().map((p) => p.name));
      const wanted = planFor(this.#packs, lang, parts).filter(
        (p) => !this.installedNames.get().has(p.name) && !options.skip?.has(p.name),
      );
      if (wanted.some((p) => !planned.has(p.name)))
        this.#queued = { lang, parts, options: options.wifiOnly === undefined ? {} : { wifiOnly: options.wifiOnly } };
      return;
    }
    if (this.#starting) return;
    this.#starting = true;
    try {
      await this.#begin(bridge, lang, parts, options);
    } finally {
      this.#starting = false;
    }
  }

  async #begin(
    bridge: NativeMediaBridge,
    lang: CardLanguage,
    parts: ReadonlySet<MediaPart>,
    options: { wifiOnly?: boolean; skip?: ReadonlySet<string> },
  ): Promise<void> {
    // Cleared before anything is read, so a progress event that arrives while the state is read is kept, not wiped.
    this.#plan.set([]);
    this.#progress.set(new Map());
    await this.#listen(bridge);
    await this.refresh();
    const plan = planFor(this.#packs, lang, parts).filter(
      (p) => !this.installedNames.get().has(p.name) && !options.skip?.has(p.name),
    );
    this.#dropped.clear();
    const alreadyRunning = this.#state.get()?.running === true;
    this.#lang.set(lang);
    this.#parts = parts;
    this.#wifiOnly = options.wifiOnly === true;
    this.#plan.set(plan);
    this.#speed.set(null);
    this.#lastSample = null;
    this.#error.set(null);
    // Already running (the app reopened while Android's download carried on): follow its progress events. A pack the
    // shell's run does not carry never reports; `#settle` ends it when the shell's run does.
    if (plan.length === 0 || alreadyRunning) return;
    try {
      await bridge.install(plan, options);
    } catch (error) {
      // The install never started: count every pack failed, so the screens show it with a Retry.
      const failed = new Map<string, PackProgress>(
        plan.map((p) => [p.name, { phase: "failed", received: 0, total: p.size, error: String(error) }]),
      );
      this.#progress.set(failed);
      this.#error.set(String(error));
    }
  }

  /** Downloads again what failed, once nothing is running, with the same Wi-Fi choice as the first start. */
  async retry(): Promise<void> {
    if (this.running.get()) return;
    await this.start(this.#lang.get(), this.#parts, { wifiOnly: this.#wifiOnly });
  }

  /**
   * True when the download stopped only because the connection is metered and the player chose to wait for Wi-Fi.
   * `#watchWifi` starts it again by itself once the connection is not metered.
   */
  readonly waitingForWifi = computed(() => {
    const s = this.summary.get();
    return s.finished && s.failed.length > 0 && s.failed.every((f) => f.error === METERED);
  });

  /** The download stopped because the player cancelled it: nothing failed, so no "check your connection". */
  readonly cancelled = computed(() => {
    const s = this.summary.get();
    return s.finished && s.failed.length > 0 && s.failed.every((f) => f.error === CANCELLED);
  });

  async cancel(): Promise<void> {
    // A cancelled run's end must not start what was waiting behind it.
    this.#queued = null;
    await this.#bridge?.cancel();
  }

  /**
   * Ends a wait for Wi-Fi without resuming it (the card language changed under it, so what it waits for is stale):
   * the plan is dropped and the watch stops. A download that is running is left alone; `cancel()` it first.
   */
  cancelWait(): void {
    if (!this.waitingForWifi.get()) return;
    this.#stopWifiWatch();
    this.#plan.set([]);
    this.#progress.set(new Map());
  }

  /** Removes installed packs (a part the player no longer wants), then points the game at what is left. */
  async remove(names: readonly string[]): Promise<void> {
    if (!this.#bridge) return;
    // A removed pack is not resumed when Wi-Fi returns.
    if (this.waitingForWifi.get()) for (const name of names) this.#dropped.add(name);
    try {
      for (const name of names) await this.#bridge.remove(name);
    } catch (error) {
      this.#error.set(String(error));
    }
    await refreshNativeMedia();
    await this.refresh();
  }

  /** While waiting for Wi-Fi, asks the shell every few seconds whether the connection changed, and resumes when it has. */
  #watchWifi(): void {
    if (this.#wifiTimer !== null || !this.waitingForWifi.get()) return;
    this.#wifiTimer = setInterval(() => {
      if (!this.waitingForWifi.get()) return this.#stopWifiWatch();
      void this.refresh().then(() => {
        if (this.#state.get()?.metered === false && this.waitingForWifi.get()) {
          this.#stopWifiWatch();
          void this.#resume();
        }
      });
    }, WIFI_CHECK_MS);
  }

  /** The Wi-Fi came back: the same start, minus the packs the player removed while it waited. */
  async #resume(): Promise<void> {
    if (this.running.get()) return;
    await this.start(this.#lang.get(), this.#parts, { wifiOnly: this.#wifiOnly, skip: new Set(this.#dropped) });
  }

  /** The run that held a start back has ended: that start goes now. */
  #runQueued(): void {
    const queued = this.#queued;
    if (!queued || this.running.get()) return;
    this.#queued = null;
    void this.start(queued.lang, queued.parts, queued.options);
  }

  #stopWifiWatch(): void {
    if (this.#wifiTimer !== null) clearInterval(this.#wifiTimer);
    this.#wifiTimer = null;
  }

  async #listen(bridge: NativeMediaBridge): Promise<void> {
    if (this.#listening) return;
    this.#listening = true;
    try {
      await this.#subscribe(bridge);
    } catch (error) {
      this.#listening = false;
      throw error;
    }
  }

  async #subscribe(bridge: NativeMediaBridge): Promise<void> {
    await bridge.onProgress((p) => {
      const next = new Map(this.#progress.get());
      next.set(p.name, { phase: p.phase, received: p.received, total: p.total, error: p.error ?? null });
      this.#progress.set(next);
      const now = { at: Date.now(), bytes: this.summary.get().doneBytes };
      const speed = smoothedSpeed(this.#speed.get(), this.#lastSample, now);
      if (speed !== this.#speed.get()) this.#speed.set(speed);
      if (!this.#lastSample || now.at - this.#lastSample.at >= 1000) this.#lastSample = now;
    });
    await bridge.onFinished(() => {
      void this.refresh().then(() => {
        this.#settle();
        this.#watchWifi();
        this.#runQueued();
      });
    });
  }

  /**
   * The shell's run ended: every planned pack that never reported an end (the store followed a run that did not carry
   * it) is settled from what is installed now, done if it is there and failed (so Retry works) if it is not.
   */
  #settle(): void {
    const plan = this.#plan.get();
    if (plan.length === 0) return;
    const progress = this.#progress.get();
    const installed = this.installedNames.get();
    let next: Map<string, PackProgress> | null = null;
    for (const pack of plan) {
      const phase = progress.get(pack.name)?.phase;
      if (phase === "done" || phase === "failed") continue;
      next ??= new Map(progress);
      next.set(
        pack.name,
        installed.has(pack.name)
          ? { phase: "done", received: pack.size, total: pack.size, error: null }
          : { phase: "failed", received: 0, total: pack.size, error: INTERRUPTED },
      );
    }
    if (next) this.#progress.set(next);
  }
}

let store: MediaDownloadStore | undefined;

/** The app's one media download store. */
export function mediaDownload(): MediaDownloadStore {
  return (store ??= new MediaDownloadStore());
}
