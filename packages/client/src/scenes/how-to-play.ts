/**
 * "How to play" (guided mode G6c part 1, `docs/guided-mode.md` §4): the learning hub Title's menu, Settings' "Play
 * the tutorial", the round debrief's "Replay a lesson", a finished Try-it's "Lessons" and the aspect chips' own
 * "Aspects ▸" all open. `view/how-to-play-model.ts`'s own header has the content split the hub shows.
 *
 * **THE BASICS**: the tutorial's five lessons, each showing ✓ done or a yellow "NEXT" stamp on the first one not done.
 * Lesson 1 ("How to win") opens `scenes/how-to-win.ts` with `backTo: "howToPlay"`; lessons 2 to 5 start the tutorial game
 * straight at that lesson's checkpoint (`guide/start-tutorial.ts`, G6c part 2) and go to the Board. **ASPECTS**: the
 * aspect rows, each opening `scenes/aspect-lesson.ts` with `backTo: "howToPlay"`. **REFERENCE**: "Rules & glossary" opens
 * the Rules reference over the hub. **NEW IN EACH BOX**: one row per unlocked box page (`scenes/new-in-box.ts`). A red
 * "Continue learning ▸" starts the first lesson not done. Every path into a live tutorial game goes through
 * `startTutorialGame`, which sets the run-only Full level; the saved level is never touched. Back, × and Escape always
 * return to the Title.
 *
 * **The screen is a routed Lit page**, `mc-how-to-play-route` (`views/how-to-play/mc-how-to-play-route`), drawing
 * `mc-how-to-play-page` over the screen's store (`shared/stores/how-to-play.store.ts`) and its flow
 * (`how-to-play/flow.ts`). This scene draws nothing, holds no state beyond the visit and runs no update: it exists so the
 * scene-keyed machinery that knows "How to play is up" keeps working unchanged (`goToScreen`'s fade and `scene.start`, the
 * Rules reference's stop of the hub, the platform Back, the e2e scene list). It does one thing a page cannot: it stops a screen
 * left running under it (`how-to-play/screen-takeover.ts`).
 *
 * The round debrief's "Replay a lesson" launches the hub over the Board instead (`overlay: true`), and the game stays up
 * under it, as it always has: the scene then mounts the page itself (`how-to-play/overlay.ts`).
 */
import Phaser from "phaser";
import { SCENES } from "./keys.js";
import { openHowToPlayOverlay } from "./how-to-play/overlay.js";
import { screensUnder } from "./how-to-play/screen-takeover.js";
import { SceneVisitSlot } from "./scene-visit.js";

/** How to play is started with no data (Settings and a finished Try-it pass `{}`); the round debrief launches it over the Board. */
export interface HowToPlayData {
  /** Launched over the Board, which stays up under it: the scene mounts the page itself. */
  readonly overlay?: true;
}

/** The visit in progress: the scene the page leaves through. */
export const howToPlayVisits = new SceneVisitSlot<HowToPlayData>();

export class HowToPlayScene extends Phaser.Scene {
  constructor() {
    super(SCENES.howToPlay);
  }

  create(data?: HowToPlayData): void {
    // Over the game it stays an overlay; with no game under it (a dev jump to the debrief) it is the screen, as before.
    const game = this.scene.get(SCENES.board) as Phaser.Scene | null;
    if (data?.overlay && game && (game.sys.isActive() || game.sys.isPaused())) return openHowToPlayOverlay(this);
    // A screen left running under the hub (the Title under Settings' "Play the tutorial") would hold the page inert: it
    // goes, as it would for any screen change. Paused counts as up, as it does for the router (`scene-bridge.ts#started`).
    const up = this.scene.manager.getScenes(false).filter((scene) => scene.sys.isActive() || scene.sys.isPaused());
    for (const key of screensUnder(
      SCENES.howToPlay,
      up.map((scene) => scene.sys.settings.key),
    ))
      this.scene.stop(key);
    // Phaser reuses this scene: nothing from the last visit carries over.
    howToPlayVisits.open(this, {});
  }
}
