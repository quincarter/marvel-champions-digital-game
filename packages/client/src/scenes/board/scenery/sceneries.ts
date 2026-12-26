/**
 * A table's sceneries as the Board holds them (#1682): each call goes to every one in turn, and what one has drawn is
 * taken ground for those after it.
 */
import type { GameState } from "@mc/engine";
import type { SessionState } from "../../../store/session-store.js";
import type { HoverCardIdRect } from "../../../view/card-hover.js";
import type { Rect } from "../../../view/layout.js";
import type { SceneryOverView, TableScenery } from "./table-scenery.js";

export interface NamedScenery {
  readonly name: string;
  readonly scenery: TableScenery;
}

export class Sceneries {
  readonly #all: readonly NamedScenery[];
  /** Whether the table was busy at the last frame. */
  #busy = false;

  constructor(all: readonly NamedScenery[]) {
    this.#all = all;
  }

  get all(): readonly NamedScenery[] {
    return this.#all;
  }

  observe(state: SessionState, before: GameState | null): void {
    for (const { scenery } of this.#all) scenery.observe?.(state, before);
  }

  tick(deltaMs: number, covered: () => boolean, redraw: () => void): void {
    // A moment the table was drawn over waits for a draw, and nothing draws as a phase band ends.
    const busy = covered();
    if (this.#busy && !busy && this.#all.some(({ scenery }) => scenery.stalled)) redraw();
    this.#busy = busy;
    for (const { scenery } of this.#all) scenery.tick?.(deltaMs, covered, redraw);
  }

  get opening(): boolean {
    return this.#all.some(({ scenery }) => scenery.opening ?? false);
  }

  drawUnder(viewport: Rect, game: GameState | null): void {
    for (const { scenery } of this.#all) scenery.drawUnder?.(viewport, game);
  }

  drawOver(view: SceneryOverView): void {
    const drawn: Rect[] = [];
    const after: SceneryOverView = { ...view, taken: () => [...view.taken(), ...drawn] };
    for (const { scenery } of this.#all) {
      scenery.drawOver?.(after);
      if (scenery.keepClear) drawn.push(scenery.keepClear);
    }
  }

  /** What the story line keeps clear of: the passing moments, never a mark that stays. */
  get passingRects(): readonly Rect[] {
    return this.#all.flatMap(({ scenery }) => (!scenery.lasting && scenery.keepClear ? [scenery.keepClear] : []));
  }

  hoverCards(): ReadonlyMap<string, HoverCardIdRect> {
    return new Map(this.#all.flatMap(({ scenery }) => [...(scenery.hoverCards?.() ?? [])]));
  }

  /** Headless click-through hook only: each scenery's own, by its name. */
  debug(): Readonly<Record<string, unknown>> {
    return Object.fromEntries(this.#all.map(({ name, scenery }) => [name, scenery.debug?.() ?? null]));
  }

  destroy(): void {
    for (const { scenery } of this.#all) scenery.destroy?.();
  }
}
