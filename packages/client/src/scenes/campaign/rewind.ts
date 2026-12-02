/**
 * C09 — Rewind: the villain's taunt after a lost issue, and the three ways forward (docs/campaign-mode-design.md
 * §6.2). Everything here is read from the fold that already happened (`Aftermath`'s loss branch calls
 * `campaignService().fold` before routing here); this screen never folds anything itself.
 *
 * **The screen is a routed Lit page**, `mc-rewind-route` (`views/rewind/mc-rewind-route`), drawing `mc-rewind-page` from the
 * screen module (`rewind/screen.ts`: the load, the presses, the focus rules and the navigation). This scene draws nothing
 * and runs no update: it exists so the scene-keyed machinery that knows "the Rewind is up" keeps working unchanged
 * (`goToScreen`'s fade and `scene.start`, the overlays' `from`, the platform Back, the e2e scene list).
 */
import Phaser from "phaser";
import { SCENES } from "../keys.js";
import { SceneVisitSlot } from "../scene-visit.js";
import type { CampaignRewindData } from "./routes.js";

/** The visit in progress: the scene the page leaves through, and the run and lost issue it shows. */
export const campaignRewindVisits = new SceneVisitSlot<CampaignRewindData>();

export class CampaignRewindScene extends Phaser.Scene {
  constructor() {
    super(SCENES.campaignRewind);
  }

  create(data: CampaignRewindData): void {
    // Phaser reuses this scene: nothing from the last visit carries over.
    campaignRewindVisits.open(this, data);
  }
}
