/**
 * C05/C06 — Aftermath: folding a finished campaign game back into the log (docs/campaign-mode-design.md §7).
 *
 * Entered straight from Game over ("Continue the campaign ▸"). **The screen is a routed Lit page**, `mc-aftermath-route`
 * (`views/aftermath/mc-aftermath-route`), drawing `mc-aftermath-page` from the screen module (`aftermath/screen.ts`: the
 * fold, the picker's search, Inspect, the focus rules and the navigation). This scene draws nothing and runs no update: it
 * exists so the scene-keyed machinery that knows "the Aftermath is up" keeps working unchanged (`goToScreen`'s fade and
 * `scene.start`, the overlays' `from`, the platform Back, the e2e scene list).
 */
import Phaser from "phaser";
import { SCENES } from "../keys.js";
import { SceneVisitSlot } from "../scene-visit.js";
import type { CampaignAftermathData } from "./routes.js";

/** The visit in progress: the scene the page leaves through, and the run it folds. */
export const campaignAftermathVisits = new SceneVisitSlot<CampaignAftermathData>();

export class CampaignAftermathScene extends Phaser.Scene {
  constructor() {
    super(SCENES.campaignAftermath);
  }

  create(data: CampaignAftermathData): void {
    // Phaser reuses this scene: nothing from the last visit carries over.
    campaignAftermathVisits.open(this, data);
  }
}
