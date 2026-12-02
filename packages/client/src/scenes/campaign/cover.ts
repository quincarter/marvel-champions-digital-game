/**
 * C01 — Campaign cover: the box's own cover page. Full-bleed villain art, the box's pitch, the roster and issue
 * progress, and the one CTA that reads the next issue (or signs the roster, for a fresh volume).
 *
 * **The screen is a routed Lit page**, `mc-cover-route` (`views/cover/mc-cover-route`), drawing `mc-cover-page` from the
 * screen module (`cover/screen.ts`: the load, the presses, the focus rules and the navigation). This scene draws nothing
 * and runs no update: it exists so the scene-keyed machinery that knows "the Cover is up" keeps working unchanged
 * (`goToScreen`'s fade and `scene.start`, the overlays' `from`, the platform Back, the e2e scene list).
 *
 * All status/unlock/pips/labels come from `view/campaign-cover-model.ts`; the screen module hands them over and wires presses.
 */
import Phaser from "phaser";
import { SCENES } from "../keys.js";
import { SceneVisitSlot } from "../scene-visit.js";
import type { CampaignCoverData } from "./routes.js";

/** The visit in progress: the scene the page leaves through, and the box and run it shows. */
export const campaignCoverVisits = new SceneVisitSlot<CampaignCoverData>();

export class CampaignCoverScene extends Phaser.Scene {
  constructor() {
    super(SCENES.campaignCover);
  }

  create(data: CampaignCoverData): void {
    // Phaser reuses this scene: nothing from the last visit carries over.
    campaignCoverVisits.open(this, data);
  }
}
