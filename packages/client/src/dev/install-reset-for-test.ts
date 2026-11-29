import Phaser from "phaser";
import { refreshUnlocks } from "../progression/progression.js";
import { devScreenJump } from "../scenes/boot-dev-jump.js";
import { enterDevJump } from "../scenes/boot.js";
import { CHROME_SCENES, SCENES } from "../scenes/keys.js";
import { reloadSettingsForTest } from "../session.js";
import { clearAllDatabases, resetForTest, type ResetForTestOptions } from "./reset-for-test.js";

/** How long the reset waits for the screens it stopped to shut down before it fails. */
const SHUTDOWN_WAIT_MS = 5000;

const nextFrame = (): Promise<void> => new Promise((resolve) => requestAnimationFrame(() => resolve()));

/**
 * Puts `window.__mcResetForTest(options)` on the page (dev and e2e builds only, `main.ts`), over the running `game`.
 * The e2e live page (`e2e/live-page.ts`) calls it before each spec; `reset-for-test.ts` says what it resets.
 */
export function installResetForTest(game: Phaser.Game): void {
  // The scenes Boot launches for good: the music and the edge controls over every screen.
  const alwaysOn = new Set<string>([SCENES.music, ...CHROME_SCENES]);
  (globalThis as { __mcResetForTest?: (options?: ResetForTestOptions) => Promise<string> }).__mcResetForTest = (
    options,
  ) => {
    // Screens open through an always-on scene's plugin, so `start` goes through the scene loader (`scene-loader.ts`)
    // and stops nothing: a launch of a stopped scene starts it.
    const plugin = (): Phaser.Scenes.ScenePlugin => game.scene.getScene(SCENES.music)!.scene;
    return resetForTest(
      {
        stopScreens: async () => {
          const stopping: Phaser.Scene[] = [];
          for (const scene of game.scene.getScenes(false)) {
            const key = scene.sys.settings.key;
            if (alwaysOn.has(key)) continue;
            if (scene.sys.isActive() || scene.sys.isPaused() || scene.sys.isSleeping()) {
              game.scene.stop(key);
              stopping.push(scene);
            }
          }
          (document.activeElement as HTMLElement | null)?.blur?.();
          // A stop made while the scene manager is processing is queued: wait until every one has shut down, so no
          // screen is still running when its storage goes.
          const running = (): Phaser.Scene[] =>
            stopping.filter((scene) => scene.sys.settings.status < Phaser.Scenes.SHUTDOWN);
          const deadline = performance.now() + SHUTDOWN_WAIT_MS;
          while (running().length > 0) {
            if (performance.now() > deadline) {
              const keys = running().map((scene) => scene.sys.settings.key);
              throw new Error(`__mcResetForTest: ${keys.join(", ")} did not shut down`);
            }
            await nextFrame();
          }
          // What the old screens scheduled as they shut down (a microtask, a timeout, a frame) runs before the clear.
          await nextFrame();
          await nextFrame();
          await new Promise((resolve) => setTimeout(resolve, 0));
        },
        localStorage,
        sessionStorage,
        clearDatabases: () => clearAllDatabases(),
        reloadSettings: reloadSettingsForTest,
        refreshProgress: () => refreshUnlocks().catch(() => false),
        setAddress: (url) => history.replaceState(null, "", url),
        devJump: devScreenJump,
        enterJump: (jump) =>
          enterDevJump(
            {
              start: (key, data) => plugin().launch(key, data),
              launch: (key, data) => plugin().launch(key, data),
              bringToTop: (key) => plugin().bringToTop(key),
            },
            jump,
          ),
        openTitle: () => plugin().launch(SCENES.title, {}),
      },
      options,
    );
  };
}
