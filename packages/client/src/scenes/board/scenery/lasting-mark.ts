/**
 * What the lasting marks on the table (#1682: the Gauntlet's sockets, the black flower) do alike: hear of each state,
 * start their arrivals once the table is in sight, keep their place on bare ground and free the pictures they made.
 */
import type Phaser from "phaser";
import type { GameState } from "@mc/engine";
import type { SessionState } from "../../../store/session-store.js";
import type { Rect } from "../../../view/layout.js";
import { Arrivals } from "../../../view/scenery/arrivals.js";
import { SpotKeeper, type Spot, type SpotSize } from "../../../view/scenery/bare-spot.js";
import { passingOver, standingGround } from "./standing-ground.js";
import type { SceneryOverView, TableScenery } from "./table-scenery.js";

/** How long without a draw before a scrolled or sliding table is taken to be at rest. */
const REST_MS = 150;

export abstract class LastingMark<Key, Value, Change, Size extends SpotSize> implements TableScenery {
  readonly lasting = true;
  protected readonly scene: Phaser.Scene;
  /** The table as the Board draws it. */
  protected game: GameState | null = null;
  protected readonly moves: Arrivals<Key, Value, Change>;
  readonly #place = new SpotKeeper<Size>();
  readonly #textures = new Set<string>();
  protected rect: Rect | null = null;
  #viewport: Rect | null = null;
  /** Time since a draw that only held the mark's place through motion; null when it wants no other draw. */
  #unrested: number | null = null;

  constructor(scene: Phaser.Scene, replay: boolean, change: (before: Value | undefined, now: Value) => Change | null) {
    this.scene = scene;
    this.moves = new Arrivals(change, replay);
  }

  observe(state: SessionState, before: GameState | null): void {
    this.moves.observe(state, before === null);
  }

  /**
   * A move plays only on the mark drawn in plain sight (`Arrivals.step`), and a scroll that has ended gets one draw to
   * settle the mark's place: nothing else draws then. Nothing to do the rest of the time.
   */
  tick(deltaMs: number, covered: () => boolean, redraw: () => void): void {
    const clear = (): boolean =>
      this.rect !== null && !covered() && !passingOver(this.scene, this.rect, this.#viewport!);
    const moved = this.moves.step(this.scene.time.now, deltaMs, clear, (key) => this.shows(key));
    if (this.#unrested !== null) this.#unrested += deltaMs;
    if (moved || (this.#unrested ?? 0) >= REST_MS) {
      this.#unrested = null;
      redraw();
    }
  }

  drawUnder(_viewport: Rect, game: GameState | null): void {
    this.game = game;
  }

  abstract drawOver(view: SceneryOverView): void;

  /** Whether the last draw showed this key's part of the mark. */
  protected shows(_key: Key): boolean {
    return true;
  }

  /** The story bubble may stand over it: only the earlier-scenery rule keeps off it. */
  get keepClear(): Rect | null {
    return this.rect;
  }

  destroy(): void {
    for (const key of this.#textures) if (this.scene.textures.exists(key)) this.scene.textures.remove(key);
    this.#textures.clear();
  }

  /** A picture this mount made, to be freed with it. */
  protected made(key: string): string {
    this.#textures.add(key);
    return key;
  }

  /** Where the mark stands this draw, or null when no ground is bare. */
  protected place(view: SceneryOverView, sizes: readonly Size[], anchor: { x: number; y: number }): Spot<Size> | null {
    const { scrollY, sliding, tab } = view.ground();
    const spot = this.#place.find(standingGround(this.scene, view), sizes, anchor, { scrollY, sliding, tab });
    this.rect = spot?.rect ?? null;
    this.#viewport = view.viewport;
    this.#unrested = this.#place.held ? 0 : null;
    return spot;
  }
}
