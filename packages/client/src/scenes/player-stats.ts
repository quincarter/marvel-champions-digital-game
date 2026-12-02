/**
 * Your stats: a tabbed dashboard of what the player's finished games say about how they play, one page element,
 * `mc-player-stats-page` (`views/player-stats/`), made of section elements (`components/player-stats/`), worded by
 * `view/player-stats-page-model.ts`. Every decision is `player-stats/flow.ts`'s, over the screen's store
 * (`shared/stores/player-stats.store.ts`) and what outlives a visit (`player-stats-state.ts`).
 *
 * Opened two ways (`PlayerStatsData`):
 *  - **as a screen** from the Title, Decks & Collection or the Trophy Room (Back goes to that screen). The screen is a
 *    routed Lit page, `mc-player-stats-route` (`views/player-stats/mc-player-stats-route`), with its wallpaper in the DOM.
 *    This scene then draws nothing, holds no state beyond the visit and runs no update: it exists so the scene-keyed
 *    machinery that knows "Your stats is up" keeps working unchanged (`goToScreen`'s fade and `scene.start`, the overlays'
 *    `from`, the platform Back, the e2e scene list). Phaser's loop sleeps while it is the only screen.
 *  - **as an overlay** over Settings or Pause (Back closes it, and the scene under it takes input again). No route commits
 *    for it (`router/scene-bridge.ts`), and over the Board there is no routed page to draw, so the scene mounts the page in
 *    the panel layer itself, with its own focus route, card hover and canvas wallpaper (`player-stats/overlay.ts`).
 */
import Phaser from "phaser";
import { SCENES } from "./keys.js";
import type { PlayerStatsData } from "./player-stats-state.js";
import { openStatsOverlay } from "./player-stats/overlay.js";
import { SceneVisitSlot } from "./scene-visit.js";

export type { PlayerStatsData } from "./player-stats-state.js";

/** The screen's visit in progress (never an overlay's): the scene the page leaves through, and how it was opened. */
export const playerStatsVisits = new SceneVisitSlot<PlayerStatsData>();

export class PlayerStatsScene extends Phaser.Scene {
  constructor() {
    super(SCENES.playerStats);
  }

  create(data?: PlayerStatsData): void {
    const opened = data ?? {};
    // Phaser reuses this scene: nothing from the last visit carries over.
    if (opened.overlay) openStatsOverlay(this, opened);
    else playerStatsVisits.open(this, opened);
  }
}
