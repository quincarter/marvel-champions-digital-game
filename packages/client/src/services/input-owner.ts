/**
 * Who owns the keyboard and the pad over a routed page: the page-side twin of `scenes/board/input.ts#inputOwnedElsewhere`
 * (`conflictPromptOwnsInput` and `sceneInputCovered`), over the running scenes' keys, so a page is held in exactly the
 * cases a scene is. A page asks it from its focus handlers (`FocusHandlers.blocked`), which the focus service reads on every
 * key, every pad read and every ring draw.
 *
 * Held while:
 *  - the achievement popup's opened list owns the keys (its A / Start / B must not also reach the page);
 *  - device sync's conflict prompt is up (a question the sync is waiting on);
 *  - the one-time questions and notices are up, or on their way (the sync setup question, the win-rates question, the renderer
 *    notice, the tutorial resume question): their Enter or B must not also press the page's menu;
 *  - an overlay that draws on the canvas is up (the page is hidden under it), or a modal DOM overlay (Settings, Inspect, ...);
 *    the language menu and the report dialog are not modal and leave the page its keys; the music player is the exception
 *    (it owns the pad while it is up).
 */
import { CANVAS_OVERLAYS } from "../router/canvas-overlays.js";
import { SCENES } from "../scenes/keys.js";
import { overlayUp } from "./overlay-layer.js";

const QUESTIONS: ReadonlySet<string> = new Set([
  SCENES.syncConflict,
  SCENES.syncSetupPrompt,
  SCENES.tableChoice,
  SCENES.globalStatsPrompt,
  SCENES.rendererNotice,
  SCENES.tutorialResumeConfirm,
  // The music player answers the pad itself (its own D-pad moves, RB / LB, A and B), so the page behind it takes none of it.
  SCENES.musicPlayer,
]);

export interface InputOwners {
  readonly runningKeys: readonly string[];
  /** The committed screen's scene key (`router.current.scene`), so a routed scene over a page counts as an overlay. */
  readonly screenKey: string | undefined;
  /** The achievement popup's opened list is held. */
  readonly listHeld: boolean;
}

/** The pop-ups of the top row (the language menu, the music player, the report dialog). */
const TOP_ROW_POPUPS: ReadonlySet<string> = new Set([SCENES.languagePopup, SCENES.musicPlayer, SCENES.reportIssue]);

/**
 * A pop-up of the top row is up: it leaves the page its keys but answers the pad itself, so its B (closing it) must not
 * also reach the page (`FocusHandlers.padHeld`), as a scene's pad never heard a press the pop-up over it took.
 */
export function padHeldByTopRowPopup(runningKeys: readonly string[]): boolean {
  return runningKeys.some((key) => TOP_ROW_POPUPS.has(key));
}

export function pageInputOwnedElsewhere(owners: InputOwners): boolean {
  if (owners.listHeld) return true;
  return (
    owners.runningKeys.some((key) => QUESTIONS.has(key) || CANVAS_OVERLAYS.has(key)) ||
    overlayUp(owners.runningKeys, owners.screenKey)
  );
}
