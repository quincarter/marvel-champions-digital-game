import type Phaser from "phaser";
import { refreshUnlocks } from "../progression/progression.js";
import { devScreenJump } from "../scenes/boot-dev-jump.js";
import { enterDevJump } from "../scenes/boot.js";
import { CHROME_SCENES, SCENES } from "../scenes/keys.js";
import { reloadSettingsForTest } from "../session.js";
import { clearAllDatabases, resetForTest, type ResetForTestOptions } from "./reset-for-test.js";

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
        stopScreens: () => {
          for (const scene of game.scene.getScenes(false)) {
            const key = scene.sys.settings.key;
            if (alwaysOn.has(key)) continue;
            if (scene.sys.isActive() || scene.sys.isPaused() || scene.sys.isSleeping()) game.scene.stop(key);
          }
          (document.activeElement as HTMLElement | null)?.blur?.();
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
