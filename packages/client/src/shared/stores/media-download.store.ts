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
import { partialBytes, roomShort } from "../../view/media-settings-model.js";
import { MediaFolderStore } from "./media-folder.store.js";
import { computed, state } from "./signals.js";

/**
 * The media groups the parts are drawn from: every card language's pictures, their version 2 style ones, the art, and
 * the music. The version 2 pictures have groups of their own so that nothing that wants the plain cards takes them:
 * the all-media file, and an older game fetching a new version's media before it updates, which reads any folder of
 * card pictures as the cards.
 */
export const PART_GROUPS: readonly string[] = [
  "card-art",
  "card-art-es",
  "card-art-v2",
  "card-art-es-v2",
  "art",
  "music",
];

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
  const partial = Object.values(s.partials ?? {}).reduce((sum, bytes) => sum + bytes, 0);
  return `${s.root}|${partial}|${s.mobileData ?? ""}|${s.running}|${s.checking}|${s.freeBytes}|${s.metered}|${s.files}|${s.elsewhere}|${s.stays}|${s.chosen}|${s.missing}|${s.moving}|${installed}`;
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
 * start or run, found `nothing` to download (every pack asked for is installed, or there is no native shell), or did
 * nothing because the folder the player chose is `missing`.
 */
export type MediaStartResult = "started" | "queued" | "nothing" | "missing";

/**
 * How the last `repair` went: `ok` nothing wrong, `repairing` the damaged packs are to be downloaded again, `done` they
 * are in, `noRoom` they do not fit, `failed` the check could not run.
 */
export type MediaRepairResult = "ok" | "repairing" | "done" | "noRoom" | "failed";

/**
 * How the last "Add from a file" went: `adding` its packs are being installed, `done` they are in, `nothing` they were in
 * already, `busy` another download began while the player chose, `wrongFile` the file holds no pack of this version of the game, `noRoom` they do not fit, `failed` some could
 * not be read.
 */
export type MediaFileResult = "adding" | "done" | "nothing" | "busy" | "wrongFile" | "noRoom" | "failed";

interface StartOptions {
  readonly wifiOnly?: boolean;
  readonly skip?: ReadonlySet<string>;
  readonly replace?: boolean;
  /** Only these packs, whatever the parts hold (a repair, which can cover more than one card language). */
  readonly only?: ReadonlySet<string>;
  /** Names of packs another start, right behind this one, asks for: iOS goes on with their transfers meanwhile. */
  readonly keep?: ReadonlySet<string>;
  /** From the file the player chose, not the network. */
  readonly fromFile?: boolean;
  /**
   * The player asked for it: `stopped` says when a pack of it fails, whichever run it then ends up in. Not passed by a
   * repair, whose end Settings tells where it was pressed.
   */
  readonly asked?: boolean;
}

/** A pack the player asked for that did not come in. */
interface StoppedPack {
  readonly pack: MediaPackRequest;
  /** What it was for: for another card language the same pack can be another part, which nobody asked for. */
  readonly part: MediaPart | null;
  readonly wifiOnly: boolean;
}

