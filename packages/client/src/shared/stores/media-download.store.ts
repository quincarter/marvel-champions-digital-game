/**
 * The installed app's media download (#1486), as signals the first-launch screens, the Title's progress strip and the
 * Settings Media section all read: what is installed, the free space, whether the connection is metered, and while a
 * download runs its summary (bytes done of the total, speed, time left, the pack downloading now).
 *
 * One store for the app (`mediaDownload()`): the download outlives any screen. On the web there is no bridge, and every
 * signal stays at its empty value (`available` false).
 */
import { CARD_LANGUAGES, type CardLanguage } from "../../art/card-language.js";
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
  coveredFills,
  planFor,
  secondsLeft,
  smoothedSpeed,
  summarize,
  type DownloadSummary,
  partOf,
  type MediaPart,
  type PartProgress,
  type PackProgress,
} from "../../view/media-download-model.js";
import { computed, state } from "./signals.js";

/** The media groups the parts are drawn from: every card language's pictures, the art, and the music. */
export const PART_GROUPS: readonly string[] = ["card-art", "card-art-es", "art", "music"];

export { CANCELLED, INTERRUPTED, METERED };
/** How soon a download waiting for Wi-Fi first asks whether the connection changed; each ask doubles the pause. */
const WIFI_CHECK_MS = 5000;
/** The longest pause between two asks while waiting (the browser's `online` and `change` events check at once). */
const WIFI_CHECK_MAX_MS = 30000;
/** The shell refused an install as "already installing": how long to wait before asking again, and how many times. */
const INSTALL_RETRY_MS = 1000;
const INSTALL_RETRIES = 10;
/** How long a start waits for the shell to finish the run whose last pack has already reported. */
const OWN_RUN_FINISH_MS = 5000;

/** What a state read changes for the screens (a poll that finds the same thing must not re-notify them). */
function stateKey(s: MediaState | null): string {
  if (!s) return "";
  const installed = s.installed.map((p) => `${p.name}:${p.sha256}`).join(",");
  return `${s.root}|${s.running}|${s.freeBytes}|${s.metered}|${installed}`;
}

interface NetworkInfo extends EventTarget {
  readonly metered?: boolean;
}

/** The browser's connection object, where it has one (Chromium, so Android's WebView). */
function connectionOf(): NetworkInfo | null {
  const nav = typeof navigator === "undefined" ? null : (navigator as Navigator & { connection?: NetworkInfo });
  return nav?.connection ?? null;
}

/** The browser says there is a network at all (the shell's `metered` is false with none, so it cannot say). */
function browserOnline(): boolean {
  return typeof navigator === "undefined" || navigator.onLine !== false;
}

/**
 * What a `start` did: `started` a download (or follows the one under way that carries it), `queued` it behind another
 * start or run, or found `nothing` to download (every pack asked for is installed, or there is no native shell).
 */
export type MediaStartResult = "started" | "queued" | "nothing";

