import Phaser from "phaser";
import { refreshUnlocks } from "../progression/progression.js";
import { devScreenJump } from "../scenes/boot-dev-jump.js";
import { enterDevJump } from "../scenes/boot.js";
import { CHROME_SCENES, SCENES } from "../scenes/keys.js";
import { reloadSettingsForTest } from "../session.js";
import { installDrainTracker, stopAndDrain, type DrainTarget } from "./async-drain.js";
import { clearAllDatabases, resetForTest, type ResetForTestOptions } from "./reset-for-test.js";

/** How long the reset waits for the screens it stopped to shut down before it fails. */
const SHUTDOWN_WAIT_MS = 5000;
/** How long it waits for their timers, fetches and transactions to finish before it fails. */
const DRAIN_WAIT_MS = 8000;

const nextFrame = (): Promise<void> => new Promise((resolve) => requestAnimationFrame(() => resolve()));

/**
 * Puts `window.__mcResetForTest(options)` on the page (dev and e2e builds only, `main.ts`), over the running `game`.
 * The e2e live page (`e2e/live-page.ts`) calls it before each spec; `reset-for-test.ts` says what it resets.
 */
export function installResetForTest(game: Phaser.Game): void {
  // Which build this is, read by `e2e/live-page-isolation.spec.ts`: the e2e build is a production one with the hooks on.
  (globalThis as { __mcBuildFlags?: unknown }).__mcBuildFlags = {
    dev: import.meta.env.DEV,
    prod: import.meta.env.PROD,
    testHooks: __MC_TEST_HOOKS__,
  };
  // The scenes Boot launches for good: the music and the edge controls over every screen.
  const alwaysOn = new Set<string>([SCENES.music, ...CHROME_SCENES]);
  // Only a live page (`e2e/live-page.ts` sets the mark before the app loads) gets the reset hook and the tracking it
  // needs: every other page, a fresh e2e page among them, runs with the browser's own timers, fetch and IndexedDB.
  if ((globalThis as { __mcLivePage?: boolean }).__mcLivePage !== true) return;
  // From now on the page's timers, fetches and IndexedDB transactions are tracked, so a reset can wait them out.
  const drain = installDrainTracker(window as unknown as DrainTarget, {
    idbDatabase: typeof IDBDatabase === "undefined" ? null : IDBDatabase,
    response: typeof Response === "undefined" ? null : Response,
  });
  (globalThis as { __mcResetForTest?: (options?: ResetForTestOptions) => Promise<string> }).__mcResetForTest = (
    options,
  ) => {
    // Screens open through an always-on scene's plugin, so `start` goes through the scene loader (`scene-loader.ts`)
    // and stops nothing: a launch of a stopped scene starts it.
    const plugin = (): Phaser.Scenes.ScenePlugin => game.scene.getScene(SCENES.music)!.scene;
    return resetForTest(
      {
        stopScreens: async () => {
          const stopAll = async (): Promise<string[]> => {
            const stopping: Phaser.Scene[] = [];
            for (const scene of game.scene.getScenes(false)) {
              const key = scene.sys.settings.key;
              if (alwaysOn.has(key)) continue;
              if (scene.sys.isActive() || scene.sys.isPaused() || scene.sys.isSleeping()) {
                game.scene.stop(key);
                stopping.push(scene);
              }
            }
            // A stop made while the scene manager is processing is queued: wait until every one has shut down.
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
            return stopping.map((scene) => scene.sys.settings.key);
          };
          (document.activeElement as HTMLElement | null)?.blur?.();
          // Everything in flight now is the old screens' work, and so is everything started while they stop and shut
          // down, and everything that work starts in turn (`async-drain.ts`): the reset waits until none of it is left.
          // Whatever it opens (a screen launched from a late callback) is stopped in turn and its work waited out. A
          // page that will not go quiet fails the reset, so the test fails and the next one gets a fresh context.
          const anyRunning = (): boolean =>
            game.scene
              .getScenes(false)
              .some(
                (scene) =>
                  !alwaysOn.has(scene.sys.settings.key) &&
                  (scene.sys.isActive() || scene.sys.isPaused() || scene.sys.isSleeping()),
              );
          await stopAndDrain(
            drain,
            {
              stopAll,
              settle: async () => {
                await nextFrame();
                await nextFrame();
              },
              anyRunning,
            },
            DRAIN_WAIT_MS,
          ).catch((error: Error) => {
            throw new Error(`__mcResetForTest: ${error.message}`);
          });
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
