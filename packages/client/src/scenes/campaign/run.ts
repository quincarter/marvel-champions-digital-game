/**
 * C07 — The Run: every issue of the campaign, in printed order.
 *
 * Wide (desktop/tablet, Campaign - Desktop #08): five columns — finished issues narrow with grayscale art and a
 * result line, the current issue wide in full color with its story teaser in a speech bubble, sealed issues
 * parchment question marks. Phone (#08 phone composition): the same three states stacked as rows, the current
 * issue as a large card.
 *
 * A page-based box (`CampaignStory.pages` set, GMW today — `gmw-comic-reader.dc/*-the-run.png`) instead shows each
 * issue as its own comic page (`RunIssueRow.pageCrop`, `view/campaign-run-model.ts`): finished full color with a
 * green "READ ▸" chip that opens the comic reader as a reread, current the same crop highlighted with a
 * page-and-panel bookmark line instead of the speech-bubble teaser, sealed as a few big pixels (baked off the main thread,
 * `dom/pixelated-crop.ts`) so no panel reads through — detected from the model's own data, never `campaignId`, so a later page-based
 * box picks this up for free. A box with no `pages` (MC10) keeps the plain villain-picture columns above untouched.
 *
 * **The screen is a routed Lit page**, `mc-run-route` (`views/run/mc-run-route`), drawing `mc-run-page` from the screen module
 * (`run/screen.ts`: the load, the sealed pages' bakes, the presses, the focus rules and the navigation). This scene draws nothing
 * and runs no update: it exists so the scene-keyed machinery that knows "the Run is up" keeps working unchanged
 * (`goToScreen`'s fade and `scene.start`, the overlays' `from`, the platform Back, the e2e scene list).
 */
import Phaser from "phaser";
import { SCENES } from "../keys.js";
import { SceneVisitSlot } from "../scene-visit.js";
import type { CampaignRunData } from "./routes.js";

/** The visit in progress: the scene the page leaves through, and the run it shows. */
export const campaignRunVisits = new SceneVisitSlot<CampaignRunData>();

export class CampaignRunScene extends Phaser.Scene {
  constructor() {
    super(SCENES.campaignRun);
  }

  create(data: CampaignRunData): void {
    // Phaser reuses this scene: nothing from the last visit carries over.
    campaignRunVisits.open(this, data);
  }
}