/** What the last `repair` found: `ok` nothing wrong, `repairing` damaged packs coming down again, `failed` it could not check. */
export type MediaRepairResult = "ok" | "repairing" | "failed";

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
  /** A cancel that came while a start was still setting up (the shell not running yet): the start honours it. */
  #cancelPending = false;
  /** Cancels so far: a start that a cancel came during (while it waited out a removal or its own run's end) honours it. */
  #cancels = 0;
  #parts: ReadonlySet<MediaPart> = new Set();
  #wifiOnly = false;
  #wifiTimer: ReturnType<typeof setTimeout> | null = null;
  #wifiDelay = WIFI_CHECK_MS;
  #wifiStop: (() => void) | null = null;
  /** Packs the player removed while a start was waiting for Wi-Fi: the auto-resume must not fetch them again. */
  readonly #dropped = new Set<string>();
  readonly #removing = state(false);
  readonly #removeFailed = state(false);
  readonly #checking = state(false);
  readonly #repaired = state<MediaRepairResult | null>(null);
  /** A removal, or a repair's check, holds the shell: a start or another removal waits for it. */
  #removal: Promise<unknown> | null = null;
  /**
   * The run this store started, until the shell says it finished. Its last pack can report done or failed (so `running`
   * reads false) a moment before the shell clears its own running flag: a start in that gap waits for the finish rather
   * than follow the ending run, whose packs would then settle as interrupted.
   */
  #ownRun: { readonly ended: Promise<void>; readonly end: () => void } | null = null;
  /**
   * Starts asked for while another run was under way (or setting up) that does not carry their packs: each starts, in
   * order and with its own options, once the run before it ends.
   */
  #queued: {
    lang: CardLanguage;
    parts: ReadonlySet<MediaPart>;
    options: { wifiOnly?: boolean; skip?: ReadonlySet<string> };
    /** Parts that were waiting for Wi-Fi before the run ahead of them began: a cancel of that run keeps them. */
    readonly waited?: true;
  }[] = [];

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
  /** Packs are being removed: the shells report `running` for it too, but it is no download, so Settings holds its buttons. */
  readonly removing = computed(() => this.#removing.get());
  /** The last removal left some of its packs on disk (the shell refused or a file would not go): Settings says so. */
  readonly removeFailed = computed(() => this.#removeFailed.get());
  /** A repair is reading the installed files: nothing can be downloaded or removed meanwhile. */
  readonly checking = computed(() => this.#checking.get());
  /** What the last repair found, until the next download or removal. */
  readonly repaired = computed(() => this.#repaired.get());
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
      const next = await this.#bridge.state();
      if (stateKey(next) !== stateKey(this.#state.get())) this.#state.set(next);
    } catch (error) {
      this.#error.set(String(error));
    }
  }

  /**
   * Downloads the packs of `parts` for a player in `lang` that are not installed yet. `wifiOnly` stops on mobile data
   * (Android). Answers once the download has started, with what it did: only `nothing` means every pack asked for is in.
   */
  async start(
    lang: CardLanguage,
    parts: ReadonlySet<MediaPart>,
    options: { wifiOnly?: boolean; skip?: ReadonlySet<string>; replace?: boolean } = {},
  ): Promise<MediaStartResult> {
    const bridge = this.#bridge;
    if (!bridge) return "nothing";
    this.#repaired.set(null);
    const cancelsAtEntry = this.#cancels;
    // Cards that waited for Wi-Fi for another language are not wanted once a start names a new one.
    this.#queued = this.#queued.filter((q) => !q.waited || q.lang === lang);
    // The shell holds its running flag during a removal: a download starts once the removal ends, never follows it.
    while (this.#removal) await this.#removal;
    if (this.#ownRun && !this.running.get()) {
      // A finish that never comes (the shell's worker died) must not hold every later start for good.
      await Promise.race([this.#ownRun.ended, new Promise((resolve) => setTimeout(resolve, OWN_RUN_FINISH_MS))]);
      this.#endOwnRun();
    }
    // A download already under way (a Retry pressed while another pack still runs, or the app reopened while Android's
    // download carried on): follow it, never re-plan over it, since the shell refuses a second install.
    if (this.running.get()) {
      // Following the run is right only when it carries what is asked for (a Download of the cards pressed while the
      // music downloads from Settings is not covered): else it starts when the run ends.
      const planned = new Set(this.#plan.get().map((p) => p.name));
      const wanted = planFor(this.#packs, lang, parts).filter(
        (p) => !this.#needless(lang).has(p.name) && !options.skip?.has(p.name),
      );
      if (wanted.some((p) => !planned.has(p.name))) {
        this.#queued.push({ lang, parts, options });
        return "queued";
      }
      return "started";
    }
    if (this.#starting) {
      this.#queued.push({ lang, parts, options });
      return "queued";
    }
    // The first-launch flow's Download is the player's whole choice of parts: it replaces a plan waiting for Wi-Fi (a part
    // they just turned off must not come back from it) rather than joining it.
    if (options.replace && this.waitingForWifi.get()) this.#stopWifiWatch();
    else if (this.waitingForWifi.get() && this.#lang.get() === lang) {
      // Asked for again by the player (not the resume, which passes `skip`): a part removed earlier in this wait is wanted once more.
      if (!options.skip) for (const p of planFor(this.#packs, lang, parts)) this.#dropped.delete(p.name);
      const skip = new Set([...(options.skip ?? []), ...this.#dropped]);
      if (options.wifiOnly === true) {
        // A Wi-Fi only start carries the waiting parts with it, not over them.
        parts = new Set([...this.#parts, ...parts]);
        options = { ...options, skip };
      } else {
        // A start that may use mobile data (the music, from Settings) must not carry the waiting parts onto it: they keep
        // waiting, Wi-Fi only, and go when this run ends.
        const waiting = new Set([...this.#parts].filter((part) => !parts.has(part)));
        this.#stopWifiWatch();
        if (waiting.size > 0)
          this.#queued.push({ lang, parts: waiting, options: { wifiOnly: true, skip }, waited: true });
      }
    }
    // A cancel made while this start waited above stops it as one made during its setup does.
    this.#cancelPending = this.#cancels !== cancelsAtEntry;
    this.#starting = true;
    let planned: number;
    try {
      planned = await this.#begin(bridge, lang, parts, options);
    } finally {
      this.#starting = false;
    }
    // Nothing to download (all installed): the run that would have released a queued start never happens.
    this.#runQueued();
    return planned === 0 ? "nothing" : "started";
  }

  /** Packs not to fetch for `lang`: those installed, and an English fill-in the installed English set carries. */
  #needless(lang: CardLanguage): Set<string> {
    const installed = this.installedNames.get();
    return new Set([...installed, ...coveredFills(this.#packs, lang, installed)]);
  }

  /** The parts of the run under way (or the last one), and whether it was held to Wi-Fi: a restart keeps both. */
  get runParts(): ReadonlySet<MediaPart> {
    return this.#parts;
  }

  /** The card language of the run under way (or the last one). */
  get runLanguage(): CardLanguage {
    return this.#lang.get();
  }

  get runWifiOnly(): boolean {
    return this.#wifiOnly;
  }

  async #begin(
    bridge: NativeMediaBridge,
    lang: CardLanguage,
    parts: ReadonlySet<MediaPart>,
    options: { wifiOnly?: boolean; skip?: ReadonlySet<string> },
  ): Promise<number> {
    // Cleared before anything is read, so a progress event that arrives while the state is read is kept, not wiped.
    this.#plan.set([]);
    this.#progress.set(new Map());
    // A failed subscription is a failed start like any other: the plan still shows, every pack failed, with a Retry.
    let listenError: unknown = null;
    try {
      await this.#listen(bridge);
    } catch (error) {
      listenError = error ?? new Error("could not follow the download");
    }
    await this.refresh();
    const plan = planFor(this.#packs, lang, parts).filter(
      (p) => !this.#needless(lang).has(p.name) && !options.skip?.has(p.name),
    );
    // A fresh start forgets what was removed while waiting; the resume (which passes `skip`) keeps it.
    if (!options.skip) this.#dropped.clear();
    const alreadyRunning = this.#state.get()?.running === true && !this.#removing.get();
    this.#lang.set(lang);
    this.#parts = parts;
    this.#wifiOnly = options.wifiOnly === true;
    this.#plan.set(plan);
    this.#speed.set(null);
    this.#lastSample = null;
    this.#error.set(null);
    // Already running (the app reopened while Android's download carried on): follow its progress events. A pack the
    // shell's run does not carry never reports; `#settle` ends it when the shell's run does.
    if (plan.length === 0 || (alreadyRunning && listenError === null)) return plan.length;
    if (this.#cancelPending) {
      this.#progress.set(
        new Map(plan.map((p) => [p.name, { phase: "failed", received: 0, total: p.size, error: CANCELLED }])),
      );
      return plan.length;
    }
    try {
      if (listenError !== null) throw listenError;
      await this.#install(bridge, plan, options);
      this.#openOwnRun();
      // Cancelled while the shell was still refusing as busy: the install it then took must not run on.
      if (this.#cancelPending) await bridge.cancel();
    } catch (error) {
      // The install never started: count every pack failed, so the screens show it with a Retry.
      const failed = new Map<string, PackProgress>(
        plan.map((p) => [p.name, { phase: "failed", received: 0, total: p.size, error: String(error) }]),
      );
      this.#progress.set(failed);
      this.#error.set(String(error));
    }
    return plan.length;
  }

  /** The shell may still be finishing a removal or a run: "already installing" waits and asks again, a few times. */
  async #install(
    bridge: NativeMediaBridge,
    plan: readonly MediaPackRequest[],
    options: { wifiOnly?: boolean; skip?: ReadonlySet<string> },
  ): Promise<void> {
    for (let attempt = 0; ; attempt += 1) {
      try {
        return await bridge.install(plan, options);
      } catch (error) {
        if (attempt >= INSTALL_RETRIES || !/installing/i.test(String(error))) throw error;
        await new Promise((resolve) => setTimeout(resolve, INSTALL_RETRY_MS));
      }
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
    // A cancelled run's end must not start what was waiting behind it; parts that were waiting for Wi-Fi before it began
    // still go, Wi-Fi only, once it ends.
    this.#queued = this.#queued.filter((q) => q.waited);
    this.#cancels += 1;
    if (this.#starting) this.#cancelPending = true;
    await this.#bridge?.cancel();
  }

  /**
   * Ends a wait for Wi-Fi without resuming it (the card language changed under it, so what it waits for is stale):
   * the plan is dropped and the watch stops. A download that is running is left alone; `cancel()` it first.
   */
  cancelWait(): void {
    this.#queued = this.#queued.filter((q) => !q.waited);
    if (!this.waitingForWifi.get()) return;
    this.#stopWifiWatch();
    this.#plan.set([]);
    this.#progress.set(new Map());
  }

  /**
   * Removes installed packs (a part the player no longer wants), then points the game at what is left. Each pack goes in
   * turn; one that fails does not stop the rest. True when every one went.
   */
  async remove(names: readonly string[]): Promise<boolean> {
    if (!this.#bridge) return false;
    // A removed pack is not resumed when Wi-Fi returns.
    if (this.waitingForWifi.get()) {
      // The whole part goes, not only its packs already in: the waiting rest of it must not come back with the Wi-Fi.
      const lang = this.#lang.get();
      const gone = new Set<MediaPart>();
      for (const part of this.#parts) {
        const packs = planFor(this.#packs, lang, new Set([part]));
        if (!packs.some((p) => names.includes(p.name))) continue;
        gone.add(part);
        for (const p of packs) this.#dropped.add(p.name);
      }
      for (const name of names) this.#dropped.add(name);
      // The part leaves the waiting plan too: with the English set still among its parts, a resume would leave out the
      // fill-in that now stands in for it.
      this.#parts = new Set([...this.#parts].filter((part) => !gone.has(part)));
    }
    // A part that waited for Wi-Fi and is now queued behind another run leaves that queue too.
    this.#queued = this.#queued.flatMap((q) => {
      if (!q.waited) return [q];
      const kept = new Set(
        [...q.parts].filter(
          (part) => !planFor(this.#packs, q.lang, new Set([part])).some((p) => names.includes(p.name)),
        ),
      );
      return kept.size === 0 ? [] : [{ ...q, parts: kept }];
    });
    const bridge = this.#bridge;
    this.#repaired.set(null);
    while (this.#removal) await this.#removal;
    const done = (async () => {
      this.#removing.set(true);
      const failed: string[] = [];
      for (const name of names) {
        try {
          await bridge.remove(name);
        } catch (error) {
          failed.push(`${name}: ${String(error)}`);
        }
      }
      if (failed.length > 0) this.#error.set(failed.join("; "));
      this.#removeFailed.set(failed.length > 0);
      // The packs are gone whatever the shell then says: a failed look at what is left is no failed removal.
      try {
        await refreshNativeMedia();
        await this.refresh();
      } catch (error) {
        this.#error.set(String(error));
      }
      return failed.length === 0;
    })();
    this.#removal = done;
    try {
      return await done;
    } finally {
      this.#removal = null;
      this.#removing.set(false);
    }
  }

  /**
   * Checks every installed file and downloads the packs with one missing or changed again (#1621), whichever card
   * language they are for, and nothing else. Over Wi-Fi only: how much there is to fetch is known after the press, so on
   * mobile data the packs wait and Settings offers to download them now. Refused while a download or removal is under way.
   */
  async repair(lang: CardLanguage): Promise<MediaRepairResult> {
    const bridge = this.#bridge;
    if (!bridge) return "failed";
    const settle = (result: MediaRepairResult): MediaRepairResult => {
      this.#repaired.set(result);
      return result;
    };
    this.#repaired.set(null);
    if (this.running.get() || this.#starting || this.#removal) return settle("failed");
    this.#checking.set(true);
    this.#removeFailed.set(false);
    const check = (async () => {
      try {
        return await bridge.check(this.#packs);
      } catch (error) {
        this.#error.set(String(error));
        return null;
      } finally {
        await this.refresh();
      }
    })();
    this.#removal = check;
    let damaged: ReadonlySet<string> | null;
    try {
      const names = await check;
      damaged = names && new Set(names);
    } finally {
      this.#removal = null;
      this.#checking.set(false);
    }
    if (!damaged) return settle("failed");
    if (damaged.size === 0) return settle("ok");
    // What waits for Wi-Fi keeps its place in the plan this start joins; every other pack that is not damaged stays out.
    const waiting = new Set(this.waitingForWifi.get() ? this.#plan.get().map((p) => p.name) : []);
    const skip = new Set(this.#packs.map((p) => p.name).filter((name) => !damaged.has(name) && !waiting.has(name)));
    const left = new Set(damaged);
    // The language in use first, then the cards of any other language that are installed.
    for (const of of [lang, ...CARD_LANGUAGES.filter((other) => other !== lang)]) {
      const parts = new Set<MediaPart>();
      for (const pack of this.#packs) {
        const part = left.has(pack.name) ? partOf(pack, of) : null;
        if (!part) continue;
        parts.add(part);
        left.delete(pack.name);
      }
      if (parts.size > 0) await this.start(of, parts, { wifiOnly: true, skip });
    }
    return settle("repairing");
  }

  /**
   * While waiting for Wi-Fi, asks the shell whether the connection changed (with growing pauses, and at once on the
   * browser's `online` and connection `change` events), and resumes when a network is up and not metered.
   */
  #watchWifi(): void {
    if (this.#wifiTimer !== null || this.#wifiStop !== null || !this.waitingForWifi.get()) return;
    this.#wifiDelay = WIFI_CHECK_MS;
    const now = () => void this.#checkWifi();
    const connection = connectionOf();
    if (typeof window !== "undefined") window.addEventListener("online", now);
    connection?.addEventListener("change", now);
    this.#wifiStop = () => {
      if (typeof window !== "undefined") window.removeEventListener("online", now);
      connection?.removeEventListener("change", now);
    };
    this.#scheduleWifi();
  }

  #scheduleWifi(): void {
    this.#wifiTimer = setTimeout(() => {
      this.#wifiTimer = null;
      void this.#checkWifi().then(() => {
        if (this.#wifiStop === null) return;
        this.#wifiDelay = Math.min(this.#wifiDelay * 2, WIFI_CHECK_MAX_MS);
        if (this.#wifiTimer === null) this.#scheduleWifi();
      });
    }, this.#wifiDelay);
  }

  async #checkWifi(): Promise<void> {
    if (!this.waitingForWifi.get()) return this.#stopWifiWatch();
    await this.refresh();
    if (this.#state.get()?.metered === false && browserOnline() && this.waitingForWifi.get()) {
      this.#stopWifiWatch();
      void this.#resume();
    }
  }

  /** The Wi-Fi came back: the same start, minus the packs the player removed while it waited. */
  async #resume(): Promise<void> {
    if (this.running.get()) return;
    await this.start(this.#lang.get(), this.#parts, { wifiOnly: this.#wifiOnly, skip: new Set(this.#dropped) });
  }

  /** The run that held a start back has ended: that start goes now. */
  #runQueued(): void {
    if (this.#queued.length === 0 || this.running.get() || this.#starting) return;
    const queued = this.#queued.shift()!;
    void this.start(queued.lang, queued.parts, queued.options);
  }

  #stopWifiWatch(): void {
    if (this.#wifiTimer !== null) clearTimeout(this.#wifiTimer);
    this.#wifiTimer = null;
    this.#wifiStop?.();
    this.#wifiStop = null;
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
        this.#endOwnRun();
        this.#settle();
        this.#watchWifi();
        this.#runQueued();
      });
    });
  }

  #openOwnRun(): void {
    this.#endOwnRun();
    let end: () => void = () => {};
    const ended = new Promise<void>((resolve) => (end = resolve));
    this.#ownRun = { ended, end };
  }

  #endOwnRun(): void {
    const run = this.#ownRun;
    this.#ownRun = null;
    run?.end();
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
