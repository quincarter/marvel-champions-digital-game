/**
 * The folder the desktop app keeps its downloaded media in, as the player chooses it in Settings > Downloaded media
 * (#1827): the folder they picked and the question about moving what is there, the move's progress, and how the last
 * change went. The shell holds the choice, checks the folder and moves the files (`src-tauri/src/media_folder.rs`).
 */
import type { MediaFolderBridge, MediaFolderChoice, MediaState } from "../../platform/native-media.js";
import { computed, state } from "./signals.js";

/**
 * How the last change went: `refused` the folder can't be used (`problem`), `moved` and `changed` it is in use (`left`
 * names the old folder when files are still there), `away` it is in use and the old one (`left`) is not there to look at, so
 * files may still be in it, `stopped` the player cancelled the move, `failed` it did not work. The old folder stays in use
 * after the last two.
 */
export type MediaFolderOutcome =
  | {
      readonly kind: "refused";
      readonly problem: NonNullable<MediaFolderChoice["problem"]>;
      readonly needed: number;
    }
  | { readonly kind: "moved" | "changed"; readonly left: string | null }
  | { readonly kind: "away"; readonly left: string }
  | { readonly kind: "stopped" | "failed" };

export class MediaFolderStore {
  readonly #bridge: MediaFolderBridge;
  readonly #now: () => MediaState | null;
  readonly #hold: <T>(work: () => Promise<T>) => Promise<T>;
  readonly #asking = state<(MediaFolderChoice & { readonly at: number }) | null>(null);
  readonly #outcome = state<MediaFolderOutcome | null>(null);
  readonly #progress = state<{ readonly done: number; readonly total: number } | null>(null);
  /** The folder dialog is open, or its answer is being checked: a second press must not open another. */
  #choosing = false;

  /** `now` reads the download store's state; `hold` runs a change while nothing downloads, and reads the state after. */
  constructor(
    bridge: MediaFolderBridge,
    now: () => MediaState | null,
    hold: <T>(work: () => Promise<T>) => Promise<T>,
  ) {
    this.#bridge = bridge;
    this.#now = now;
    this.#hold = hold;
  }

  /** The folder picked, while the player is asked whether to move what is downloaded, and when they were (`performance.now`). */
  readonly asking = computed(() => this.#asking.get());
  readonly outcome = computed(() => this.#outcome.get());
  /** The bytes moved so far, while a move runs. */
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
    else if (choice.asks) this.#asking.set({ ...choice, at: performance.now() });
    else await this.#use(false);
  }

  /** The player's answer: move what is downloaded, or leave it and start fresh in the new folder. */
  async answer(move: boolean): Promise<void> {
    const asking = this.#asking.get();
    if (asking === null || (move && !asking.fits)) return;
    this.#asking.set(null);
    await this.#use(move);
  }

  /** The player keeps the folder they had. */
  dismiss(): void {
    this.#asking.set(null);
  }

  /** What the last change did may not be true any more: a download, a removal or a repair begins, or the folder went. */
  forgetOutcome(): void {
    this.#outcome.set(null);
  }

  async #use(move: boolean): Promise<void> {
    const before = this.#now();
    const had = before !== null && (before.files === true || before.installed.length > 0);
    let stop: (() => void) | undefined;
    try {
      const clean = await this.#hold(async () => {
        if (move) {
          this.#progress.set({ done: 0, total: 0 });
          stop = await this.#bridge.onProgress((p) => this.#progress.set(p));
        }
        return this.#bridge.use(move);
      });
      this.#outcome.set(
        before?.missing
          ? { kind: "away", left: before.root }
          : { kind: move ? "moved" : "changed", left: had && (!move || !clean) ? before.root : null },
      );
    } catch (error) {
      const stopped = String(error).includes("cancelled");
      if (!stopped) console.warn("media folder", error);
      this.#outcome.set({ kind: stopped ? "stopped" : "failed" });
    } finally {
      stop?.();
      this.#progress.set(null);
    }
  }
}
