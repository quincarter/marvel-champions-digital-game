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

  get keepClear(): readonly Rect[] {
    return this.#all.flatMap(({ scenery }) => (scenery.keepClear ? [scenery.keepClear] : []));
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
