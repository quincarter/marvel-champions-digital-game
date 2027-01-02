/**
 * The folder the desktop app keeps its downloaded media in, as the player chooses it in Settings > Downloaded media
 * (#1827): the folder they picked and the question about moving what is there, the move's progress, and how the last
 * change went. The shell holds the choice, checks the folder and moves the files (`src-tauri/src/media_folder.rs`).
 */
import type {
  MediaFolderBridge,
  MediaFolderChoice,
  MediaMoveProgress,
  MediaState,
} from "../../platform/native-media.js";
import { computed, state } from "./signals.js";

/**
 * How the last change went: `refused` the folder can't be used (`problem`), `moved` and `changed` it is in use (`left`
 * names the old folder when files are still there), `away` it is in use and the old one (`left`) is not there to look at, so
 * files may still be in it, `stopped` the player cancelled the move, `busy` a download or a check began meanwhile, `failed`
 * it did not work. The old folder stays in use after the last three.
 */
export type MediaFolderOutcome =
  | {
      readonly kind: "refused";
      readonly problem: NonNullable<MediaFolderChoice["problem"]>;
      readonly needed: number;
    }
  | { readonly kind: "moved" | "changed"; readonly left: string | null }
  | { readonly kind: "away"; readonly left: string }
  | { readonly kind: "stopped" | "busy" | "failed" };

/** What the folder store needs of the download store. */
export interface MediaFolderHost {
  /** What the shell last said. */
  state(): MediaState | null;
  /** A download, a check or a removal is under way. */
  busy(): boolean;
  /** Runs a change while nothing downloads, and reads the state after; throws `busy` when something does. */
  hold<T>(work: () => Promise<T>): Promise<T>;
  /** Stops what the shell runs, and only that: a download that waits for it still goes on after. */
  cancel(): Promise<void>;
}

export class MediaFolderStore {
  readonly #bridge: MediaFolderBridge;
  readonly #host: MediaFolderHost;
  readonly #asking = state<(MediaFolderChoice & { readonly at: number }) | null>(null);
  readonly #outcome = state<MediaFolderOutcome | null>(null);
  readonly #progress = state<MediaMoveProgress | null>(null);
  /** The folder dialog is open, or its answer is being checked: a second press must not open another. */
  #choosing = false;
  /** This page's own change is under way, which reports its progress itself. */
  #using = false;
  /** Stops listening to a move this page did not start. */
  #followed: Promise<() => void> | null = null;

  constructor(bridge: MediaFolderBridge, host: MediaFolderHost) {
    this.#bridge = bridge;
    this.#host = host;
  }

  /** The folder picked, while the player is asked whether to move what is downloaded, and when they were (`performance.now`). */
  readonly asking = computed(() => this.#asking.get());
  readonly outcome = computed(() => this.#outcome.get());
  /** The bytes moved so far, while a move runs: a total of 0 until the shell reports, which is when it takes a cancel. */
  readonly progress = computed(() => this.#progress.get());

  /** Opens the system's folder dialog and uses what the player picks, once they answered what to do with the files. */
  pick(title: string): Promise<void> {
    return this.#choose(() => this.#bridge.pick(title));
  }

  /** The same for the way back to the default folder. */
  useDefault(): Promise<void> {
    return this.#choose(() => this.#bridge.toDefault());
  }

  async #choose(ask: () => Promise<MediaFolderChoice | null>): Promise<void> {
    if (this.#choosing) return;
    this.#choosing = true;
    this.#outcome.set(null);
    this.#asking.set(null);
    let choice: MediaFolderChoice | null;
    try {
      choice = await ask();
    } catch (error) {
      console.warn("media folder", error);
      this.#outcome.set({ kind: "failed" });
      return;
    } finally {
      this.#choosing = false;
    }
    if (choice === null) return;
    if (choice.problem) this.#outcome.set({ kind: "refused", problem: choice.problem, needed: choice.needed });
    // Something began while the dialog was open: what the shell counted is not true for long.
    else if (this.#host.busy()) this.#outcome.set({ kind: "busy" });
    else if (choice.asks) this.#asking.set({ ...choice, at: performance.now() });
    else await this.#use(false, choice.path);
  }

  /** The player's answer: move what is downloaded, or leave it and start fresh in the new folder. */
  async answer(move: boolean): Promise<void> {
    const asking = this.#asking.get();
    if (asking === null || (move && !asking.fits)) return;
    this.#asking.set(null);
    await this.#use(move, asking.path);
  }

  /** The player keeps the folder they had. */
  dismiss(): void {
    this.#asking.set(null);
  }

  /** Stops the move. Nothing has changed then; a download that waits for it starts. */
  cancel(): Promise<void> {
    return this.#host.cancel();
  }

  /**
   * What the last change did, and what the open question says, may not be true any more: a download, a removal or a repair
   * begins, or the folder went.
   */
  forget(): void {
    this.#outcome.set(null);
    this.#asking.set(null);
  }

  /**
   * Whether the shell moves files, with each look at it: a move from before the page reloaded shows how far it is too. The
   * cleanup after one reports nothing, and shows nothing.
   */
  follow(moving: boolean): void {
    if (moving && !this.#using && !this.#followed) {
      this.#followed = this.#bridge.onProgress((p) => {
        if (this.#followed) this.#progress.set(p);
      });
      this.#followed.catch((error) => console.warn("media folder", error));
    } else if (!moving && this.#followed) {
      void this.#followed.then((stop) => stop()).catch(() => undefined);
      this.#followed = null;
      this.#progress.set(null);
    }
  }

  async #use(move: boolean, path: string): Promise<void> {
    const before = this.#host.state();
    const had = before !== null && (before.files === true || before.installed.length > 0);
    let stop: (() => void) | undefined;
    this.#using = true;
    try {
      const clean = await this.#host.hold(async () => {
        if (move) {
          this.#progress.set({ done: 0, total: 0 });
          stop = await this.#bridge.onProgress((p) => this.#progress.set(p));
        }
        return this.#bridge.use(move);
      });
      this.#outcome.set(
        // A missing folder made good again where it was is no other folder.
        before?.missing && before.root !== path
          ? { kind: "away", left: before.root }
          : {
              kind: move ? "moved" : "changed",
              left: had && !before.missing && (!move || !clean) ? before.root : null,
            },
      );
    } catch (error) {
      // The whole reason: a failed copy names a path and the system's words, which can hold any of these.
      const reason = String(error).replace(/^Error: /, "");
      const kind =
        reason === "cancelled" ? "stopped" : ["busy", "already installing"].includes(reason) ? "busy" : "failed";
      if (kind === "failed") console.warn("media folder", error);
      this.#outcome.set({ kind });
    } finally {
      this.#using = false;
      stop?.();
      this.#progress.set(null);
    }
  }
}
