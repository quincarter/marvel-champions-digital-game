/**
 * The round debrief's default "Replay a lesson": the debrief closes and the "How to play" hub opens over the Board, which
 * stays up under it, as it always has. The hub is a routed page as a screen, but a launch is an overlay to the router and
 * commits no route, so it is launched as the hub's overlay (`overlay: true`), which mounts its page itself.
 *
 * Registered as a "screen" (`main.ts`), ahead of this overlay in the render stack: `scene.launch` alone would start it
 * underneath this still-running overlay, invisibly. Stopping first is the same shape `#nextRound` uses.
 */
import type Phaser from "phaser";
import type { HowToPlayData } from "./how-to-play.js";
import { SCENES } from "./keys.js";

export function replayLessonFrom(debrief: Phaser.Scene): void {
  debrief.scene.stop();
  debrief.scene.launch(SCENES.howToPlay, { overlay: true } satisfies HowToPlayData);
}
