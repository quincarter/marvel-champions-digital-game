/**
 * Past games (issue #706): every finished game saved on this device, newest first, to look over and then watch again
 * as a replay, share as a link, or export as a replay file or a game log. Reached from the Title's "Past games" button;
 * Back returns there.
 *
 * **The screen is a routed Lit page**, `mc-past-games-route` (`views/past-games/mc-past-games-route`), drawing
 * `mc-past-games-page` (`views/past-games/`, composing the sections in `components/past-games/`: the ink bar, the filter
 * tabs, the export button and the search box, the list of games and the details) over the screen's store
 * (`shared/stores/past-games.store.ts`) and its flow (`past-games/flow.ts`). Each row pictures the villain and the heroes
 * (every picture opens the card hover popover under a resting mouse, through the shell's hover service) and says how the
 * game went; the details carry the larger pictures, each hero's damage and thwart, and the four actions: Watch (opens the
 * game on the board as a replay; the transport's Exit comes back here), Share link, Export (the `.mcreplay` file) and Log
 * (the game log as text, `past-games/past-games-actions.ts`).
 *
 * This scene draws nothing, holds no state beyond the visit and runs no update: it exists so the scene-keyed machinery that
 * knows "Past games is up" keeps working unchanged (`goToScreen`'s fade and `scene.start`, the overlays' `from`, the
 * platform Back, the e2e scene list). It keeps the Title's music playing on a return from a replay (#858). Phaser's loop
 * sleeps while it is the only screen (`router/loop-rest.ts`).
 */
import Phaser from "phaser";
import { appSession } from "../session.js";
import { SCENES } from "./keys.js";
import { SceneVisitSlot } from "./scene-visit.js";

/** How Past games was opened. All absent: from the Title, to the list as it was last left. */
export interface PastGamesSceneData {
  /** A game to show selected, with its details (a stats record's "View game"); scrolled into view once the saves load. */
  readonly gameId?: string;
  /** The screen that opened this one, which Back returns to (with `backData`) instead of the Title. */
  readonly from?: string;
  readonly backData?: object;
}

/** The visit in progress: the scene the page leaves through, and how it was opened. */
export const pastGamesVisits = new SceneVisitSlot<PastGamesSceneData>();

export class PastGamesScene extends Phaser.Scene {
  constructor() {
    super(SCENES.pastGames);
  }

  create(data?: PastGamesSceneData): void {
    // Back from a replay, which played its scenario's music: the menus' music again (#858). A no-op when it already is.
    appSession().music?.playTitle();
    pastGamesVisits.open(this, data ?? {});
  }
}
