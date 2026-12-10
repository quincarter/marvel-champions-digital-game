/**
 * Account (issue #1159, phase 3): sign in with Google, Discord or an emailed code, see this account's devices, rename or
 * sign one out, and sign this device out. Accounts are optional and never a gate: nothing opens this screen by itself, the
 * only way in is the Account button on Cloud sync, and Back returns to the screen the player came from. Recovery codes keep
 * working with or without an account.
 *
 * **The screen is a routed Lit page**, `mc-account-route` (`views/account/mc-account-route`), drawing `mc-account-page`
 * (`views/account/`, composing `components/account/`) over the screen's store (`shared/stores/account.store.ts`, which
 * also holds the account service's controller) and its flow (`account/flow.ts`).
 *
 * This scene draws nothing, holds no state beyond the visit and runs no update: it exists so the scene-keyed machinery that
 * knows "Account is up" keeps working unchanged (`goToScreen`'s fade and `scene.start`, the platform Back, the e2e scene
 * list). Phaser's loop sleeps while it is the only screen (`router/loop-rest.ts`).
 */
import Phaser from "phaser";
import { SCENES } from "./keys.js";
import { SceneVisitSlot } from "./scene-visit.js";

/** How Account was opened. */
export interface AccountSceneData {
  /** The screen that opened this one, which Back returns to (with `backData`); the Title when absent. */
  readonly from?: string;
  readonly backData?: object;
}

/** The visit in progress: the scene the page leaves through, and how it was opened. */
export const accountVisits = new SceneVisitSlot<AccountSceneData>();

export class AccountScene extends Phaser.Scene {
  constructor() {
    super(SCENES.account);
  }

  create(data?: AccountSceneData): void {
    // Phaser reuses this scene: nothing from the last visit carries over.
    accountVisits.open(this, data ?? {});
  }
}
