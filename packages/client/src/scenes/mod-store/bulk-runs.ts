/**
 * The Mod Store's bulk runs (Update all, issue #957; Install all and Install selected, issue #1274), off the controller:
 * one queue runner both kinds share, and the holder of Select mode's picks. The controller keeps what it owns (which run
 * is going, the installs themselves) and hands this the pieces.
 */
import {
  pruneSelection,
  selectShown,
  selectNoneShown,
  toggleSelected,
  skipCurrent,
} from "../../view/mod-store-bulk-install.js";
import {
  nextOf,
  resultOf,
  startRun,
  stepRun,
  type UpdateAllItem,
  type UpdateAllResult,
  type UpdateAllRun,
} from "../../view/mod-store-update-all.js";

export interface QueueIo {
  readonly queue: readonly UpdateAllItem[];
  /** The run going now (the controller's field), read fresh each step: Stop changes it between packs. */
  readonly get: () => UpdateAllRun | null;
  readonly set: (run: UpdateAllRun | null) => void;
  /**
   * Looks at a pack just before its turn: `"skip"` for one already satisfied (installed earlier in the run: dropped, neither
   * done nor failed), `{ fail }` for one that can no longer be fulfilled (counted as failed, with why), else it runs.
   */
  readonly check?: (item: UpdateAllItem) => "run" | "skip" | { readonly fail: string };
  /** Does one pack's work; `error` is why it failed, kept for its page. */
  readonly work: (item: UpdateAllItem) => Promise<{ readonly ok: boolean; readonly error: string | null }>;
  readonly changed: () => void;
}

/** Runs the queue one pack after another until it is done or Stop ends it; returns how it ended. */
export async function runQueue(io: QueueIo): Promise<UpdateAllResult> {
  io.set(startRun(io.queue));
  io.changed();
  for (let run = io.get(); run; run = io.get()) {
    const item = nextOf(run);
    if (!item) break;
    const verdict = io.check?.(item) ?? "run";
    if (verdict === "skip") {
      io.set(skipCurrent(run));
      continue;
    }
    const { ok, error } = typeof verdict === "object" ? { ok: false, error: verdict.fail } : await io.work(item);
    const current = io.get();
    if (current) io.set(stepRun(current, ok, error));
    io.changed();
  }
  const ended = io.get();
  const result = ended ? resultOf(ended) : { updated: 0, failed: [], stopped: false };
  io.set(null);
  return result;
}

/** Select mode: whether it is on, and the packs picked (kept across tabs and searches). */
export class ModStoreSelection {
  active = false;
  picks: ReadonlySet<string> = new Set();

  /** The picks that can still be installed. */
  picked(installable: readonly UpdateAllItem[]): ReadonlySet<string> {
    return pruneSelection(this.picks, installable);
  }

  start(): void {
    this.active = true;
  }

  /** Leaves Select mode and drops every pick. */
  clear(): void {
    this.active = false;
    this.picks = new Set();
  }

  toggle(id: string, installable: readonly UpdateAllItem[]): void {
    if (!this.active || !installable.some((item) => item.id === id)) return;
    this.picks = toggleSelected(this.picked(installable), id);
  }

  /** Select all: every installable pack shown joins; picks hidden by the tab or search stay. */
  selectShown(shown: readonly UpdateAllItem[], installable: readonly UpdateAllItem[]): void {
    if (this.active) this.picks = selectShown(this.picked(installable), shown);
  }

  /** Select none: the packs shown leave; picks hidden by the tab or search stay. */
  clearShown(shown: readonly UpdateAllItem[], installable: readonly UpdateAllItem[]): void {
    if (this.active) this.picks = selectNoneShown(this.picked(installable), shown);
  }
}