export class MediaDownloadStore {
  readonly #bridge: NativeMediaBridge | null;
  readonly #packs: readonly MediaPackRequest[];
  /** The folder the media is kept in, where the player can choose it: on the desktop only. */
  readonly folder: MediaFolderStore | null;
  readonly #state = state<MediaState | null>(null);
  readonly #plan = state<readonly MediaPackRequest[]>([]);
  readonly #lang = state<CardLanguage>("en");
  readonly #progress = state<ReadonlyMap<string, PackProgress>>(new Map());
  readonly #speed = state<number | null>(null);
  readonly #error = state<string | null>(null);
  #lastSample: { at: number; bytes: number } | null = null;
  #listening = false;
  /** A start is reading the state and planning (before the plan is set, `running` cannot see it): a second one waits out. */
  readonly #starting = state(false);
  /** A cancel that came while a start was still setting up (the shell not running yet): the start honours it. */
  #cancelPending = false;
  /** Cancels so far: a start that a cancel came during (while it waited out a removal or its own run's end) honours it. */
  #cancels = 0;
  /** `#cancels` as the run under way was asked for: more by its end, and the player cancelled it. */
  #cancelsAtStart = 0;
  #parts: ReadonlySet<MediaPart> = new Set();
  #wifiOnly = false;
  #wifiTimer: ReturnType<typeof setTimeout> | null = null;
  #wifiDelay = WIFI_CHECK_MS;
  #wifiStop: (() => void) | null = null;
  /** Packs the player removed while a start was waiting for Wi-Fi: the auto-resume must not fetch them again. */
  readonly #dropped = new Set<string>();
  readonly #removing = state(false);
  readonly #removeFailed = state<readonly string[] | null>(null);
  readonly #checking = state(false);
  readonly #deciding = state(true);
  #decisions = 0;
  readonly #stopped = state<readonly StoppedPack[]>([]);
  /**
   * The packs the player asked for, by name, and what for, until they are in, cancelled, removed or let go. By pack, not by run: one
   * can wait for Wi-Fi, join another start, queue behind it or go on under another card language.
   */
  readonly #askedFor = new Map<string, MediaPart | null>();
  readonly #repaired = state<Exclude<MediaRepairResult, "done"> | null>(null);
  /** The packs the last repair found damaged. */
  #damaged: ReadonlySet<string> = new Set();
  /** The packs the run under way (or waiting for Wi-Fi) is limited to, or null for all of its parts. */
  #only: ReadonlySet<string> | null = null;
  readonly #file = state<MediaFileResult | null>(null);
  /** The file dialog is open: a second press must not open another. */
  #picking = false;
  /** The run under way (or the last one) reads its packs from the player's file. */
  #fromFile = false;
  /** Called once the file's packs are all in. */
  #onFileDone: () => void = () => {};
  /** A removal, a repair's check or a change of folder holds the shell: a start or another removal waits for it. */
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
    options: StartOptions;
    /** Parts that were waiting for Wi-Fi before the run ahead of them began: a cancel of that run keeps them. */
    readonly waited?: true;
  }[] = [];

  constructor(bridge: NativeMediaBridge | null = nativeMediaBridge(), packs?: readonly MediaPackRequest[]) {
    this.#bridge = bridge;
    this.#packs = packs ?? (bridge ? mediaPacksFor(PART_GROUPS) : []);
    this.folder = bridge?.folder
      ? new MediaFolderStore(bridge.folder, {
          state: () => this.#state.get(),
          busy: () => this.#isBusy(),
          hold: (work) => this.#changeFolder(work),
          cancel: () => bridge.cancel(),
        })
      : null;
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
  /**
   * Packs are being removed, or moved to another folder: the shells report `running` for it too, but it is no download, so
   * Settings holds its buttons.
   */
  readonly removing = computed(() => this.#removing.get());
  /**
   * The last removal left files on disk, and Settings says so: the folders it could not clear, none when the shell refused
   * or a file would not go. Null when all of it went.
   */
  readonly removeFailed = computed(() => this.#removeFailed.get());
  /** A repair is reading the installed files: nothing can be downloaded or removed meanwhile. */
  readonly checking = computed(() => this.#checking.get());
  /** A start is working out what to download: the plan is empty meanwhile, so neither `running` nor a wait shows it. */
  readonly starting = computed(() => this.#starting.get());
  /**
   * The app is working out what to download by itself, at launch and after a card-language change (`mount-media-setup.ts`):
   * until it has, nothing running says little.
   */
  readonly deciding = computed(() => this.#deciding.get());
  /** How the last repair went, until the next download or removal; one still at work stays through its own runs. */
  readonly repaired = computed<MediaRepairResult | null>(() => {
    const result = this.#repaired.get();
    if (result !== "repairing") return result;
    const installed = this.installedNames.get();
    return [...this.#damaged].every((name) => installed.has(name)) ? "done" : result;
  });
  /** How the last "Add from a file" went, until the next download, removal or repair. */
  readonly fileAdded = computed(() => this.#file.get());
  readonly running = computed(() => this.#plan.get().length > 0 && !this.summary.get().finished);

  /** Names of the packs installed at the manifest's version. */
  readonly installedNames = computed(() => {
    const installed = this.#state.get()?.installed ?? [];
    const wanted = new Map(this.#packs.map((p) => [p.name, p.sha256.toLowerCase()]));
    return new Set(installed.filter((p) => wanted.get(p.name) === p.sha256.toLowerCase()).map((p) => p.name));
  });

  /** Names of the packs installed at any version (an older one counts: the game still uses its files). */
  readonly presentNames = computed(() => new Set((this.#state.get()?.installed ?? []).map((p) => p.name)));

  /** What the player asked for that failed, for a player in `lang`, until it is started again, removed or let go. */
  stopped(lang: CardLanguage): MediaPackRequest[] {
    const needless = this.#needless(lang);
    return this.#stopped
      .get()
      .filter((s) => partOf(s.pack, lang) === s.part && !needless.has(s.pack.name))
      .map((s) => s.pack);
  }

  /** The player let what stopped go. */
  forgetStopped(): void {
    for (const { pack } of this.#stopped.get()) this.#askedFor.delete(pack.name);
    this.#stopped.set([]);
  }

  /** Downloads what stopped, over Wi-Fi only if any of it was. Not without room, as the disk stands now. */
  async retryStopped(lang: CardLanguage): Promise<void> {
    await this.refresh();
    // A second press waited here too, while the first one's start was made.
    if (this.running.get() || this.#starting.get()) return;
    const packs = this.stopped(lang);
    if (packs.length === 0) return;
    const now = this.#state.get();
    const bytes = packs.reduce((sum, p) => sum + p.size, 0);
    if (now && now.freeBytes !== null && roomShort(bytes, now.freeBytes, partialBytes(packs, now))) return;
    const again = this.#stopped.get().filter((s) => packs.includes(s.pack));
    const parts = new Set(again.map((s) => s.part).filter((part) => part !== null));
    // Only what the banner told of, where their parts hold more (or these packs are of no part for this language).
    const whole = this.#wanted(lang, parts, {});
    const same = whole.length === packs.length && whole.every((p) => packs.includes(p));
    await this.start(lang, parts, {
      wifiOnly: again.some((s) => s.wifiOnly),
      asked: true,
      ...(same ? {} : { only: new Set(packs.map((p) => p.name)) }),
    });
  }

  /**
   * The run is over and what is installed was read again (or it never began): keeps what did not come in of what the
   * player asked for. Of a run that partly failed that includes what stopped for Wi-Fi, which nothing resumes then.
   */
  #noteStopped(): void {
    for (const name of this.installedNames.get()) this.#askedFor.delete(name);
    if (this.waitingForWifi.get()) return;
    const lang = this.#lang.get();
    const wifiOnly = this.runWifiOnly;
    const failed = new Set(
      this.summary
        .get()
        .failed.filter((f) => f.error !== CANCELLED && this.#askedFor.has(f.name))
        .map((f) => f.name),
    );
    if (failed.size === 0) return;
    const ended = this.#plan.get().flatMap((pack) => {
      const part = partOf(pack, lang);
      return failed.has(pack.name) && part === this.#askedFor.get(pack.name) ? [{ pack, part, wifiOnly }] : [];
    });
    this.#stopped.set([...this.#stopped.get().filter((s) => !failed.has(s.pack.name)), ...ended]);
  }

  #forgetAsked(): void {
    this.#askedFor.clear();
    this.#stopped.set([]);
  }

  /** The player removed these packs: the rest of their parts is not wanted either. */
  #dropAsked(names: readonly string[]): void {
    const lang = this.#lang.get();
    const parts = new Set(this.#packs.filter((p) => names.includes(p.name)).map((p) => partOf(p, lang)));
    const gone = (p: MediaPackRequest): boolean => {
      const part = partOf(p, lang);
      return names.includes(p.name) || (part !== null && parts.has(part));
    };
    for (const p of this.#packs) if (gone(p)) this.#askedFor.delete(p.name);
    if (this.#stopped.get().some((s) => gone(s.pack)))
      this.#stopped.set(this.#stopped.get().filter((s) => !gone(s.pack)));
  }

  /** The app starts to work that out. Answers what says it has; only the latest one's end counts. */
  startDeciding(): () => void {
    this.#decisions += 1;
    const mine = this.#decisions;
    this.#deciding.set(true);
    return () => {
      if (mine === this.#decisions) this.#deciding.set(false);
    };
  }

  /** Reads what is installed, the free space and the connection. */
  async refresh(): Promise<void> {
    if (!this.#bridge) return;
    try {
      const next = await this.#bridge.state();
      const last = this.#state.get();
      if (stateKey(next) !== stateKey(last)) this.#state.set(next);
      this.folder?.follow(next.moving === true);
      // The chosen folder came back (its drive is plugged in again), or went: the game reads its files from there or not.
      if (last && (last.missing === true) !== (next.missing === true)) {
        if (next.missing) this.folder?.forget();
        await refreshNativeMedia();
      }
      // Busy with something this page did not start (Android's service, a check from before a reload): hear it end.
      if (next.running) await this.#listen(this.#bridge);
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
    options: StartOptions = {},
  ): Promise<MediaStartResult> {
    const bridge = this.#bridge;
    if (!bridge) return "nothing";
    // The flow's choice of parts replaces every earlier one: what they left off is not told as stopped either.
    if (options.replace) this.#forgetAsked();
    if (options.asked) for (const p of this.#wanted(lang, parts, options)) this.#askedFor.set(p.name, partOf(p, lang));
    if (this.repaired.get() !== "repairing") this.#repaired.set(null);
    this.folder?.forget();
    // What the player asks for next replaces what the last file did; a waiting part that goes on by itself (`skip`) does not.
    if (options.fromFile) this.#file.set("adding");
    else if (!options.skip && this.#file.get() !== "adding") this.#file.set(null);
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
    // The player's file is read in a run of its own: it never follows a download, nor waits behind one unseen.
    if (options.fromFile && (this.running.get() || this.#starting.get())) {
      this.#file.set("busy");
      return "queued";
    }
    if (this.running.get()) {
      // Following the run is right only when it carries what is asked for (a Download of the cards pressed while the
      // music downloads from Settings is not covered): else it starts when the run ends.
      const planned = new Set(this.#plan.get().map((p) => p.name));
      const wanted = this.#wanted(lang, parts, options);
      if (wanted.some((p) => !planned.has(p.name))) {
        this.#queued.push({ lang, parts, options });
        return "queued";
      }
      return "started";
    }
    if (this.#starting.get()) {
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
      const only = this.#only;
      if (only || options.only) {
        // One of the two is limited to certain packs (a repair): what joins, or keeps waiting, is packs, not parts.
        const own = new Set(this.#wanted(lang, parts, options).map((p) => p.name));
        const waiting = this.#plan
          .get()
          .map((p) => p.name)
          .filter((name) => !this.#dropped.has(name) && !own.has(name));
        const waitingParts = this.#parts;
        if (options.wifiOnly === true) {
          parts = new Set([...waitingParts, ...parts]);
          options = { ...options, skip, only: new Set([...own, ...waiting]) };
        } else {
          this.#stopWifiWatch();
          if (waiting.length > 0)
            this.#queued.push({
              lang,
              parts: waitingParts,
              options: { wifiOnly: true, skip, only: new Set(waiting) },
              waited: true,
            });
        }
      } else if (options.wifiOnly === true) {
        // A Wi-Fi only start carries the waiting parts with it, not over them.
        parts = new Set([...this.#parts, ...parts]);
        options = { ...options, skip };
      } else {
        // A start that may use mobile data (the music, from Settings) must not carry the waiting parts onto it: they keep
        // waiting, Wi-Fi only, and go when this run ends.
        const waiting = new Set([...this.#parts].filter((part) => !parts.has(part)));
        this.#stopWifiWatch();
        if (waiting.size > 0)
          this.#queued.push({
            lang,
            parts: waiting,
            options: { wifiOnly: true, skip },
            waited: true,
          });
      }
    }
    // A cancel made while this start waited above stops it as one made during its setup does.
    this.#cancelPending = this.#cancels !== cancelsAtEntry;
    this.#cancelsAtStart = cancelsAtEntry;
    this.#starting.set(true);
    let planned: number;
    try {
      planned = await this.#begin(bridge, lang, parts, options);
    } finally {
      this.#starting.set(false);
    }
    // Ended already (all in, cancelled, refused by the shell): no finish will come to say so.
    if (!this.running.get()) this.#fileEnds();
    // Nothing to download (all installed): the run that would have released a queued start never happens.
    this.#runQueued();
    if (planned > 0) return "started";
    return this.#state.get()?.missing ? "missing" : "nothing";
  }

  /** What a start would download now: the packs of its parts (or the ones it is limited to) that are not installed. */
  #wanted(lang: CardLanguage, parts: ReadonlySet<MediaPart>, options: StartOptions): MediaPackRequest[] {
    const { only, skip } = options;
    if (only) {
      const installed = this.installedNames.get();
      return this.#packs.filter((p) => only.has(p.name) && !installed.has(p.name) && !skip?.has(p.name));
    }
    const needless = this.#needless(lang);
    return planFor(this.#packs, lang, parts).filter((p) => !needless.has(p.name) && !skip?.has(p.name));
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

  /** The run under way (or the last one) reads the player's file, so a failure is the file's, not the connection's. */
  get runFromFile(): boolean {
    return this.#fromFile;
  }

  /** Held to Wi-Fi, or never on the network at all: what carries such a run on must not take it to mobile data. */
  get runWifiOnly(): boolean {
    return this.#wifiOnly || this.#fromFile;
  }

  /** The player's folder is not there (an unplugged drive): nothing is fetched to another one in its place. */
  #endsMissing(options: StartOptions): boolean {
    if (!this.#state.get()?.missing) return false;
    this.#forgetAsked();
    this.#endRepair();
    // Nothing is being added, and the folder's own notice says why.
    if (options.fromFile) this.#file.set(null);
    return true;
  }

  async #begin(
    bridge: NativeMediaBridge,
    lang: CardLanguage,
    parts: ReadonlySet<MediaPart>,
    options: StartOptions,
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
    if (this.#endsMissing(options)) return 0;
    // A repair whose packs neither this run nor one behind it carries (the card language changed) is over.
    const carried = [options, ...this.#queued.map((q) => q.options)];
    if (!carried.some((o) => [...this.#damaged].some((name) => o.only?.has(name)))) this.#endRepair();
    const plan = this.#wanted(lang, parts, options);
    if (this.#stopped.get().some((s) => plan.includes(s.pack)))
      this.#stopped.set(this.#stopped.get().filter((s) => !plan.includes(s.pack)));
    // A fresh start forgets what was removed while waiting; the resume (which passes `skip`) keeps it.
    if (!options.skip) this.#dropped.clear();
    // A check from before a page reload, or a move or its cleanup: no download to follow, so this one starts once it is over.
    const held = (): boolean => this.#state.get()?.checking === true || this.#state.get()?.moving === true;
    while (held() && !this.#cancelPending) {
      await new Promise((resolve) => setTimeout(resolve, INSTALL_RETRY_MS));
      await this.refresh();
    }
    // The drive can go while a move or its cleanup is waited for.
    if (this.#endsMissing(options)) return 0;
    const alreadyRunning = this.#state.get()?.running === true && !this.#removing.get();
    this.#lang.set(lang);
    this.#parts = parts;
    this.#wifiOnly = options.wifiOnly === true;
    this.#only = options.only ?? null;
    this.#fromFile = options.fromFile === true;
    this.#plan.set(plan);
    // What is on disk already counts from the start: the shell reports a pack only once it gets to it.
    if (!this.#fromFile) {
      const progress = new Map(this.#progress.get());
      for (const p of plan) {
        const received = partialBytes([p], this.#state.get());
        if (received > 0 && !progress.has(p.name))
          progress.set(p.name, { phase: "queued", received, total: p.size, error: null });
      }
      this.#progress.set(progress);
    }
    this.#speed.set(null);
    this.#lastSample = null;
    this.#error.set(null);
    // Already running (the app reopened while Android's download carried on): follow its progress events. A pack the
    // shell's run does not carry never reports; `#settle` ends it when the shell's run does.
    if (plan.length === 0 || (alreadyRunning && listenError === null)) {
      // No install follows to stop what a wait for Wi-Fi, over now, left with the shell.
      if (plan.length === 0 && !alreadyRunning && this.#queued.length === 0) this.#dropHeld();
      return plan.length;
    }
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
      this.#noteStopped();
      this.#dropHeld();
    }
    return plan.length;
  }

  /** The shell may still be finishing a removal or a run: "already installing" waits and asks again, a few times. */
  async #install(bridge: NativeMediaBridge, plan: readonly MediaPackRequest[], options: StartOptions): Promise<void> {
    for (let attempt = 0; ; attempt += 1) {
      try {
        const behind = new Set(options.keep);
        for (const q of this.#queued) for (const p of this.#wanted(q.lang, q.parts, q.options)) behind.add(p.name);
        const keep = this.#packs.filter((p) => behind.has(p.name)).map((p) => p.sha256.toLowerCase());
        const { wifiOnly, fromFile } = options;
        return await bridge.install(plan, {
          ...(wifiOnly === undefined ? {} : { wifiOnly }),
          ...(fromFile === undefined ? {} : { fromFile }),
          ...(keep.length === 0 ? {} : { keep }),
        });
      } catch (error) {
        if (attempt >= INSTALL_RETRIES || !/installing/i.test(String(error))) throw error;
        await new Promise((resolve) => setTimeout(resolve, INSTALL_RETRY_MS));
      }
    }
  }

  /** The packs a run started again is limited to, as the one before it was. */
  #limit(): Pick<StartOptions, "only" | "fromFile"> {
    return { ...(this.#only ? { only: this.#only } : {}), ...(this.#fromFile ? { fromFile: true } : {}) };
  }

  /** Downloads again what failed, once nothing is running, with the same Wi-Fi choice as the first start. */
  async retry(): Promise<MediaStartResult> {
    if (this.running.get()) return "started";
    return this.start(this.#lang.get(), this.#parts, { wifiOnly: this.#wifiOnly, ...this.#limit() });
  }

  /**
   * Downloads what waits for Wi-Fi now, on mobile data if that is still the connection: the player chose not to wait. Not
   * with no network at all, where the start would only fail and end the wait. Without the packs they removed meanwhile, as
   * when the Wi-Fi comes back.
   */
  async stopWaiting(): Promise<void> {
    // The connection as it is now: the last look can be half a minute old.
    await this.refresh();
    if (!this.waitingForWifi.get() || !browserOnline()) return;
    const wifiOnly = this.#state.get()?.metered !== true && this.#wifiOnly;
    const skip = new Set(this.#dropped);
    await this.start(this.#lang.get(), this.#parts, { wifiOnly, skip, asked: true, ...this.#limit() });
  }

  /**
   * True when the download stopped only because the connection is metered and the player chose to wait for Wi-Fi.
   * `#watchWifi` starts it again by itself once the connection is not metered.
   */
  readonly waitingForWifi = computed(() => {
    const s = this.summary.get();
    return s.finished && s.failed.length > 0 && s.failed.every((f) => f.error === METERED);
  });

  /** How far the download is, with what a wait for Wi-Fi finds on disk already: its packs count as failed, so as nothing. */
  readonly arrived = computed<{ readonly doneBytes: number; readonly fraction: number }>(() => {
    const { doneBytes, fraction, totalBytes } = this.summary.get();
    if (!this.waitingForWifi.get()) return { doneBytes, fraction };
    const installed = this.installedNames.get();
    const due = this.#plan.get().filter((p) => !installed.has(p.name));
    const bytes = doneBytes + partialBytes(due, this.#state.get());
    return { doneBytes: bytes, fraction: totalBytes > 0 ? Math.min(1, bytes / totalBytes) : fraction };
  });

  /** The download stopped because the player cancelled it: nothing failed, so no "check your connection". */
  readonly cancelled = computed(() => {
    const s = this.summary.get();
    return s.finished && s.failed.length > 0 && s.failed.every((f) => f.error === CANCELLED);
  });

  /** `goesOn`: not the player's Cancel, but the app stopping a run to start its packs again under another card language. */
  async cancel({ goesOn = false }: { readonly goesOn?: boolean } = {}): Promise<void> {
    // A cancelled run's end must not start what was waiting behind it; parts that were waiting for Wi-Fi before it began
    // still go, Wi-Fi only, once it ends.
    this.#queued = this.#queued.filter((q) => q.waited);
    const still = new Set(this.#queued.flatMap((q) => this.#wanted(q.lang, q.parts, q.options).map((p) => p.name)));
    // What stopped before is still told, and still theirs.
    for (const { pack } of this.#stopped.get()) still.add(pack.name);
    for (const name of this.#askedFor.keys()) if (!goesOn && !still.has(name)) this.#askedFor.delete(name);
    this.#cancels += 1;
    if (this.#starting.get()) this.#cancelPending = true;
    else if (this.waitingForWifi.get()) {
      // Nothing runs, so no finish comes to say it: the wait ends here.
      this.#stopWifiWatch();
      this.#endRepair();
      this.#cancelWaiting();
    }
    await this.#bridge?.cancel();
  }

  /** Counts the packs that wait for Wi-Fi as cancelled, so nothing starts them again. */
  #cancelWaiting(): void {
    this.#progress.set(
      new Map(
        [...this.#progress.get()].map(([name, p]) => [name, p.error === METERED ? { ...p, error: CANCELLED } : p]),
      ),
    );
  }

  /**
   * Ends a wait for Wi-Fi without resuming it (the card language changed under it, so what it waits for is stale):
   * the plan is dropped and the watch stops. A download that is running is left alone; `cancel()` it first.
   */
  cancelWait(): void {
    this.#queued = this.#queued.filter((q) => !q.waited);
    if (!this.waitingForWifi.get()) return;
    this.#stopWifiWatch();
    this.#dropHeld();
    this.#endRepair();
    this.#plan.set([]);
    this.#progress.set(new Map());
  }

  /**
   * iOS keeps the transfers of a download that waits for Wi-Fi, to go on with the game away. They last only as long as the
   * page waits: an install takes them over (and stops those it has no use for), and any other end of the wait stops them.
   */
  #dropHeld(): void {
    if (this.#state.get()?.resumes) void this.#bridge?.cancel().catch(() => undefined);
  }

  /**
   * Removes installed packs (a part the player no longer wants), then points the game at what is left. Each pack goes in
   * turn; one that fails does not stop the rest. True when every one went.
   */
  async remove(names: readonly string[]): Promise<boolean> {
    if (!this.#bridge) return false;
    // A removed pack is not resumed when Wi-Fi returns.
    const waited = this.waitingForWifi.get();
    if (waited) {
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
      this.#plan.set(this.#plan.get().filter((p) => !this.#dropped.has(p.name)));
      this.#progress.set(new Map([...this.#progress.get()].filter(([name]) => !this.#dropped.has(name))));
      if (!this.waitingForWifi.get()) {
        this.#stopWifiWatch();
        this.#dropHeld();
      }
    }
    // A part that waited for Wi-Fi and is now queued behind another run leaves that queue too.
    this.#queued = this.#queued.flatMap((q) => {
      if (!q.waited) return [q];
      if (q.options.only) {
        const only = new Set([...q.options.only].filter((name) => !names.includes(name)));
        return only.size === 0 ? [] : [{ ...q, options: { ...q.options, only } }];
      }
      const kept = new Set(
        [...q.parts].filter(
          (part) => !planFor(this.#packs, q.lang, new Set([part])).some((p) => names.includes(p.name)),
        ),
      );
      return kept.size === 0 ? [] : [{ ...q, parts: kept }];
    });
    const bridge = this.#bridge;
    const removed = await this.#runRemoval(names.map((name) => ({ name, run: () => bridge.remove(name) })));
    if (removed) this.#dropAsked(names);
    // The shell holds transfers for the removed part too: an install of what still waits keeps only its own. With no network
    // that install would fail and end the wait, so they all go, and the watch asks again.
    if (waited && this.#state.get()?.resumes && this.waitingForWifi.get()) {
      if (browserOnline()) {
        this.#stopWifiWatch();
        await this.#resume();
      } else this.#dropHeld();
    }
    return removed;
  }

  /**
   * The download under way carries on when the player closes the game, and the next launch would pick it up: no
   * start queued behind it, and no run of named packs (a file, a repair), which only this page knows of.
   */
  get outlivesGame(): boolean {
    return this.#state.get()?.stays === true && !this.#starting.get() && !this.#only && this.#queued.length === 0;
  }

  /** The shell can delete everything at once (`removeAll`). */
  get canRemoveAll(): boolean {
    return this.#bridge?.clear !== undefined;
  }

  /**
   * Deletes everything downloaded, unfinished downloads too (#1621), for a player about to delete the game. "refused" (a
   * download or another removal is under way) means nothing went; "partly", that nothing is installed any more but some
   * files would not go, or are in a folder that is away (`removeFailed`).
   */
  async removeAll(): Promise<"removed" | "partly" | "refused"> {
    const bridge = this.#bridge;
    if (!bridge?.clear) return "refused";
    if (this.#isBusy()) {
      this.#removeFailed.set([]);
      return "refused";
    }
    this.#queued = [];
    this.cancelWait();
    // From the shell's own answer (`clear_root`), not from what is listed after: that look can fail too.
    let partly = false;
    let left: readonly string[] = [];
    const run = async () => {
      try {
        left = await bridge.clear!();
      } catch (error) {
        partly = String(error).includes("partly:");
        throw error;
      }
    };
    const removed = await this.#runRemoval([{ name: "all", run }]);
    if (removed || partly) this.#forgetAsked();
    if (left.length > 0) this.#removeFailed.set(left);
    else if (removed) return "removed";
    return partly || removed ? "partly" : "refused";
  }

  async #runRemoval(steps: readonly { readonly name: string; run(): Promise<void> }[]): Promise<boolean> {
    this.#repaired.set(null);
    this.#file.set(null);
    this.folder?.forget();
    return this.#hold(async () => {
      const failed: string[] = [];
      for (const { name, run } of steps) {
        try {
          await run();
        } catch (error) {
          failed.push(`${name}: ${String(error)}`);
        }
      }
      if (failed.length > 0) this.#error.set(failed.join("; "));
      this.#removeFailed.set(failed.length > 0 ? [] : null);
      return failed.length === 0;
    });
  }

  /** Something is under way, or about to be, that nothing else may run beside. */
  #isBusy(): boolean {
    return this.running.get() || this.#starting.get() || this.#removal !== null;
  }

  /** A change of folder (`folder`), moving the files or not: never beside a download, a check or a removal. */
  async #changeFolder<T>(work: () => Promise<T>): Promise<T> {
    if (this.#isBusy()) throw new Error("busy");
    this.#repaired.set(null);
    this.#file.set(null);
    this.#removeFailed.set(null);
    return this.#hold(work);
  }

  /** Runs `work` with every start and removal waiting, then reads what is installed and points the game at it. */
  async #hold<T>(work: () => Promise<T>): Promise<T> {
    while (this.#removal) await this.#removal;
    const done = (async () => {
      this.#removing.set(true);
      try {
        return await work();
      } finally {
        // Done whatever the shell then says: a failed look at what is left is no failed removal.
        try {
          await refreshNativeMedia();
          await this.refresh();
        } catch (error) {
          this.#error.set(String(error));
        }
      }
    })();
    this.#removal = done.catch(() => undefined);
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
    this.#repaired.set(null);
    this.#file.set(null);
    if (this.#isBusy()) return this.#repairEnds("failed");
    this.#checking.set(true);
    this.#removeFailed.set(null);
    this.folder?.forget();
    const check = (async (): Promise<boolean> => {
      try {
        const damaged = await bridge.check(this.#packs);
        // The game notes which packs are damaged, so it reads their files afresh once they are replaced.
        if (damaged.length > 0) await refreshNativeMedia();
        return true;
      } catch (error) {
        this.#error.set(String(error));
        return false;
      } finally {
        await this.refresh();
      }
    })();
    this.#removal = check;
    let checked: boolean;
    try {
      checked = await check;
    } finally {
      this.#removal = null;
      this.#checking.set(false);
    }
    if (!checked) return this.#repairEnds("failed");
    // Read from the records, not the check's answer: one found damaged earlier whose download never finished counts too.
    // So does one at an older version, which the shell cannot check: its new version replaces every file.
    const current = this.installedNames.get();
    const present = this.presentNames.get();
    const damaged = this.#packs.filter((p) => present.has(p.name) && !current.has(p.name));
    if (damaged.length === 0) return this.#repairEnds("ok");
    this.#damaged = new Set(damaged.map((p) => p.name));
    const free = this.#state.get()?.freeBytes ?? Number.NaN;
    const bytes = damaged.reduce((sum, p) => sum + p.size, 0);
    if (Number.isFinite(free) && roomShort(bytes, free, partialBytes(damaged, this.#state.get())))
      return this.#repairEnds("noRoom");
    const parts = new Set(damaged.map((p) => partOf(p, lang)).filter((part) => part !== null));
    this.#repaired.set("repairing");
    await this.start(lang, parts, { wifiOnly: true, only: this.#damaged });
    return "repairing";
  }

  /** Downloads what the last repair found damaged now, on mobile data too: the player chose not to wait for Wi-Fi. */
  async repairNow(): Promise<void> {
    if (this.repaired.get() !== "repairing" || this.running.get()) return;
    await this.start(this.#lang.get(), this.#parts, { wifiOnly: false, only: this.#damaged });
  }

  /**
   * Installs the packs of an all-media file the player chooses (#1621), with no network: those of this version of the
   * game that are not in yet and that `takes` accepts, whichever parts and card language they are for. `fileAdded` says
   * how it goes; `onDone` hears the parts it added once all of it is in, also after a Retry.
   */
  async addFromFile(
    lang: CardLanguage,
    dialog: { readonly title: string; readonly filterName: string },
    takes: (pack: MediaPackRequest) => boolean,
    onDone: (parts: ReadonlySet<MediaPart>) => void,
  ): Promise<void> {
    const bridge = this.#bridge;
    if (!bridge || this.#picking || this.#isBusy()) return;
    const ends = (result: MediaFileResult): void => this.#file.set(result);
    this.#picking = true;
    let picked: readonly string[] | null;
    try {
      picked = await bridge.pick(dialog.title, dialog.filterName);
    } catch (error) {
      this.#error.set(String(error));
      return ends("failed");
    } finally {
      this.#picking = false;
    }
    if (picked === null) return;
    this.#repaired.set(null);
    await this.refresh();
    // The folder went while the dialog was open: its own notice says so, and what it holds can't be told.
    if (this.#state.get()?.missing) return this.#file.set(null);
    const inFile = new Set(picked.map((sha) => sha.toLowerCase()));
    const known = this.#packs.filter((p) => inFile.has(p.sha256.toLowerCase()) && takes(p));
    if (known.length === 0) return ends("wrongFile");
    const installed = this.installedNames.get();
    const needless = new Set([
      ...installed,
      ...CARD_LANGUAGES.flatMap((l) => [...coveredFills(this.#packs, l, installed)]),
    ]);
    const adding = known.filter((p) => !needless.has(p.name));
    if (adding.length === 0) return ends("nothing");
    const free = this.#state.get()?.freeBytes ?? Number.NaN;
    if (
      Number.isFinite(free) &&
      roomShort(
        adding.reduce((sum, p) => sum + p.size, 0),
        free,
        partialBytes(adding, this.#state.get()),
      )
    )
      return ends("noRoom");
    const parts = new Set(adding.map((p) => partOf(p, lang)).filter((part) => part !== null));
    this.#onFileDone = () => onDone(parts);
    await this.start(lang, parts, { only: new Set(adding.map((p) => p.name)), fromFile: true });
  }

  /** The run that read the player's file is over: says how it went (a cancel says nothing of its own). */
  #fileEnds(): void {
    if (!this.#fromFile || this.#file.get() !== "adding") return;
    const failed = this.summary.get().failed.filter((f) => f.error !== CANCELLED);
    this.#file.set(failed.length > 0 ? "failed" : this.cancelled.get() ? null : "done");
    if (this.#file.get() === "done") this.#onFileDone();
  }

  /** Forgets a repair whose download will not come: Settings must not go on saying it is under way. */
  #endRepair(): void {
    if (this.repaired.get() === "repairing") this.#repaired.set(null);
  }

  #repairEnds(result: "ok" | "noRoom" | "failed"): MediaRepairResult {
    this.#repaired.set(result);
    return result;
  }

  /**
   * While waiting for Wi-Fi, asks the shell whether the connection changed (with growing pauses, and at once on the
   * browser's `online` and connection `change` events), and resumes when a network is up and not metered, or when a
   * whole pack is on disk already (iOS brought it in while the game was away), which leaves only its unpacking.
   */
  #watchWifi(): void {
    if (this.#wifiTimer !== null || this.#wifiStop !== null || !this.waitingForWifi.get()) return;
    this.#wifiDelay = WIFI_CHECK_MS;
    const now = () => void this.#checkWifi();
    const connection = connectionOf();
    // Back in front too: iOS may have brought packs in meanwhile, and the checks have grown far apart.
    const shown = () => void (document.hidden || now());
    if (typeof window !== "undefined") window.addEventListener("online", now);
    if (typeof document !== "undefined") document.addEventListener("visibilitychange", shown);
    connection?.addEventListener("change", now);
    this.#wifiStop = () => {
      if (typeof window !== "undefined") window.removeEventListener("online", now);
      if (typeof document !== "undefined") document.removeEventListener("visibilitychange", shown);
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
    const online = this.#state.get()?.metered === false && browserOnline();
    if ((online || this.#packArrived()) && this.waitingForWifi.get()) {
      this.#stopWifiWatch();
      void this.#resume();
    }
  }

  #packArrived(): boolean {
    const installed = this.installedNames.get();
    const state = this.#state.get();
    // Android stops for mobile data before it unpacks, so there a whole pack would only start the wait over.
    if (!state?.resumes) return false;
    return this.#plan
      .get()
      .some((p) => !installed.has(p.name) && !this.#dropped.has(p.name) && partialBytes([p], state) >= p.size);
  }

  /** The Wi-Fi came back: the same start, minus the packs the player removed while it waited. */
  async #resume(): Promise<void> {
    if (this.running.get()) return;
    await this.start(this.#lang.get(), this.#parts, {
      wifiOnly: this.#wifiOnly,
      skip: new Set(this.#dropped),
      ...this.#limit(),
    });
  }

  /** The run that held a start back has ended: that start goes now. */
  #runQueued(): void {
    if (this.#queued.length === 0 || this.running.get() || this.#starting.get()) return;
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
        // The end of a check, heard after the download it led to began: that run's own end is still to come.
        if (this.#ownRun && this.#state.get()?.running === true && !this.#removing.get()) return;
        this.#endOwnRun();
        this.#speed.set(null);
        this.#settle();
        // Cancelled while some of it had stopped for Wi-Fi already: those do not go on waiting.
        if (this.#cancels !== this.#cancelsAtStart) this.#cancelWaiting();
        this.#noteStopped();
        this.#fileEnds();
        this.#watchWifi();
        // Some waited for Wi-Fi and others failed: that is a failure with a Retry, not a wait. A start queued behind this
        // run stops what it has no use for itself, and keeps its own.
        const stopped = this.summary.get().failed.some((f) => f.error === METERED);
        if (stopped && this.#queued.length === 0 && !this.waitingForWifi.get()) this.#dropHeld();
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
