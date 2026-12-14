/** Opening Account from an overlay: the overlays over the screen close, and Account's Back returns to that screen. */
import type Phaser from "phaser";
import { appRouter } from "../../router/app-router.js";
import { accountsOffered } from "../../sync/account/accounts-offered.js";
import { goToScreen } from "../../ui/transitions.js";
import type { AccountSceneData } from "../account.js";
import { SCENES } from "../keys.js";
import { accountReturnScene } from "./return-scene.js";

/** The screen Account opens over and returns to, or null where it can't be opened (over the table, say). */
export const accountFrom = (overlay: Phaser.Scene): string | null =>
  accountReturnScene(appRouter().current, (scene) => overlay.scene.isActive(scene));

/** Whether a player could sign in from this overlay. */
export const canOpenAccount = (overlay: Phaser.Scene): boolean => accountsOffered() && accountFrom(overlay) !== null;

/** `backData`: what the screen is opened with when the player comes back. */
export function openAccountFrom(overlay: Phaser.Scene, backData?: object): void {
  const from = accountFrom(overlay);
  const under = from ? overlay.scene.get(from) : null;
  if (!from || !under) return;
  for (const key of [SCENES.roomServer, SCENES.syncData, SCENES.saveData, SCENES.settings]) overlay.scene.stop(key);
  goToScreen(under, SCENES.account, { from, ...(backData ? { backData } : {}) } satisfies AccountSceneData);
}
