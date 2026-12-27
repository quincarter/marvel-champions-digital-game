/**
 * Room kept for words that are still being worked out (`view/previews.ts`): a surface measured while they were pending
 * keeps at least that height once they arrive, so a shorter answer moves nothing.
 */
import type { TargetingPanel } from "./targeting-panel.js";

export class HeldRoom {
  #key = "";
  #height = 0;

  /** The question ended: the next one, however alike, starts from what it measures. */
  clear(): void {
    this.#key = "";
    this.#height = 0;
  }

  /**
   * The height to use for the question `key`, given what it measures now and whether anything is still coming.
   * `failed`: an outcome will not come, so no room is held for it.
   */
  of(key: string, measured: number, pending: boolean, failed = false): number {
    if (key !== this.#key || failed) {
      this.#key = "";
      this.#height = 0;
    }
    if (pending) this.#key = key;
    else if (this.#key !== key) return measured;
    this.#height = Math.max(this.#height, measured);
    return this.#height;
  }
}

/**
 * One question on one table: what it asks, its source and what that source is doing, its targets and the state they were
 * asked on. A hero's basic attack and their own ability on the same enemies are two questions.
 */
export const panelKey = (panel: TargetingPanel, version: number): string =>
  JSON.stringify([
    version,
    panel.title,
    panel.source.instanceId,
    panel.source.label,
    panel.options.map((option) => option.instanceId),
  ]);
