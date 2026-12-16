/**
 * The campaign unlock splash (#1524): what finishing a box opened. Reached from the Finale's "Show what I unlocked" and from the
 * Saga's next visit when the splash was never seen; this scene only reads what the win unlocked (`view/unlock-splash-model.ts`).
 *
 * **The screen is a routed Lit page**, `mc-unlock-splash-route` (`views/unlock-splash/mc-unlock-splash-route`), drawing `mc-unlock-splash-page` from the
 * screen module (`unlocks/screen.ts`: the reveal's clock, the presses, the focus rules and the navigation). This scene draws nothing
 * and runs no update: it exists so the scene-keyed machinery that knows "the splash is up" keeps working unchanged
 * (`goToScreen`'s fade and `scene.start`, the overlays' `from`, the platform Back, the e2e scene list).
 */
import Phaser from "phaser";
import { SCENES } from "../keys.js";
import { SceneVisitSlot } from "../scene-visit.js";
import type { CampaignUnlocksData } from "./routes.js";

/** The visit in progress: the scene the page leaves through, and the box it shows. */
export const campaignUnlocksVisits = new SceneVisitSlot<CampaignUnlocksData>();

export class CampaignUnlocksScene extends Phaser.Scene {
  constructor() {
    super(SCENES.campaignUnlocks);
  }

  create(data: CampaignUnlocksData): void {
    // Phaser reuses this scene: nothing from the last visit carries over.
    campaignUnlocksVisits.open(this, data);
  }
}
