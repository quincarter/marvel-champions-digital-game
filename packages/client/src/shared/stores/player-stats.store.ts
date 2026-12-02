/**
 * Your stats' screen state as a store: how the visit was opened, the saves' fold as last read (or that the read failed),
 * Everyone's numbers and sharing, and the size the page was last laid out at, with one revision signal so the routed page
 * draws again when any of it changed (`RevisionStore`).
 *
 * What outlives a visit (the tab, the hero, the filter, whose numbers, the Matchups choices and cursors) stays in
 * `scenes/player-stats-state.ts` (`mem`), as the scene kept it. The overlay over Settings or Pause, which the scene still
 * mounts itself, hears each change through `onChanged` (it draws at once, as the scene did).
 */
import type { PlayerStatsData } from "../../scenes/player-stats-state.js";
import { StatsEveryone } from "../../scenes/player-stats-everyone.js";
import type { PlayerStats } from "../../view/player-stats-model.js";
import { RevisionStore } from "./revision-store.js";

export class PlayerStatsState {
  /** How the stats were opened (a screen to go back to, or an overlay to close). */
  readonly data: PlayerStatsData;
  /** The saves' fold, once read. */
  stats: PlayerStats | null = null;
  /** The last read of the saves failed. */
  failed = false;
  /** Counts reads of the saves, so a fold that answers after a newer one began is dropped. */
  loads = 0;
  /** Everyone's numbers and sharing, for this visit. */
  readonly everyone = new StatsEveryone();
  /** The size the page was last laid out at. */
  size: { readonly width: number; readonly height: number } = { width: 0, height: 0 };

  constructor(data: PlayerStatsData = {}) {
    this.data = data;
  }
}

export class PlayerStatsStore extends RevisionStore<PlayerStatsState> {
  #listeners = new Set<() => void>();

  constructor(st: PlayerStatsState = new PlayerStatsState()) {
    super(st);
  }

  override changed(): void {
    super.changed();
    for (const listener of [...this.#listeners]) listener();
  }

  /** Hears every change (the scene-mounted overlay draws on it); returns the way to stop. */
  onChanged(listener: () => void): () => void {
    this.#listeners.add(listener);
    return () => void this.#listeners.delete(listener);
  }
}
