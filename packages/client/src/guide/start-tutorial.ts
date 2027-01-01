/**
 * Starts the tutorial game (guided mode G6b, `docs/guided-mode.md` §4): the one call site that loads
 * `TUTORIAL_CONFIG` (`guide/tutorial-config.ts`), answers its mulligan choice as dealt, and marks
 * `appSession().guidedRun` — so `BoardScene` mounts the guide controller (G5c) the moment it opens.
 *
 * Shared by `scenes/guide-chooser.ts` (before How to win existed, this was its own `#startLearnAsYouPlay`),
 * `scenes/how-to-win.ts`'s "Start the fight", and `scenes/how-to-play.ts`'s hub (guided mode G6c). All three go
 * through this one function so the tutorial game is always started the exact same way, whichever screen the
 * player pressed the button on.
 *
 * **Forces Full guidance for this run only** (`docs/guided-mode.md` §4 G6c: "Modules always run at Full for that
 * run only, the saved level is untouched"): sets `guide/guide-store.ts`'s run-level override before starting, so
 * every guide surface — hints, opportunistic tips, the scripted lessons themselves — reads Full for this game
 * without writing anything to `mc-guide`. Title's "New game"/"Continue" and Game over's "Run it back" clear the
 * override alongside `appSession().guidedRun`, the same reset that already ends a still-running guided session.
 *
 * **Starting partway through (G6c part 2, `docs/guided-mode.md` §4 G6c).** `options.startAtLesson` replays
 * `TUTORIAL_SCRIPT`'s prefix `guide/tutorial-checkpoints.ts#tutorialCheckpointFor` names for that lesson, through
 * the normal `store.dispatch` path — the same commands a player would issue, so this stays replay-safe the same
 * way a save's own log-replay is. The trailing "if a choice is still pending, resolve it empty" step then does
 * double duty: with no `startAtLesson` it answers the mulligan (`TUTORIAL_SCRIPT[0]`), and with one it answers
 * whatever trivial choice a checkpoint's own prefix leaves owed (the villain phase lesson's: the end-of-player-phase
 * discard, which is what actually flips the game into the villain phase — see `tutorial-checkpoints.ts`'s own header).
 * The lessons before `startAtLesson` are recorded on `appSession().guidedRunAlreadyDone`, for this run only —
 * nothing here writes the saved tutorial progress (`guide/guide-prefs.ts`). **Needs a one-line consumer change in
 * `scenes/board.ts`**: `#syncGuide`'s `BoardGuideMount` construction hardcodes `alreadyDone: ["how-to-win"]`; it
 * should read `alreadyDone: appSession().guidedRunAlreadyDone ?? ["how-to-win"]` instead, so a mid-tutorial start
 * opens the guide on the right lesson rather than the paying lesson.
 */
import { appSession } from "../session.js";
import { guidePrefs, setGuidePrefs, setGuideRunLevelOverride } from "./guide-store.js";
import { tutorialCheckpointFor, tutorialLessonsDoneBefore, type TutorialLessonId } from "./tutorial-checkpoints.js";

export interface StartTutorialGameOptions {
  /** Replays straight to this lesson's checkpoint instead of the top of the script (`docs/guided-mode.md` §4
   * G6c). Omit to start from the very top, as every caller before G6c part 2 did. */
  readonly startAtLesson?: TutorialLessonId;
  /** The asking screen's visit: once it aborts, the start gives up at the next step and leaves the session alone. */
  readonly signal?: AbortSignal;
}

/** The tutorial start that set the run's Full override last: only it clears the override when it gives up. */
let overrideOwner: object | null = null;

/**
 * True when it opened the tutorial game and marked it guided. False when it gave up: aborted, or a newer open (by anyone)
 * took the session, before or after the tutorial's own open reached the host; the session is then left to that open.
 */
export async function startTutorialGame(options: StartTutorialGameOptions = {}): Promise<boolean> {
  const { store } = appSession();
  const { signal } = options;
  // Noted when called, before the dynamic import: a game asked after this (by anyone, and still wanted) makes this start
  // stale, even one that reaches the queue first because the import was slow (#1106 review).
  const asked = store.openCount;
  const entered = store.enteredCount;
  const stale = (): boolean => !!signal?.aborted || appSession().store !== store;
  const { TUTORIAL_CONFIG, TUTORIAL_SCRIPT } = await import("./tutorial-config.js");
  if (stale() || store.openedSince(asked, entered)) return false;
  const me = {};
  overrideOwner = me;
  setGuideRunLevelOverride("full");
  // Giving up after the override went on takes it off again, unless a newer tutorial start has set it since.
  const giveUp = (): false => {
    if (overrideOwner === me) {
      overrideOwner = null;
      setGuideRunLevelOverride(null);
    }
    return false;
  };
  // Stamped onto the config itself, not read off `appSession().guidedRun` (which isn't set until after this
  // whole replay finishes, below): `SaveMeta.guided` (guided mode §3.12) needs to be fixed at `create` time, and
  // this call site unambiguously knows it's starting the tutorial. `SessionConfig.guided`'s own doc comment.
  // False: a newer open took the session first, so the game on it is not this run's (#1106 review): it is not marked guided.
  const mineAsked = store.openCount + 1;
  try {
    if (!(await store.start({ ...TUTORIAL_CONFIG, guided: { kind: "tutorial" } }, signal ? { signal } : {})))
      return giveUp();
    // `start` resolves true once its open reached the host, even when the host failed it and the session says "failed":
    // there is then no game to guide. (A command the host throws on also leaves it "failed".)
    const playable = (): boolean => store.state.status === "playing";
    if (!playable()) return giveUp();
    // This open reached the host just now. A newer open (or an abort, or the session going to another store) means the
    // session is no longer this run's: nothing more is dispatched into it and the guided marks are not written onto it. A host
    // call that began cannot be undone.
    const mineEntered = store.enteredCount;
    const mineStill = (): boolean => !stale() && !store.openedSince(mineAsked, mineEntered);

    const prefix = options.startAtLesson ? tutorialCheckpointFor(options.startAtLesson) : 0;
    for (let i = 0; i < prefix; i++) {
      if (!mineStill()) return giveUp();
      const command = TUTORIAL_SCRIPT[i];
      if (!command) break;
      const ok = await store.dispatch(command);
      // `tutorial-checkpoints.test.ts` proves every prefix replays clean against a real session core; a refusal
      // here would mean that proof and this script have drifted apart. Stop rather than dispatch further commands
      // against a state they no longer assume, and let the trailing pending-choice check below hand back whatever
      // the engine actually reached.
      if (!ok) break;
    }
    if (!mineStill()) return giveUp();
    if (store.state.game?.pendingChoice) await store.resolveChoice([]);
    if (!mineStill() || !playable()) return giveUp();

    // "Stop tutorial" was about the game it was pressed in: this one can be resumed.
    const prefs = guidePrefs();
    if (prefs.tutorial.skipped) setGuidePrefs({ ...prefs, tutorial: { ...prefs.tutorial, skipped: false } });
    appSession().guidedRun = true;
    appSession().guidedRunKind = { kind: "tutorial" };
    appSession().guidedRunAlreadyDone = options.startAtLesson
      ? tutorialLessonsDoneBefore(options.startAtLesson)
      : undefined;
    return true;
  } catch (cause) {
    // A thrown open or command: the override does not outlive the run that took it.
    giveUp();
    throw cause;
  }
}
