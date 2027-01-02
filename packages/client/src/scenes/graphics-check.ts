/**
 * The question in the Linux app until it is answered for hardware acceleration: "Does the picture look right?". The
 * shell can't tell (a page runs its script behind a blank window too), so after a few launches that show no sign of a
 * picture it goes back to the safe way by itself (`src-tauri/src/graphics_mode.rs`).
 *
 * Asked over the first table, not on Title: what came out broken were the card pictures and labels on the game's
 * canvas, and Title shows none of it.
 */
import type Phaser from "phaser";
import { t } from "../i18n/translate.js";
import {
  graphicsLookRight,
  knownGraphicsMode,
  readGraphicsMode,
  reportPictureSeen,
  reportTableOpened,
  saveGraphicsMode,
} from "../platform/graphics-mode.js";
import { runningInLinuxDesktopApp } from "../platform/linux-desktop.js";
import { appRouter } from "../router/app-router.js";
import { ALWAYS_UP_OVER_TITLE, titleIsTopScene } from "../view/sync-setup-prompt.js";
import type { EndTurnConfirmData } from "./end-turn-confirm.js";
import { SCENES } from "./keys.js";
import { allInputHeld } from "./overlay/silenced-input.js";

/** How long the table must have been up with nothing over it: time for its cards to be drawn and looked at. */
const TABLE_UP_MS = 3000;
const LOOK_EVERY_MS = 500;

/** What a click counts on. A controller presses the element that carries the stop, not the button inside it. */
const CONTROL = "button, [role=button], [role=link], [data-stop]";
/** A press as the page hears it: some controls raise their own event for a key, and some are gone before the click. */
const PRESSES = ["click", "mc-press", "mc-pressed"];

/**
 * Tells the shell how far the player gets, and asks the question when it is due. Going on is another screen than the one
 * the game opened with (Title, or the one a link names), or a press on a button there, such as Settings, which is no
 * screen of its own. The first launch's download page and a few questions open by themselves, behind a blank window too,
 * and Enter or A presses their main button unseen, so off Title it takes a click or a tap. A replay opened from a file
 * shows its table over its own screen, where the question can't come up, so that launch is left out of the count.
 */
export async function watchPicture(game: Phaser.Game): Promise<void> {
  if (!runningInLinuxDesktopApp()) return;
  let first: string | null = null;
  let seen = false;
  const goneOn = (): void => {
    if (!seen) reportPictureSeen();
    seen = true;
  };
  const pressed = (event: Event): void => {
    const path = event.composedPath().filter((target) => target instanceof Element);
    if (event.type === "click" && !path.some((target) => target.matches(CONTROL))) return;
    // A key or a controller makes a click with no count of presses.
    const pointer = event instanceof MouseEvent && event.detail > 0;
    if (pointer || path.some((target) => target.localName === "mc-title-route")) goneOn();
  };
  for (const press of PRESSES) document.addEventListener(press, pressed, true);
  const stop = appRouter().onChange(({ route }) => {
    // The deal and the intro too: the deal draws the first cards.
    if (route.kind === "table") {
      stop();
      for (const press of PRESSES) document.removeEventListener(press, pressed, true);
      reportTableOpened();
    } else if (route.scene !== SCENES.mediaSetup) {
      first ??= route.scene;
      if (route.scene !== first || route.scene === SCENES.replayVersus) goneOn();
    }
  });
  if ((await readGraphicsMode())?.ask) askOverTable(game);
}

/** Waits for the first table with nothing over it, and asks there. */
function askOverTable(game: Phaser.Game): void {
  let up = 0;
  const timer = setInterval(() => {
    const running = game.scene.getScenes(true).map((scene) => scene.sys.settings.key);
    // Not over a card being dragged. The Performance test holds the input of a table that looks clear (`scenes/performance-test.ts`).
    const clear =
      !allInputHeld() &&
      !game.input.activePointer.isDown &&
      running.includes(SCENES.board) &&
      titleIsTopScene(running, SCENES.board, ALWAYS_UP_OVER_TITLE);
    up = clear ? up + LOOK_EVERY_MS : 0;
    if (up < TABLE_UP_MS) return;
    clearInterval(timer);
    // Switched off in Settings since: there is nothing to keep.
    if (knownGraphicsMode()?.ask) ask(game.scene.getScene(SCENES.board));
  }, LOOK_EVERY_MS);
}

function ask(board: Phaser.Scene): void {
  board.scene.launch(SCENES.endTurnConfirm, {
    title: t("graphicsCheck.title"),
    sentence: t("graphicsCheck.body"),
    cancelLabel: t("graphicsCheck.no"),
    confirmLabel: t("graphicsCheck.yes"),
    from: SCENES.board,
    // It comes up in the middle of play: a stray press must not turn a good setup off, or keep a broken one.
    buttonsOnly: true,
    onConfirm: () => void graphicsLookRight(),
    onCancel: () => void saveGraphicsMode(false),
  } satisfies EndTurnConfirmData);
}
