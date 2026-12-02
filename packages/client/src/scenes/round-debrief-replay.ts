/**
 * The round debrief's default "Replay a lesson": the tutorial game is left the way a finished Try-it leaves it
 * (`board.ts#leaveLesson`: the guided run's flags cleared, then a screen change from the Board), and the "How to play"
 * hub opens as a screen. The hub is a routed page, so it must be started as a screen from the Board, not launched over it:
 * a launch is an overlay to the router, and its page would never draw.
 */
import type Phaser from "phaser";
import { SCENES } from "./keys.js";

export interface ReplayDeps {
  /** Ends the guided run (`appSession().guidedRun`, its kind and the run-only guide level). */
  readonly endGuidedRun: () => void;
  /** The screen change with its fade (`ui/transitions.ts#goToScreen`). */
  readonly leave: (from: Phaser.Scene, key: string, data?: object) => unknown;
}

export function replayLessonFrom(debrief: Phaser.Scene, deps: ReplayDeps): void {
  const board = debrief.scene.get(SCENES.board) as Phaser.Scene | null;
  deps.endGuidedRun();
  debrief.scene.stop();
  if (board && (board.sys.isActive() || board.sys.isPaused())) deps.leave(board, SCENES.howToPlay, {});
  // No game under it (a dev jump): the hub still opens, as a screen.
  else debrief.scene.start(SCENES.howToPlay, {});
}
